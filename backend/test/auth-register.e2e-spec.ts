import { Test, type TestingModule } from '@nestjs/testing';
import {
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import request from 'supertest';
import type { App } from 'supertest/types.js';

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth/jwt-auth.guard.js';

describe('US03 - Inscription (integration HTTP)', () => {
  let app: INestApplication<App>;

  const mockAuthService = {
    register: vi.fn(),
    login: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    mockAuthService.register.mockResolvedValue({
      id: 'test-user-123',
      email: 'test@datashare.fr',
    });

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [AuthController],
        providers: [
          {
            provide: AuthService,
            useValue: mockAuthService,
          },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({
          canActivate: () => true,
        })
        .compile();

    app = moduleFixture.createNestApplication();

    // Reproduire la configuration de validation de main.ts.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  // =====================================================
  // TEST 1 — INSCRIPTION VALIDE
  // =====================================================

  it('should register a user with valid data', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@datashare.fr',
        password: 'Password123!',
      })
      .expect(201);

    expect(response.body).toEqual({
      id: 'test-user-123',
      email: 'test@datashare.fr',
    });

    expect(mockAuthService.register).toHaveBeenCalledTimes(1);

    expect(mockAuthService.register).toHaveBeenCalledWith({
      email: 'test@datashare.fr',
      password: 'Password123!',
    });
  });

  // =====================================================
  // TEST 2 — EMAIL INVALIDE
  // =====================================================

  it('should reject an invalid email', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'invalid-email',
        password: 'Password123!',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 3 — MOT DE PASSE TROP COURT
  // =====================================================

  it('should reject a password shorter than 8 characters', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@datashare.fr',
        password: '1234567',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 4 — CHAMP SUPPLÉMENTAIRE INTERDIT
  // =====================================================

  it('should reject unexpected fields', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@datashare.fr',
        password: 'Password123!',
        isAdmin: true,
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 5 — MOT DE PASSE ABSENT
  // =====================================================

  it('should reject registration without a password', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@datashare.fr',
      })
      .expect(400);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });
});