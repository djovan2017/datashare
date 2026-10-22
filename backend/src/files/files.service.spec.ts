import { Test, type TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { FilesService } from './files.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('FilesService', () => {
  let service: FilesService;

  // Mock Prisma : aucune connexion à PostgreSQL.
  const mockPrismaService = {
    file: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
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

    // Simuler la suppression physique pour protéger les vrais fichiers.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    // Rechercher uniquement les fichiers expirés non nettoyés.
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

    // Le fichier physique doit être supprimé.
    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'expired-storage-file',
    );

    // Enregistrer la date de suppression physique.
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
  // TEST 3 — AUCUN FICHIER EXPIRÉ À NETTOYER
  // =====================================================

  it('should not delete files when none are expired', async () => {
    mockPrismaService.file.findMany.mockResolvedValue([]);

    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    expect(removeStoredFileSpy).not.toHaveBeenCalled();

    // Aucune date de nettoyage ne doit être enregistrée.
    expect(mockPrismaService.file.update).not.toHaveBeenCalled();

    // Aucun enregistrement ne doit être supprimé.
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 4 — ÉCHEC DE LA SUPPRESSION PHYSIQUE
  // =====================================================

  it('should not mark a file as cleaned when physical deletion fails', async () => {
    const expiredFile = {
      id: 'expired-file-error',
      storageName: 'storage-file-error',
    };

    mockPrismaService.file.findMany.mockResolvedValue([
      expiredFile,
    ]);

    // Simuler une erreur lors de la suppression physique.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockRejectedValue(new Error('Permission denied'));

    // Le service intercepte l'erreur et la journalise.
    await expect(
      service.deleteExpiredFiles(),
    ).resolves.toBeUndefined();

    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'storage-file-error',
    );

    // Le fichier ne doit PAS être marqué comme nettoyé.
    expect(mockPrismaService.file.update).not.toHaveBeenCalled();

    // Les métadonnées doivent rester en base.
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 5 — HISTORIQUE VIDE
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
  // TEST 6 — FICHIER ACTIF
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
  // TEST 7 — FICHIER EXPIRÉ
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
  // TEST 8 — CONFIDENTIALITÉ DES DONNÉES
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

    // Les informations sensibles ne doivent pas être retournées.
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
  // TEST 9 — ISOLATION ENTRE UTILISATEURS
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
});