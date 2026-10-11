import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';

import { UsersService } from './users.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('UsersService', () => {
  let service: UsersService;

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should find a user by email', async () => {
    const user = {
      id: 'user-123',
      email: 'test@datashare.local',
      passwordHash: 'hash-de-test',
    };

    mockPrismaService.user.findUnique.mockResolvedValue(user);

    const result = await service.findByEmail('test@datashare.local');

    expect(result).toEqual(user);

    expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
      where: {
        email: 'test@datashare.local',
      },
    });
  });

  it('should return null when user does not exist', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue(null);

    const result = await service.findByEmail('inconnu@datashare.local');

    expect(result).toBeNull();
  });

  it('should create a user with a hashed password', async () => {
    const createdUser = {
      id: 'user-456',
      email: 'nouveau@datashare.local',
      createdAt: new Date(),
    };

    mockPrismaService.user.create.mockResolvedValue(createdUser);

    const result = await service.create(
      'nouveau@datashare.local',
      'hash-argon2id-de-test',
    );

    expect(result).toEqual(createdUser);

    expect(mockPrismaService.user.create).toHaveBeenCalledWith({
      data: {
        email: 'nouveau@datashare.local',
        passwordHash: 'hash-argon2id-de-test',
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
      },
    });
  });
});