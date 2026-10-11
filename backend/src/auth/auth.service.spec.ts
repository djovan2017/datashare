import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { vi } from 'vitest';
import * as argon2 from 'argon2';

import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';

describe('AuthService', () => {
  let service: AuthService;

  const mockUsersService = {
    findByEmail: vi.fn(),
    create: vi.fn(),
  };

  const mockJwtService = {
    signAsync: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // ==========================================
  // TEST INITIAL
  // ==========================================

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==========================================
  // US03 - INSCRIPTION
  // ==========================================

  it('should reject registration if email already exists', async () => {
    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-123',
      email: 'test@datashare.local',
    });

    await expect(
      service.register({
        email: 'test@datashare.local',
        password: 'MotDePasse123!',
      }),
    ).rejects.toThrow('Cette adresse e-mail est déjà utilisée');

    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it('should register a new user with an Argon2id hashed password', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);

    const createdUser = {
      id: 'user-456',
      email: 'nouveau@datashare.local',
      createdAt: new Date(),
    };

    mockUsersService.create.mockResolvedValue(createdUser);

    const result = await service.register({
      email: 'nouveau@datashare.local',
      password: 'MotDePasse123!',
    });

    expect(result).toEqual(createdUser);
    expect(mockUsersService.create).toHaveBeenCalledOnce();

    const passwordHash = mockUsersService.create.mock.calls[0][1];

    expect(passwordHash).toMatch(/^\$argon2id\$/);
    expect(passwordHash).not.toBe('MotDePasse123!');
  });

  // ==========================================
  // US04 - CONNEXION AVEC JWT
  // ==========================================

  it('should reject login if user does not exist', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'inconnu@datashare.local',
        password: 'MotDePasse123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(mockJwtService.signAsync).not.toHaveBeenCalled();
  });

  it('should reject login if password is incorrect', async () => {
    const passwordHash = await argon2.hash('BonMotDePasse123!', {
      type: argon2.argon2id,
    });

    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-123',
      email: 'test@datashare.local',
      passwordHash,
    });

    await expect(
      service.login({
        email: 'test@datashare.local',
        password: 'MauvaisMotDePasse123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(mockJwtService.signAsync).not.toHaveBeenCalled();
  });

  it('should return a JWT when credentials are valid', async () => {
    const password = 'MotDePasse123!';

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-123',
      email: 'test@datashare.local',
      passwordHash,
    });

    mockJwtService.signAsync.mockResolvedValue('jwt-de-test');

    const result = await service.login({
      email: 'test@datashare.local',
      password,
    });

    expect(result).toEqual({
      accessToken: 'jwt-de-test',
    });

    expect(mockJwtService.signAsync).toHaveBeenCalledOnce();
  });

  it('should normalize email before login', async () => {
    const password = 'MotDePasse123!';

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-123',
      email: 'test@datashare.local',
      passwordHash,
    });

    mockJwtService.signAsync.mockResolvedValue('jwt-de-test');

    await service.login({
      email: '  TEST@DataShare.Local  ',
      password,
    });

    expect(mockUsersService.findByEmail).toHaveBeenCalledWith(
      'test@datashare.local',
    );
  });

  it('should include user ID and email in JWT payload', async () => {
    const password = 'MotDePasse123!';

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-789',
      email: 'utilisateur@datashare.local',
      passwordHash,
    });

    mockJwtService.signAsync.mockResolvedValue('jwt-de-test');

    await service.login({
      email: 'utilisateur@datashare.local',
      password,
    });

    expect(mockJwtService.signAsync).toHaveBeenCalledWith({
      sub: 'user-789',
      email: 'utilisateur@datashare.local',
    });
  });

  it('should return the same error message for unknown email and wrong password', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'inconnu@datashare.local',
        password: 'MotDePasse123!',
      }),
    ).rejects.toThrow('Identifiants invalides');

    const passwordHash = await argon2.hash('BonMotDePasse123!', {
      type: argon2.argon2id,
    });

    mockUsersService.findByEmail.mockResolvedValue({
      id: 'user-123',
      email: 'test@datashare.local',
      passwordHash,
    });

    await expect(
      service.login({
        email: 'test@datashare.local',
        password: 'MauvaisMotDePasse123!',
      }),
    ).rejects.toThrow('Identifiants invalides');

    expect(mockJwtService.signAsync).not.toHaveBeenCalled();
  });
});