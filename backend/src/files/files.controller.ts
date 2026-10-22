import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { extname, join } from 'node:path';

import type { Response } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

import type { AuthenticatedRequest } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

import {
  FilesService,
  UPLOAD_DIRECTORY,
} from './files.service.js';

// =====================================================
// CONFIGURATION DE L'UPLOAD
// =====================================================

const MAX_FILE_SIZE = 1_000_000_000; // 1 Go

const FORBIDDEN_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.ps1',
  '.sh',
]);

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  // =====================================================
  // US05 — CONSULTER L'HISTORIQUE DE MES FICHIERS
  // Contribution initiale proposée par l'IA
  // =====================================================

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyFiles(
    @Req() request: AuthenticatedRequest,
  ) {
    // L'identifiant utilisateur provient du JWT validé.
    // Il n'est jamais fourni directement par le frontend.
    const userId = request.user.id;

    // Récupérer uniquement les fichiers de cet utilisateur.
    return this.filesService.findMyFiles(userId);
  }

  // =====================================================
  // US06 — SUPPRIMER UN DE MES FICHIERS
  // =====================================================

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async deleteMyFile(
    @Param('id') fileId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    // L'identifiant utilisateur provient du JWT validé.
    const userId = request.user.id;

    // Le service vérifie que le fichier appartient
    // à cet utilisateur avant toute suppression.
    return this.filesService.deleteMyFile(fileId, userId);
  }

  // =====================================================
  // US02 — CONSULTER LES INFORMATIONS D'UN FICHIER
  // =====================================================

  @Get(':token')
  async getFileInfo(@Param('token') token: string) {
    const file = await this.filesService.findByToken(token);

    return {
      originalName: file.originalName,
      size: file.size.toString(),
      mimeType: file.mimeType,
      expiresAt: file.expiresAt,
      protected: Boolean(file.passwordHash),
    };
  }

  // =====================================================
  // US02 — TÉLÉCHARGER UN FICHIER NON PROTÉGÉ
  // =====================================================

  @Get(':token/download')
  async download(
    @Param('token') token: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.filesService.findByToken(token);

    // Refuser les fichiers protégés.
    if (file.passwordHash) {
      throw new ForbiddenException(
        'Ce fichier nécessite un mot de passe',
      );
    }

    return this.createDownloadResponse(
      file.storageName,
      file.originalName,
      file.size,
      response,
    );
  }

  // =====================================================
  // US02 — TÉLÉCHARGER UN FICHIER PROTÉGÉ
  // =====================================================

  @Post(':token/download')
  async downloadProtected(
    @Param('token') token: string,
    @Body() body: { password?: string },
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    // Vérifier que le mot de passe est présent.
    if (
      typeof body?.password !== 'string' ||
      body.password.length === 0
    ) {
      throw new BadRequestException(
        'Le mot de passe est obligatoire',
      );
    }

    // Vérifier le mot de passe avec Argon2id.
    const file = await this.filesService.verifyFilePassword(
      token,
      body.password,
    );

    // Le fichier est envoyé uniquement après validation.
    return this.createDownloadResponse(
      file.storageName,
      file.originalName,
      file.size,
      response,
    );
  }

  // =====================================================
  // PRÉPARER LA RÉPONSE DE TÉLÉCHARGEMENT
  // =====================================================

  private createDownloadResponse(
    storageName: string,
    originalName: string,
    size: bigint,
    response: Response,
  ): StreamableFile {
    const filePath = join(UPLOAD_DIRECTORY, storageName);

    const encodedFilename = encodeURIComponent(originalName);

    response.setHeader(
      'Content-Type',
      'application/octet-stream',
    );

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="download"; filename*=UTF-8''${encodedFilename}`,
    );

    response.setHeader(
      'Content-Length',
      size.toString(),
    );

    response.setHeader(
      'X-Content-Type-Options',
      'nosniff',
    );

    const stream = createReadStream(filePath);

    return new StreamableFile(stream);
  }

  // =====================================================
  // US01 — TÉLÉVERSER UN FICHIER
  // =====================================================

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIRECTORY,

        filename: (_request, _file, callback) => {
          callback(null, randomBytes(24).toString('hex'));
        },
      }),

      limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1,
        fields: 2,
      },

      fileFilter: (_request, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();

        if (FORBIDDEN_EXTENSIONS.has(extension)) {
          callback(
            new BadRequestException(
              'Ce type de fichier est interdit',
            ),
            false,
          );

          return;
        }

        callback(null, true);
      },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Req() request: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('Aucun fichier envoyé');
    }

    const body = request.body as {
      expirationDays?: string;
      password?: string;
    };

    const expirationDays =
      body.expirationDays === undefined
        ? 7
        : Number(body.expirationDays);

    return this.filesService.upload(
      file,
      request.user.id,
      expirationDays,
      body.password || undefined,
    );
  }
}