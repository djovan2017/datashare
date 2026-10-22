import { Test, type TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

import type { AuthenticatedRequest } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

describe('FilesController', () => {
  let controller: FilesController;

  // Simulation du service : aucune connexion à PostgreSQL.
  const mockFilesService = {
    upload: vi.fn(),
    findMyFiles: vi.fn(),
    deleteExpiredFiles: vi.fn(),
    removeStoredFile: vi.fn(),
  };

  const mockJwtService = {
    verifyAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [
        {
          provide: FilesService,
          useValue: mockFilesService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    controller = module.get<FilesController>(FilesController);
  });

  // =====================================================
  // TEST 1 — INITIALISATION DU CONTRÔLEUR
  // =====================================================

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =====================================================
  // TEST 2 — PROTECTION JWT DE LA ROUTE US05
  // =====================================================

  it('should protect getMyFiles with JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      controller.getMyFiles,
    ) as Array<new (...args: never[]) => unknown> | undefined;

    expect(guards).toBeDefined();
    expect(guards).toContain(JwtAuthGuard);
  });

  // =====================================================
  // TEST 3 — UTILISATION DE L'IDENTITÉ AUTHENTIFIÉE
  // =====================================================

  it('should retrieve files belonging to the authenticated user', async () => {
    const request = {
      user: {
        id: 'user-123',
        email: 'user@example.com',
      },
    } as unknown as AuthenticatedRequest;

    const expectedFiles = [
      {
        id: 'file-123',
        originalName: 'rapport.pdf',
        size: '2048',
        status: 'active',
      },
    ];

    mockFilesService.findMyFiles.mockResolvedValue(expectedFiles);

    const result = await controller.getMyFiles(request);

    // Le contrôleur transmet l'identifiant du JWT au service.
    expect(mockFilesService.findMyFiles).toHaveBeenCalledWith(
      'user-123',
    );

    expect(result).toEqual(expectedFiles);
  });

  // =====================================================
  // TEST 4 — ISOLATION DES IDENTIFIANTS UTILISATEURS
  // =====================================================

  it('should use the current user ID for each request', async () => {
    const firstRequest = {
      user: {
        id: 'user-A',
        email: 'a@example.com',
      },
    } as unknown as AuthenticatedRequest;

    const secondRequest = {
      user: {
        id: 'user-B',
        email: 'b@example.com',
      },
    } as unknown as AuthenticatedRequest;

    mockFilesService.findMyFiles.mockResolvedValue([]);

    await controller.getMyFiles(firstRequest);
    await controller.getMyFiles(secondRequest);

    // Première requête : utilisateur A.
    expect(mockFilesService.findMyFiles).toHaveBeenNthCalledWith(
      1,
      'user-A',
    );

    // Deuxième requête : utilisateur B.
    expect(mockFilesService.findMyFiles).toHaveBeenNthCalledWith(
      2,
      'user-B',
    );

    expect(mockFilesService.findMyFiles).toHaveBeenCalledTimes(2);
  });
});