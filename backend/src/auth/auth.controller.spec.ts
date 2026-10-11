import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth/jwt-auth.guard.js';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    register: vi.fn(),
    login: vi.fn(),
  };

  const mockJwtService = {
    verifyAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        JwtAuthGuard,
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should register a user', async () => {
    const registerDto = {
      email: 'nouveau@datashare.local',
      password: 'MotDePasse123!',
    };

    const createdUser = {
      id: 'user-123',
      email: 'nouveau@datashare.local',
      createdAt: new Date(),
    };

    mockAuthService.register.mockResolvedValue(createdUser);

    const result = await controller.register(registerDto);

    expect(result).toEqual(createdUser);
    expect(mockAuthService.register).toHaveBeenCalledWith(registerDto);
  });

  it('should login a user', async () => {
    const loginDto = {
      email: 'test@datashare.local',
      password: 'MotDePasse123!',
    };

    mockAuthService.login.mockResolvedValue({
      accessToken: 'jwt-de-test',
    });

    const result = await controller.login(loginDto);

    expect(result).toEqual({
      accessToken: 'jwt-de-test',
    });

    expect(mockAuthService.login).toHaveBeenCalledWith(loginDto);
  });

  it('should return the protected profile message', () => {
    const result = controller.getProfile();

    expect(result).toEqual({
      message: 'Accès autorisé : JWT valide',
    });
  });
});