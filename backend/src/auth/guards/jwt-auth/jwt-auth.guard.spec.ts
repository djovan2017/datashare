import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';

import { JwtAuthGuard } from './jwt-auth.guard.js';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  const mockJwtService = {
    verifyAsync: vi.fn(),
  };

  // Simuler une requête HTTP avec un en-tête Authorization
  const createExecutionContext = (
    authorization?: string,
  ): ExecutionContext => {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: { authorization },
        }),
      }),
    } as ExecutionContext;
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should reject a request without JWT', async () => {
    const context = createExecutionContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should reject a request with an invalid JWT', async () => {
    const context = createExecutionContext('Bearer faux.token.invalide');

    mockJwtService.verifyAsync.mockRejectedValue(
      new Error('invalid signature'),
    );

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).toHaveBeenCalledWith(
      'faux.token.invalide',
    );
  });

  it('should reject an expired JWT', async () => {
    const context = createExecutionContext('Bearer token-expire');

    mockJwtService.verifyAsync.mockRejectedValue(
      new Error('jwt expired'),
    );

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).toHaveBeenCalledWith(
      'token-expire',
    );
  });

  it('should allow access with a valid JWT', async () => {
    const context = createExecutionContext('Bearer token-valide');

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      email: 'test@datashare.local',
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);

    expect(mockJwtService.verifyAsync).toHaveBeenCalledWith(
      'token-valide',
    );
  });

  it('should reject an Authorization header without Bearer', async () => {
    const context = createExecutionContext('Basic token-valide');

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
  });
});