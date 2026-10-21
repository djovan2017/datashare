import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma } from '../generated/prisma/client.js';

import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
  private readonly usersService: UsersService,
  private readonly jwtService: JwtService,
   ) {}

  async register(registerDto: RegisterDto) {
    const email = registerDto.email.trim().toLowerCase();

    // Vérifier si l'adresse e-mail est déjà utilisée.
    const existingUser = await this.usersService.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('Cette adresse e-mail est déjà utilisée');
    }

    // Hacher le mot de passe avant de l'enregistrer.
    const passwordHash = await argon2.hash(registerDto.password, {
      type: argon2.argon2id,
    });

    try {
      // Enregistrer le nouvel utilisateur dans PostgreSQL.
      return await this.usersService.create(email, passwordHash);
    } catch (error) {
      // Gérer aussi les inscriptions simultanées avec le même e-mail.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Cette adresse e-mail est déjà utilisée');
      }

      throw error;
    }
  }

  async login(loginDto: LoginDto) {
  // Normaliser l'adresse e-mail.
    const email = loginDto.email.trim().toLowerCase();

  // Rechercher l'utilisateur dans PostgreSQL.
    const user = await this.usersService.findByEmail(email);

  // Refuser la connexion si l'utilisateur n'existe pas.
    if (!user) {
      throw new UnauthorizedException('Identifiants invalides');
    }

  // Vérifier le mot de passe avec Argon2id.
    const isPasswordValid = await argon2.verify(
       user.passwordHash,
       loginDto.password,
     );

  // Refuser la connexion si le mot de passe est incorrect.
    if (!isPasswordValid) {
       throw new UnauthorizedException('Identifiants invalides');
      }

  // Préparer les informations à placer dans le JWT.
    const payload = {
       sub: user.id,
       email: user.email,
      };

  // Générer le JWT et le retourner au client.
    const accessToken = await this.jwtService.signAsync(payload);

    return { accessToken };


  }

}
