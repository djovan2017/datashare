import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { Test, type TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as argon2 from 'argon2';

import { FilesService } from './files.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('FilesService', () => {
  let service: FilesService;

  // =====================================================
  // SERVICE PRISMA SIMULÉ
  // =====================================================
  // Aucune connexion réelle à PostgreSQL.

  const mockPrismaService = {
    file: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<FilesService>(FilesService);
  });

  // =====================================================
  // TEST 1 — INITIALISATION
  // =====================================================

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =====================================================
  // TEST 2 — NETTOYAGE DES FICHIERS EXPIRÉS
  // =====================================================

  it('should delete expired files from storage but keep database records', async () => {
    const expiredFile = {
      id: 'expired-file-123',
      storageName: 'expired-storage-file',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      expiredFile,
    ]);

    mockPrismaService.file.update.mockResolvedValue({
      ...expiredFile,
      storageDeletedAt: new Date(),
    });

    // Simuler la suppression physique.
    // Aucun véritable fichier n'est supprimé.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    expect(mockPrismaService.file.findMany).toHaveBeenCalledWith({
      where: {
        expiresAt: {
          lte: expect.any(Date),
        },
        storageDeletedAt: null,
      },
      select: {
        id: true,
        storageName: true,
      },
    });

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'expired-storage-file',
    );

    expect(mockPrismaService.file.update).toHaveBeenCalledWith({
      where: {
        id: 'expired-file-123',
      },
      data: {
        storageDeletedAt: expect.any(Date),
      },
    });

    // US05 : conserver les métadonnées dans PostgreSQL.
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 3 — AUCUN FICHIER EXPIRÉ
  // =====================================================

  it('should not delete files when none are expired', async () => {
    mockPrismaService.file.findMany.mockResolvedValue([]);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    expect(removeStoredFileSpy).not.toHaveBeenCalled();
    expect(mockPrismaService.file.update).not.toHaveBeenCalled();
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 4 — ÉCHEC DE SUPPRESSION PHYSIQUE
  // =====================================================

  it('should not mark a file as cleaned when physical deletion fails', async () => {
    const expiredFile = {
      id: 'expired-file-error',
      storageName: 'storage-file-error',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      expiredFile,
    ]);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockRejectedValue(new Error('Permission denied'));

    await expect(
      service.deleteExpiredFiles(),
    ).resolves.toBeUndefined();

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'storage-file-error',
    );

    expect(mockPrismaService.file.update).not.toHaveBeenCalled();
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 5 — HISTORIQUE VIDE (US05)
  // =====================================================

  it('should return an empty history when user has no files', async () => {
    mockPrismaService.file.findMany.mockResolvedValue([]);

    const result = await service.findMyFiles('user-123');

    expect(result).toEqual([]);

    expect(mockPrismaService.file.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-123',
      },
      orderBy: {
        createdAt: 'desc',
      },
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
  });

  // =====================================================
  // TEST 6 — FICHIER ACTIF (US05)
  // =====================================================

  it('should return active files with download links', async () => {
    const activeFile = {
      id: 'file-active-123',
      originalName: 'rapport.pdf',
      size: BigInt(2048),
      mimeType: 'application/pdf',
      createdAt: new Date('2026-10-20T10:00:00.000Z'),
      expiresAt: new Date('2099-10-29T10:00:00.000Z'),
      passwordHash: null,
      downloadToken: 'token-active-123',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      activeFile,
    ]);

    const result = await service.findMyFiles('user-123');

    expect(result).toHaveLength(1);

    expect(result[0]).toMatchObject({
      id: 'file-active-123',
      originalName: 'rapport.pdf',
      size: '2048',
      protected: false,
      expired: false,
      status: 'active',
      downloadToken: 'token-active-123',
      downloadPath: '/files/token-active-123',
    });
  });

  // =====================================================
  // TEST 7 — FICHIER EXPIRÉ (US05)
  // =====================================================

  it('should keep expired files in history without download links', async () => {
    const expiredFile = {
      id: 'file-expired-123',
      originalName: 'ancien-document.txt',
      size: BigInt(55),
      mimeType: 'text/plain',
      createdAt: new Date('2026-10-10T10:00:00.000Z'),
      expiresAt: new Date('2026-10-11T10:00:00.000Z'),
      passwordHash: null,
      downloadToken: 'token-expired-123',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      expiredFile,
    ]);

    const result = await service.findMyFiles('user-123');

    expect(result).toHaveLength(1);

    expect(result[0]).toMatchObject({
      id: 'file-expired-123',
      originalName: 'ancien-document.txt',
      size: '55',
      expired: true,
      status: 'expired',
      downloadToken: null,
      downloadPath: null,
    });
  });

  // =====================================================
  // TEST 8 — CONFIDENTIALITÉ DES DONNÉES (US05)
  // =====================================================

  it('should not expose password hashes or storage names', async () => {
    const protectedFile = {
      id: 'file-protected-123',
      originalName: 'confidentiel.pdf',
      storageName: 'internal-storage-name',
      size: BigInt(4096),
      mimeType: 'application/pdf',
      createdAt: new Date('2026-10-20T10:00:00.000Z'),
      expiresAt: new Date('2099-10-29T10:00:00.000Z'),
      passwordHash: 'argon2-secret-hash',
      downloadToken: 'token-protected-123',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      protectedFile,
    ]);

    const result = await service.findMyFiles('user-123');

    expect(result[0].protected).toBe(true);
    expect(result[0]).not.toHaveProperty('passwordHash');
    expect(result[0]).not.toHaveProperty('storageName');

    expect(JSON.stringify(result)).not.toContain(
      'argon2-secret-hash',
    );

    expect(JSON.stringify(result)).not.toContain(
      'internal-storage-name',
    );
  });

  // =====================================================
  // TEST 9 — ISOLATION ENTRE UTILISATEURS (US05)
  // =====================================================

  it('should query files using the authenticated user ID', async () => {
    mockPrismaService.file.findMany.mockResolvedValue([]);

    await service.findMyFiles('user-A');

    expect(mockPrismaService.file.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-A',
        },
      }),
    );
  });

  // =====================================================
  // TEST 10 — SUPPRESSION AUTORISÉE (US06)
  // =====================================================

  it('should delete an owned file from storage and database', async () => {
    const ownedFile = {
      id: 'file-123',
      storageName: 'stored-file-123',
      storageDeletedAt: null,
    };

    mockPrismaService.file.findFirst.mockResolvedValue(ownedFile);
    mockPrismaService.file.delete.mockResolvedValue(ownedFile);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    const result = await service.deleteMyFile('file-123', 'user-A');

    expect(mockPrismaService.file.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'file-123',
        userId: 'user-A',
      },
      select: {
        id: true,
        storageName: true,
        storageDeletedAt: true,
      },
    });

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'stored-file-123',
    );

    expect(mockPrismaService.file.delete).toHaveBeenCalledWith({
      where: {
        id: 'file-123',
        userId: 'user-A',
      },
    });

    expect(result).toEqual({
      message: 'Fichier supprimé avec succès',
    });
  });

  // =====================================================
  // TEST 11 — FICHIER D'UN AUTRE UTILISATEUR (US06)
  // =====================================================

  it('should refuse to delete a file owned by another user', async () => {
    mockPrismaService.file.findFirst.mockResolvedValue(null);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await expect(
      service.deleteMyFile('file-owned-by-B', 'user-A'),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrismaService.file.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'file-owned-by-B',
        userId: 'user-A',
      },
      select: {
        id: true,
        storageName: true,
        storageDeletedAt: true,
      },
    });

    expect(removeStoredFileSpy).not.toHaveBeenCalled();
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 12 — FICHIER INEXISTANT (US06)
  // =====================================================

  it('should return 404 when file does not exist', async () => {
    mockPrismaService.file.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteMyFile('unknown-file', 'user-A'),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 13 — FICHIER PHYSIQUE DÉJÀ NETTOYÉ (US06)
  // =====================================================

  it('should delete metadata when storage was already cleaned', async () => {
    const expiredFile = {
      id: 'expired-file',
      storageName: 'expired-storage',
      storageDeletedAt: new Date('2026-10-20T10:00:00.000Z'),
    };

    mockPrismaService.file.findFirst.mockResolvedValue(expiredFile);
    mockPrismaService.file.delete.mockResolvedValue(expiredFile);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    const result = await service.deleteMyFile(
      'expired-file',
      'user-A',
    );

    expect(removeStoredFileSpy).not.toHaveBeenCalled();

    expect(mockPrismaService.file.delete).toHaveBeenCalledWith({
      where: {
        id: 'expired-file',
        userId: 'user-A',
      },
    });

    expect(result.message).toBe('Fichier supprimé avec succès');
  });

  // =====================================================
  // TEST 14 — ÉCHEC DE SUPPRESSION PHYSIQUE (US06)
  // =====================================================

  it('should keep metadata when physical deletion fails', async () => {
    const ownedFile = {
      id: 'file-error',
      storageName: 'stored-file-error',
      storageDeletedAt: null,
    };

    mockPrismaService.file.findFirst.mockResolvedValue(ownedFile);

    vi.spyOn(service, 'removeStoredFile').mockRejectedValue(
      new Error('Permission denied'),
    );

    await expect(
      service.deleteMyFile('file-error', 'user-A'),
    ).rejects.toThrow(InternalServerErrorException);

    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 15 — ÉCHEC DE SUPPRESSION EN BASE (US06)
  // =====================================================

  it('should report an error when database deletion fails', async () => {
    const ownedFile = {
      id: 'file-db-error',
      storageName: 'stored-file-db-error',
      storageDeletedAt: null,
    };

    mockPrismaService.file.findFirst.mockResolvedValue(ownedFile);

    vi.spyOn(service, 'removeStoredFile').mockResolvedValue(undefined);

    mockPrismaService.file.delete.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(
      service.deleteMyFile('file-db-error', 'user-A'),
    ).rejects.toThrow(InternalServerErrorException);
  });

  // =====================================================
  // TEST 16 — US02 : TOKEN VALIDE
  // =====================================================

  it('should return a file when the download token is valid', async () => {
    const file = {
      id: 'file-123',
      originalName: 'rapport.pdf',
      downloadToken: 'valid-token',
      expiresAt: new Date('2099-01-01T12:00:00.000Z'),
      passwordHash: null,
    };

    mockPrismaService.file.findUnique.mockResolvedValue(file);

    const result = await service.findByToken('valid-token');

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'valid-token',
      },
    });

    expect(result).toEqual(file);
  });

  // =====================================================
  // TEST 17 — US02 : TOKEN INEXISTANT
  // =====================================================

  it('should reject an unknown download token', async () => {
    mockPrismaService.file.findUnique.mockResolvedValue(null);

    await expect(
      service.findByToken('unknown-token'),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'unknown-token',
      },
    });
  });

  // =====================================================
  // TEST 18 — US02 : FICHIER EXPIRÉ
  // =====================================================

  it('should reject an expired file', async () => {
    const expiredFile = {
      id: 'expired-file',
      originalName: 'ancien-rapport.pdf',
      downloadToken: 'expired-token',
      expiresAt: new Date('2020-01-01T12:00:00.000Z'),
      passwordHash: null,
    };

    mockPrismaService.file.findUnique.mockResolvedValue(expiredFile);

    await expect(
      service.findByToken('expired-token'),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'expired-token',
      },
    });
  });

  // =====================================================
  // TEST 19 — US02 : FICHIER SANS MOT DE PASSE
  // =====================================================

  it('should reject password verification for an unprotected file', async () => {
    const file = {
      id: 'public-file',
      downloadToken: 'public-token',
      expiresAt: new Date('2099-01-01T12:00:00.000Z'),
      passwordHash: null,
    };

    mockPrismaService.file.findUnique.mockResolvedValue(file);

    await expect(
      service.verifyFilePassword('public-token', 'secret123'),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'public-token',
      },
    });
  });

  // =====================================================
  // TEST 20 — US02 : MOT DE PASSE INCORRECT
  // =====================================================

  it('should reject an incorrect file password', async () => {
    const passwordHash = await argon2.hash('correct-password', {
      type: argon2.argon2id,
    });

    const file = {
      id: 'protected-file',
      downloadToken: 'protected-token',
      expiresAt: new Date('2099-01-01T12:00:00.000Z'),
      passwordHash,
    };

    mockPrismaService.file.findUnique.mockResolvedValue(file);

    await expect(
      service.verifyFilePassword(
        'protected-token',
        'wrong-password',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  // =====================================================
  // TEST 21 — US02 : MOT DE PASSE CORRECT
  // =====================================================

  it('should return the file when the password is correct', async () => {
    const passwordHash = await argon2.hash('correct-password', {
      type: argon2.argon2id,
    });

    const file = {
      id: 'protected-file',
      originalName: 'confidentiel.pdf',
      downloadToken: 'protected-token',
      expiresAt: new Date('2099-01-01T12:00:00.000Z'),
      passwordHash,
    };

    mockPrismaService.file.findUnique.mockResolvedValue(file);

    const result = await service.verifyFilePassword(
      'protected-token',
      'correct-password',
    );

    expect(result).toEqual(file);

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'protected-token',
      },
    });
  });

  // =====================================================
  // TEST 22 — US02 : TOKEN INEXISTANT
  // =====================================================

  it('should reject password verification for an unknown token', async () => {
    mockPrismaService.file.findUnique.mockResolvedValue(null);

    await expect(
      service.verifyFilePassword(
        'unknown-token',
        'secret123',
      ),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrismaService.file.findUnique).toHaveBeenCalledWith({
      where: {
        downloadToken: 'unknown-token',
      },
    });
  });

  // =====================================================
  // TEST 23 — US01 : AUCUN FICHIER
  // =====================================================

  it('should reject an upload without a file', async () => {
    await expect(
      service.upload(
        undefined as unknown as Express.Multer.File,
        'user-A',
        7,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrismaService.file.create).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 24 — US01 : EXPIRATION INFÉRIEURE À 1 JOUR
  // =====================================================

  it('should reject an upload with expiration below 1 day', async () => {
    const file = {
      originalname: 'test.pdf',
      filename: 'fake-storage-file',
      mimetype: 'application/pdf',
      size: 1024,
    } as Express.Multer.File;

    // Empêcher toute suppression physique réelle.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await expect(
      service.upload(file, 'user-A', 0),
    ).rejects.toThrow(BadRequestException);

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'fake-storage-file',
    );

    expect(mockPrismaService.file.create).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 25 — US01 : EXPIRATION SUPÉRIEURE À 7 JOURS
  // =====================================================

  it('should reject an upload with expiration above 7 days', async () => {
    const file = {
      originalname: 'test.pdf',
      filename: 'fake-storage-file',
      mimetype: 'application/pdf',
      size: 1024,
    } as Express.Multer.File;

    // Empêcher toute suppression physique réelle.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await expect(
      service.upload(file, 'user-A', 8),
    ).rejects.toThrow(BadRequestException);

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'fake-storage-file',
    );

    expect(mockPrismaService.file.create).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 26 — US01 : MOT DE PASSE TROP COURT
  // =====================================================

  it('should reject an upload with a password shorter than 6 characters', async () => {
    const file = {
      originalname: 'test.pdf',
      filename: 'fake-storage-file',
      mimetype: 'application/pdf',
      size: 1024,
    } as Express.Multer.File;

    // Empêcher toute suppression physique réelle.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await expect(
      service.upload(file, 'user-A', 7, '123'),
    ).rejects.toThrow(BadRequestException);

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'fake-storage-file',
    );

    expect(mockPrismaService.file.create).not.toHaveBeenCalled();
  });
});