import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import request from 'supertest';
import type { App } from 'supertest/types.js';

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  vi,
} from 'vitest';

import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth/jwt-auth.guard.js';

describe('US04 - Sécurité JWT (integration HTTP)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;

  const testSecret = 'datashare-jwt-secret-only-for-automated-tests';

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [AuthController],
        providers: [
          JwtAuthGuard,
          {
            provide: AuthService,
            useValue: {
              register: vi.fn(),
              login: vi.fn(),
            },
          },
          {
            provide: JwtService,
            useValue: new JwtService({
              secret: testSecret,
              signOptions: {
                expiresIn: '1h',
              },
            }),
          },
        ],
      }).compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    jwtService = moduleFixture.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  // TEST 1 — Aucun JWT
  it('should reject a request without a token', async () => {
    await request(app.getHttpServer())
      .get('/auth/profile')
      .expect(401);
  });

  // TEST 2 — Format Authorization incorrect
  it('should reject a token without Bearer prefix', async () => {
    await request(app.getHttpServer())
      .get('/auth/profile')
      .set('Authorization', 'invalid-token')
      .expect(401);
  });

  // TEST 3 — JWT invalide
  it('should reject an invalid JWT', async () => {
    await request(app.getHttpServer())
      .get('/auth/profile')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  // TEST 4 — JWT valide
  it('should allow access with a valid JWT', async () => {
    const token = await jwtService.signAsync({
      sub: 'test-user-123',
    });

    const response = await request(app.getHttpServer())
      .get('/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'Accès autorisé : JWT valide',
    });
  });
});