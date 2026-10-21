import { Test, type TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { FilesService } from './files.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('FilesService', () => {
  let service: FilesService;

  // Mock de Prisma : aucune connexion à PostgreSQL.
  const mockPrismaService = {
    file: {
      create: vi.fn(),
      findMany: vi.fn(),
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

  // TEST 1 : vérifier que le service est correctement créé.
  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // TEST 2 : vérifier la suppression des fichiers expirés.
  it('should delete expired files from storage and database', async () => {
    const expiredFile = {
      id: 'expired-file-123',
      storageName: 'expired-storage-file',
    };

    // Prisma retourne un fichier expiré.
    mockPrismaService.file.findMany.mockResolvedValue([expiredFile]);

    // Prisma simule sa suppression en base de données.
    mockPrismaService.file.delete.mockResolvedValue(expiredFile);

    // Simuler la suppression physique pour protéger les vrais fichiers.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    // Vérifier que Prisma recherche les fichiers expirés.
    expect(mockPrismaService.file.findMany).toHaveBeenCalledWith({
      where: {
        expiresAt: {
          lte: expect.any(Date),
        },
      },
    });

    // Vérifier que le fichier physique est ciblé pour suppression.
    expect(removeStoredFileSpy).toHaveBeenCalledWith(
      'expired-storage-file',
    );

    // Vérifier que l'enregistrement correspondant est supprimé.
    expect(mockPrismaService.file.delete).toHaveBeenCalledWith({
      where: {
        id: 'expired-file-123',
      },
    });
  });

  // TEST 3 : vérifier qu'aucune suppression n'a lieu
  // lorsqu'aucun fichier expiré n'est trouvé.
  it('should not delete files when none are expired', async () => {
    // Prisma ne retourne aucun fichier expiré.
    mockPrismaService.file.findMany.mockResolvedValue([]);

    // Simuler la suppression physique.
    const removeStoredFileSpy = vi
      .spyOn(service, 'removeStoredFile')
      .mockResolvedValue(undefined);

    await service.deleteExpiredFiles();

    // Vérifier qu'aucun fichier physique n'est supprimé.
    expect(removeStoredFileSpy).not.toHaveBeenCalled();

    // Vérifier qu'aucun enregistrement n'est supprimé.
    expect(mockPrismaService.file.delete).not.toHaveBeenCalled();
  });
});