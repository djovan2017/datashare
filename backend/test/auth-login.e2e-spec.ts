import { Test, type TestingModule } from '@nestjs/testing';
import {
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import request from 'supertest';
import type { App } from 'supertest/types.js';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth/jwt-auth.guard.js';

describe('US04 - Connexion (integration HTTP)', () => {
  let app: INestApplication<App>;

  // =====================================================
  // SERVICE D'AUTHENTIFICATION SIMULÉ
  // =====================================================
  // Aucun accès réel à PostgreSQL.

  const mockAuthService = {
    register: vi.fn(),
    login: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    mockAuthService.login.mockResolvedValue({
      access_token: 'fake-jwt-token-for-tests',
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

    // Reproduire la validation configurée dans main.ts.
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
  // TEST 1 — CONNEXION VALIDE
  // =====================================================

  it('should log in with valid credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@datashare.fr',
        password: 'Password123!',
      })
      .expect(200);

    expect(response.body).toEqual({
      access_token: 'fake-jwt-token-for-tests',
    });

    expect(mockAuthService.login).toHaveBeenCalledTimes(1);

    expect(mockAuthService.login).toHaveBeenCalledWith({
      email: 'test@datashare.fr',
      password: 'Password123!',
    });
  });

  // =====================================================
  // TEST 2 — EMAIL INVALIDE
  // =====================================================

  it('should reject an invalid email', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'invalid-email',
        password: 'Password123!',
      })
      .expect(400);

    expect(mockAuthService.login).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 3 — MOT DE PASSE VIDE
  // =====================================================

  it('should reject an empty password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@datashare.fr',
        password: '',
      })
      .expect(400);

    expect(mockAuthService.login).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 4 — MOT DE PASSE ABSENT
  // =====================================================

  it('should reject login without a password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@datashare.fr',
      })
      .expect(400);

    expect(mockAuthService.login).not.toHaveBeenCalled();
  });

  // =====================================================
  // TEST 5 — CHAMP SUPPLÉMENTAIRE INTERDIT
  // =====================================================

  it('should reject unexpected fields', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test@datashare.fr',
        password: 'Password123!',
        isAdmin: true,
      })
      .expect(400);

    expect(mockAuthService.login).not.toHaveBeenCalled();
  });
});