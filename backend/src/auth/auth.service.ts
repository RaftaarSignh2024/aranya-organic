import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtService: JwtService,
  ) {}

  async register(dto: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.userModel.findOne({ email });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      name: dto.name,
      email,
      phone: dto.phone,
      passwordHash,
      role: 'CUSTOMER',
      segment: 'NEW',
    });

    const token = this.jwtService.sign({
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return {
      accessToken: token,
      user: {
        id: String(user._id),
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    };
  }

  async login(dto: { email: string; password: string }) {
    const user = await this.userModel.findOne({
      email: dto.email.toLowerCase().trim(),
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.jwtService.sign({
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return {
      accessToken: token,
      user: {
        id: String(user._id),
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
        segment: user.segment,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('-passwordHash')
      .populate('wishlist')
      .lean();
    if (!user) return null;
    return { ...user, id: String(user._id) };
  }

  async updateProfile(userId: string, body: { name?: string; phone?: string }) {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        {
          ...(body.name ? { name: body.name } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
        },
        { new: true },
      )
      .select('-passwordHash')
      .lean();
  }

  async addAddress(
    userId: string,
    addr: {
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
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException();
    if (addr.isDefault) {
      user.addresses.forEach((a) => (a.isDefault = false));
    }
    user.addresses.push({
      label: addr.label || 'Home',
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      country: 'India',
      isDefault: Boolean(addr.isDefault),
    });
    await user.save();
    return user.addresses.map((a) => ({
      ...(a as unknown as { toObject?: () => Record<string, unknown> }).toObject?.() ?? a,
      id: String(a._id),
    }));
  }

  async deleteAddress(userId: string, addressId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException();
    user.addresses = user.addresses.filter(
      (a) => String(a._id) !== addressId,
    );
    await user.save();
    return { ok: true };
  }

  async toggleWishlist(userId: string, productId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException();
    const oid = new Types.ObjectId(productId);
    const exists = user.wishlist.some((id) => String(id) === productId);
    if (exists) {
      user.wishlist = user.wishlist.filter((id) => String(id) !== productId);
    } else {
      user.wishlist.push(oid);
    }
    await user.save();
    return { wishlisted: !exists, wishlist: user.wishlist };
  }
}
