import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import { randomBytes } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import * as argon2 from 'argon2';

import { PrismaService } from '../prisma/prisma.service.js';

// =====================================================
// CONFIGURATION DU STOCKAGE
// =====================================================

// Dossier dans lequel les fichiers sont enregistrés.
export const UPLOAD_DIRECTORY = join(process.cwd(), 'uploads');

@Injectable()
export class FilesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FilesService.name);

  private cleanupTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  // =====================================================
  // INITIALISATION DU MODULE
  // =====================================================

  async onModuleInit() {
    // Créer le dossier uploads s'il n'existe pas.
    await mkdir(UPLOAD_DIRECTORY, {
      recursive: true,
    });

    // Nettoyer les fichiers physiques déjà expirés.
    await this.deleteExpiredFiles();

    // Relancer le nettoyage toutes les 24 heures.
    this.cleanupTimer = setInterval(() => {
      void this.deleteExpiredFiles().catch((error: unknown) => {
        this.logger.error(
          'Erreur de nettoyage des fichiers expirés',
          error,
        );
      });
    }, 24 * 60 * 60 * 1000);

    this.cleanupTimer.unref();
  }

  // =====================================================
  // ARRÊT DU MODULE
  // =====================================================

  onModuleDestroy() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }

  // =====================================================
  // US01 — TÉLÉVERSER UN FICHIER
  // =====================================================

  async upload(
    file: Express.Multer.File,
    userId: string,
    expirationDays: number,
    password?: string,
  ) {
    // Vérifier qu'un fichier a été envoyé.
    if (!file) {
      throw new BadRequestException('Aucun fichier envoyé');
    }

    // Vérifier la durée d'expiration : entre 1 et 7 jours.
    if (
      !Number.isInteger(expirationDays) ||
      expirationDays < 1 ||
      expirationDays > 7
    ) {
      await this.removeStoredFile(file.filename);

      throw new BadRequestException(
        "La durée d'expiration doit être comprise entre 1 et 7 jours",
      );
    }

    // Vérifier la longueur du mot de passe.
    if (password !== undefined && password.length < 6) {
      await this.removeStoredFile(file.filename);

      throw new BadRequestException(
        'Le mot de passe doit contenir au moins 6 caractères',
      );
    }

    // Générer un token de partage aléatoire.
    const downloadToken = randomBytes(32).toString('hex');

    // Calculer la date d'expiration.
    const expiresAt = new Date(
      Date.now() + expirationDays * 24 * 60 * 60 * 1000,
    );

    try {
      // Hasher le mot de passe avec Argon2id, s'il existe.
      const passwordHash = password
        ? await argon2.hash(password, {
            type: argon2.argon2id,
          })
        : null;

      // Enregistrer les informations du fichier dans PostgreSQL.
      const savedFile = await this.prisma.file.create({
        data: {
          originalName: file.originalname,
          storageName: file.filename,
          mimeType: file.mimetype,
          size: BigInt(file.size),
          downloadToken,
          expiresAt,
          passwordHash,
          userId,
        },
      });

      // Retourner les informations nécessaires au frontend.
      return {
        id: savedFile.id,
        originalName: savedFile.originalName,
        size: savedFile.size.toString(),
        mimeType: savedFile.mimeType,
        createdAt: savedFile.createdAt,
        expiresAt: savedFile.expiresAt,
        protected: Boolean(savedFile.passwordHash),
        downloadToken: savedFile.downloadToken,
        downloadPath: `/files/${savedFile.downloadToken}`,
      };
    } catch (error) {
      // Supprimer le fichier physique si l'enregistrement échoue.
      await this.removeStoredFile(file.filename);

      this.logger.error(
        "Échec de l'enregistrement du fichier",
        error,
      );

      throw new InternalServerErrorException(
        "Impossible d'enregistrer le fichier",
      );
    }
  }

  // =====================================================
  // US05 — CONSULTER L'HISTORIQUE DE MES FICHIERS
  // =====================================================

  async findMyFiles(userId: string) {
    // Conserver les fichiers actifs ET expirés dans l'historique.
    const files = await this.prisma.file.findMany({
      where: {
        userId,
      },

      // Afficher les fichiers les plus récents en premier.
      orderBy: {
        createdAt: 'desc',
      },

      // Sélectionner uniquement les données nécessaires.
      select: {
        id: true,
        originalName: true,
        size: true,
        mimeType: true,
        createdAt: true,
        expiresAt: true,
        passwordHash: true,
        downloadToken: true,
      },
    });

    // Utiliser une référence temporelle commune.
    const now = new Date();

    // Préparer les données pour le frontend.
    return files.map((file) => {
      const expired = file.expiresAt <= now;

      return {
        id: file.id,
        originalName: file.originalName,
        size: file.size.toString(),
        mimeType: file.mimeType,
        createdAt: file.createdAt,
        expiresAt: file.expiresAt,

        // Ne jamais exposer le hash du mot de passe.
        protected: Boolean(file.passwordHash),

        // Statut du fichier.
        expired,
        status: expired ? 'expired' : 'active',

        // Un fichier expiré ne doit plus être partagé.
        downloadToken: expired ? null : file.downloadToken,
        downloadPath: expired
          ? null
          : `/files/${file.downloadToken}`,
      };
    });
  }

  // =====================================================
  // US02 — RECHERCHER UN FICHIER PAR TOKEN
  // =====================================================

  async findByToken(token: string) {
    // Rechercher le fichier dans PostgreSQL.
    const file = await this.prisma.file.findUnique({
      where: {
        downloadToken: token,
      },
    });

    // Refuser un token inexistant.
    if (!file) {
      throw new NotFoundException('Fichier introuvable');
    }

    // Refuser un fichier expiré.
    if (file.expiresAt <= new Date()) {
      throw new NotFoundException(
        'Fichier expiré ou indisponible',
      );
    }

    return file;
  }

  // =====================================================
  // US02 — VÉRIFIER LE MOT DE PASSE D'UN FICHIER
  // =====================================================

  async verifyFilePassword(token: string, password: string) {
    // 1. Rechercher le fichier et vérifier son expiration.
    const file = await this.findByToken(token);

    // 2. Vérifier que le fichier possède un mot de passe.
    if (!file.passwordHash) {
      throw new BadRequestException(
        'Ce fichier ne nécessite pas de mot de passe',
      );
    }

    // 3. Comparer le mot de passe avec le hash Argon2id.
    const isValid = await argon2.verify(
      file.passwordHash,
      password,
    );

    // 4. Refuser un mot de passe incorrect.
    if (!isValid) {
      throw new ForbiddenException(
        'Mot de passe incorrect',
      );
    }

    // 5. Retourner le fichier si le mot de passe est correct.
    // Attention : cet objet reste uniquement côté backend.
    return file;
  }

  // =====================================================
  // US06 — SUPPRIMER UN DE MES FICHIERS
  // =====================================================

  async deleteMyFile(fileId: string, userId: string) {
    // 1. Rechercher uniquement un fichier appartenant
    // à l'utilisateur connecté.
    const file = await this.prisma.file.findFirst({
      where: {
        id: fileId,
        userId,
      },
      select: {
        id: true,
        storageName: true,
        storageDeletedAt: true,
      },
    });

    // 2. Ne pas révéler si un fichier appartient
    // à un autre utilisateur.
    if (!file) {
      throw new NotFoundException('Fichier introuvable');
    }

    // 3. Supprimer le contenu physique s'il est encore présent.
    // removeStoredFile ignore déjà l'erreur ENOENT.
    if (!file.storageDeletedAt) {
      try {
        await this.removeStoredFile(file.storageName);
      } catch (error) {
        this.logger.error(
          `Impossible de supprimer le fichier ${file.id}`,
          error,
        );

        throw new InternalServerErrorException(
          'Impossible de supprimer le fichier',
        );
      }
    }

    // 4. Supprimer les métadonnées dans PostgreSQL.
    try {
      await this.prisma.file.delete({
        where: {
          id: file.id,
          userId,
        },
      });
    } catch (error) {
      this.logger.error(
        `Impossible de supprimer les métadonnées du fichier ${file.id}`,
        error,
      );

      throw new InternalServerErrorException(
        'Impossible de finaliser la suppression du fichier',
      );
    }

    // 5. Confirmer la suppression.
    return {
      message: 'Fichier supprimé avec succès',
    };
  }

  // =====================================================
  // US05 — NETTOYAGE DES FICHIERS EXPIRÉS
  // =====================================================

  async deleteExpiredFiles() {
    // Rechercher uniquement les fichiers expirés
    // dont le contenu physique n'a pas encore été nettoyé.
    const expiredFiles = await this.prisma.file.findMany({
      where: {
        expiresAt: {
          lte: new Date(),
        },

        // Ignorer les fichiers déjà nettoyés.
        storageDeletedAt: null,
      },

      // Sélectionner uniquement les champs nécessaires.
      select: {
        id: true,
        storageName: true,
      },
    });

    for (const file of expiredFiles) {
      try {
        // Supprimer le fichier physique.
        // L'erreur ENOENT est ignorée si le fichier est déjà absent.
        await this.removeStoredFile(file.storageName);

        // Enregistrer la date de suppression physique.
        await this.prisma.file.update({
          where: {
            id: file.id,
          },
          data: {
            storageDeletedAt: new Date(),
          },
        });

        // Les métadonnées restent en base pour US05.
        this.logger.debug(
          `Fichier expiré nettoyé : ${file.id}`,
        );
      } catch (error) {
        // Si la suppression ou la mise à jour échoue,
        // storageDeletedAt reste à null.
        // Le prochain nettoyage pourra réessayer.
        this.logger.error(
          `Impossible de nettoyer le fichier expiré ${file.id}`,
          error,
        );
      }
    }
  }

  // =====================================================
  // SUPPRIMER UN FICHIER DU DISQUE
  // =====================================================

  async removeStoredFile(filename: string) {
    try {
      await unlink(
        join(UPLOAD_DIRECTORY, filename),
      );
    } catch (error) {
      // Ne pas échouer si le fichier n'existe déjà plus.
      if (
        (error as NodeJS.ErrnoException).code !== 'ENOENT'
      ) {
        throw error;
      }
    }
  }
}