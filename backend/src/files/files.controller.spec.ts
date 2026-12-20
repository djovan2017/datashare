import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import type { Response } from 'express';

import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

import type { AuthenticatedRequest } from '../auth/guards/jwt-auth/jwt-auth.guard.js';

describe('FilesController', () => {
  let controller: FilesController;

  // =====================================================
  // SERVICES SIMULÉS
  // =====================================================

  // Aucune connexion réelle à PostgreSQL.
  const mockFilesService = {
    upload: vi.fn(),
    findMyFiles: vi.fn(),
    deleteMyFile: vi.fn(),
    deleteExpiredFiles: vi.fn(),
    removeStoredFile: vi.fn(),
    findByToken: vi.fn(),
    verifyFilePassword: vi.fn(),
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
  // TEST 2 — US05 : PROTECTION JWT DE L'HISTORIQUE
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
  // TEST 3 — US05 : IDENTITÉ AUTHENTIFIÉE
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

    expect(mockFilesService.findMyFiles).toHaveBeenCalledWith(
      'user-123',
    );

    expect(result).toEqual(expectedFiles);
  });

  // =====================================================
  // TEST 4 — US05 : ISOLATION DES UTILISATEURS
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

    expect(mockFilesService.findMyFiles).toHaveBeenNthCalledWith(
      1,
      'user-A',
    );

    expect(mockFilesService.findMyFiles).toHaveBeenNthCalledWith(
      2,
      'user-B',
    );

    expect(mockFilesService.findMyFiles).toHaveBeenCalledTimes(2);
  });

  // =====================================================
  // TEST 5 — US06 : PROTECTION JWT DE LA SUPPRESSION
  // =====================================================

  it('should protect deleteMyFile with JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      controller.deleteMyFile,
    ) as Array<new (...args: never[]) => unknown> | undefined;

    expect(guards).toBeDefined();
    expect(guards).toContain(JwtAuthGuard);
  });

  // =====================================================
  // TEST 6 — US06 : SUPPRESSION PAR L'UTILISATEUR CONNECTÉ
  // =====================================================

  it('should delete a file using the authenticated user ID', async () => {
    const request = {
      user: {
        id: 'user-A',
        email: 'a@example.com',
      },
    } as unknown as AuthenticatedRequest;

    const expectedResponse = {
      message: 'Fichier supprimé avec succès',
    };

    mockFilesService.deleteMyFile.mockResolvedValue(
      expectedResponse,
    );

    const result = await controller.deleteMyFile(
      'file-123',
      request,
    );

    expect(mockFilesService.deleteMyFile).toHaveBeenCalledWith(
      'file-123',
      'user-A',
    );

    expect(mockFilesService.deleteMyFile).toHaveBeenCalledTimes(1);

    expect(result).toEqual(expectedResponse);
  });

  // =====================================================
  // TEST 7 — US01 : TÉLÉVERSEMENT D'UN FICHIER
  // =====================================================

  it('should upload a file for the authenticated user', async () => {
    const file = {
      originalname: 'rapport.pdf',
      filename: 'stored-file-123',
      mimetype: 'application/pdf',
      size: 2048,
    } as Express.Multer.File;

    const request = {
      user: {
        id: 'user-A',
        email: 'a@example.com',
      },
      body: {
        expirationDays: '14',
        password: 'secret123',
      },
    } as unknown as AuthenticatedRequest;

    const expectedResponse = {
      id: 'file-123',
      token: 'download-token',
    };

    mockFilesService.upload.mockResolvedValue(expectedResponse);

    const result = await controller.upload(file, request);

    expect(mockFilesService.upload).toHaveBeenCalledWith(
      file,
      'user-A',
      14,
      'secret123',
    );

    expect(mockFilesService.upload).toHaveBeenCalledTimes(1);

    expect(result).toEqual(expectedResponse);
  });

  // =====================================================
  // TEST 8 — US01 : REFUS D'UN UPLOAD SANS FICHIER
  // =====================================================

  it('should reject an upload without a file', async () => {
    const request = {
      user: {
        id: 'user-A',
        email: 'a@example.com',
      },
      body: {},
    } as unknown as AuthenticatedRequest;

    await expect(
      controller.upload(
        undefined as unknown as Express.Multer.File,
        request,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(mockFilesService.upload).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 9 — US02 : INFORMATIONS D'UN FICHIER PUBLIC
  // =====================================================

  it('should return public file information without exposing internal data', async () => {
    const expiresAt = new Date('2027-01-01T12:00:00.000Z');

    const file = {
      id: 'file-123',
      originalName: 'rapport.pdf',
      storageName: 'internal-storage-name',
      size: 2048n,
      mimeType: 'application/pdf',
      expiresAt,
      passwordHash: null,
      userId: 'user-A',
    };

    mockFilesService.findByToken.mockResolvedValue(file);

    const result = await controller.getFileInfo('public-token');

    expect(mockFilesService.findByToken).toHaveBeenCalledWith(
      'public-token',
    );

    expect(result).toEqual({
      originalName: 'rapport.pdf',
      size: '2048',
      mimeType: 'application/pdf',
      expiresAt,
      protected: false,
    });

    // Ne pas exposer les informations internes.
    expect(result).not.toHaveProperty('storageName');
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('userId');
  });

  // =====================================================
  // TEST 10 — US02 : IDENTIFIER UN FICHIER PROTÉGÉ
  // =====================================================

  it('should indicate when a file is password protected', async () => {
    const expiresAt = new Date('2027-01-01T12:00:00.000Z');

    mockFilesService.findByToken.mockResolvedValue({
      originalName: 'confidentiel.pdf',
      size: 4096n,
      mimeType: 'application/pdf',
      expiresAt,
      passwordHash: 'argon2-hash',
    });

    const result = await controller.getFileInfo(
      'protected-token',
    );

    expect(result).toEqual({
      originalName: 'confidentiel.pdf',
      size: '4096',
      mimeType: 'application/pdf',
      expiresAt,
      protected: true,
    });
  });

  // =====================================================
  // TEST 11 — US02 : REFUS DU TÉLÉCHARGEMENT DIRECT
  // D'UN FICHIER PROTÉGÉ
  // =====================================================

  it('should reject direct download of a protected file', async () => {
    mockFilesService.findByToken.mockResolvedValue({
      originalName: 'confidentiel.pdf',
      storageName: 'stored-file-123',
      size: 4096n,
      passwordHash: 'argon2-hash',
    });

    // La réponse HTTP est simulée.
    const response = {
      setHeader: vi.fn(),
    } as unknown as Response;

    await expect(
      controller.download('protected-token', response),
    ).rejects.toThrow(ForbiddenException);

    expect(mockFilesService.findByToken).toHaveBeenCalledWith(
      'protected-token',
    );

    // Aucun en-tête de téléchargement ne doit être préparé.
    expect(response.setHeader).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 12 — US02 : MOT DE PASSE ABSENT
  // =====================================================

  it('should reject protected download without a password', async () => {
    const response = {
      setHeader: vi.fn(),
    } as unknown as Response;

    await expect(
      controller.downloadProtected(
        'protected-token',
        {},
        response,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(
      mockFilesService.verifyFilePassword,
    ).not.toHaveBeenCalled();

    expect(response.setHeader).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 13 — US02 : MOT DE PASSE VIDE
  // =====================================================

  it('should reject protected download with an empty password', async () => {
    const response = {
      setHeader: vi.fn(),
    } as unknown as Response;

    await expect(
      controller.downloadProtected(
        'protected-token',
        { password: '' },
        response,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(
      mockFilesService.verifyFilePassword,
    ).not.toHaveBeenCalled();

    expect(response.setHeader).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 14 — US02 : VÉRIFICATION DU TOKEN ET DU MOT DE PASSE
  // =====================================================

  it('should pass token and password to the service before downloading', async () => {
    // Simuler le refus d'un mot de passe incorrect par le service.
    mockFilesService.verifyFilePassword.mockRejectedValue(
      new ForbiddenException('Mot de passe incorrect'),
    );

    const response = {
      setHeader: vi.fn(),
    } as unknown as Response;

    await expect(
      controller.downloadProtected(
        'protected-token',
        { password: 'wrong-password' },
        response,
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(
      mockFilesService.verifyFilePassword,
    ).toHaveBeenCalledWith(
      'protected-token',
      'wrong-password',
    );

    expect(
      mockFilesService.verifyFilePassword,
    ).toHaveBeenCalledTimes(1);

    // Aucun téléchargement ne démarre après le refus.
    expect(response.setHeader).not.toHaveBeenCalled();
  });
});