import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Récupérer la requête HTTP.
    const request = context.switchToHttp().getRequest<Request>();

    // Lire l'en-tête Authorization.
    const authorization = request.headers.authorization;

    // Vérifier que l'en-tête utilise le format Bearer <token>.
    const [type, token] = authorization?.split(' ') ?? [];

    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token manquant ou invalide');
    }

    try {
      // Vérifier la signature et la date d'expiration du JWT.
      await this.jwtService.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Token manquant ou invalide');
    }

    // Autoriser la requête si le JWT est valide.
    return true;
  }
}
