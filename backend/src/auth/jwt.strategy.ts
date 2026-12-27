import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Model } from 'mongoose';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { User, UserDocument } from '../schemas/user.schema';

export interface JwtUserPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
}

function extractJwtFromCookie(req: Request): string | null {
  const raw = req?.headers?.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'aranya_session') {
      return decodeURIComponent(v.join('='));
    }
  }
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        extractJwtFromCookie,
      ]),
      ignoreExpiration: false,
      secretOrKey:
        config.get<string>('JWT_SECRET') ||
        'aranya-organics-nest-jwt-secret-change-in-prod',
    });
  }

  async validate(payload: JwtUserPayload) {
    const user = await this.userModel
      .findById(payload.sub)
      .select('email name role isActive segment')
      .lean();
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid or inactive user');
    }
    return {
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
      segment: user.segment,
    };
  }
}
