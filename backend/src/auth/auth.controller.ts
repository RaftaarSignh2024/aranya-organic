import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../common/auth.guard';
import { ResponseMessage } from '../common/response.interceptor';

class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

class RegisterDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(6)
  password: string;
}

@ApiTags('Auth & Account')
@Controller()
export class AuthController {
  constructor(private authService: AuthService) {}

  private setSessionCookie(res: Response, token: string) {
    res.cookie('aranya_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  @Post('auth/register')
  @ResponseMessage('Account created successfully.')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);
    this.setSessionCookie(res, result.accessToken);
    return result;
  }

  @Post('auth/login')
  @ResponseMessage('Signed in successfully.')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);
    this.setSessionCookie(res, result.accessToken);
    return result;
  }

  @Post('auth/logout')
  @ResponseMessage('Signed out successfully.')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('aranya_session', { path: '/' });
    return { ok: true };
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('auth/me')
  async me(@Req() req: { user?: { userId: string } }) {
    if (!req.user?.userId) return { user: null };
    const user = await this.authService.getProfile(req.user.userId);
    return { user };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch('auth/me')
  @ResponseMessage('Profile updated successfully.')
  async updateMe(
    @Req() req: { user: { userId: string } },
    @Body() body: { name?: string; phone?: string },
  ) {
    const user = await this.authService.updateProfile(req.user.userId, body);
    return { user };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('account/addresses')
  async getAddresses(@Req() req: { user: { userId: string } }) {
    const profile = await this.authService.getProfile(req.user.userId);
    const addresses = (profile?.addresses || []).map((a) => ({
      ...a,
      id: String(a._id),
    }));
    return { addresses };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('account/addresses')
  @ResponseMessage('Address saved successfully.')
  async addAddress(
    @Req() req: { user: { userId: string } },
    @Body()
    body: {
      label?: string;
      fullName: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
      isDefault?: boolean;
    },
  ) {
    const addresses = await this.authService.addAddress(req.user.userId, body);
    return { address: addresses[addresses.length - 1], addresses };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('account/addresses')
  deleteAddress(
    @Req() req: { user: { userId: string } },
    @Query('id') id: string,
  ) {
    return this.authService.deleteAddress(req.user.userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('account/wishlist')
  async getWishlist(@Req() req: { user: { userId: string } }) {
    const profile = await this.authService.getProfile(req.user.userId);
    const items = (profile?.wishlist || []).map((p: unknown) => {
      const prod = p as Record<string, any>;
      return {
        id: String(prod._id),
        productId: String(prod._id),
        product: {
          ...prod,
          id: String(prod._id),
          variants: (prod.variants || []).map((v: Record<string, any>) => ({
            ...v,
            id: String(v._id),
          })),
        },
      };
    });
    return { items };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('account/wishlist')
  toggleWishlist(
    @Req() req: { user: { userId: string } },
    @Body() body: { productId: string },
  ) {
    return this.authService.toggleWishlist(req.user.userId, body.productId);
  }
}
