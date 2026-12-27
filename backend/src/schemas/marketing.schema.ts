import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;
export type ServiceablePincodeDocument = HydratedDocument<ServiceablePincode>;
export type BlogPostDocument = HydratedDocument<BlogPost>;
export type NewsletterSubscriberDocument =
  HydratedDocument<NewsletterSubscriber>;
export type ReviewDocument = HydratedDocument<Review>;
export type AdminActivityLogDocument = HydratedDocument<AdminActivityLog>;
export type StoreSettingDocument = HydratedDocument<StoreSetting>;

@Schema({ timestamps: true })
export class Coupon {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string;

  @Prop()
  description?: string;

  @Prop({ type: String, enum: ['PERCENTAGE', 'FIXED'], default: 'PERCENTAGE' })
  discountType: string;

  @Prop({ required: true })
  discountValue: number;

  @Prop({ default: 0 })
  minOrderAmount: number;

  @Prop()
  maxDiscount?: number;

  @Prop()
  usageLimit?: number;

  @Prop({ default: 0 })
  usedCount: number;

  @Prop({ default: () => new Date() })
  startsAt: Date;

  @Prop()
  expiresAt?: Date;

  @Prop({ default: true })
  isActive: boolean;
}
export const CouponSchema = SchemaFactory.createForClass(Coupon);

@Schema({ timestamps: true })
export class ServiceablePincode {
  @Prop({ required: true, unique: true })
  pincode: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  state: string;

  @Prop({ default: 3 })
  deliveryDays: number;

  @Prop({ default: true })
  codAvailable: boolean;

  @Prop({ default: 0 })
  shippingCharge: number;

  @Prop({ default: true })
  isActive: boolean;
}
export const ServiceablePincodeSchema =
  SchemaFactory.createForClass(ServiceablePincode);

@Schema({ timestamps: true })
export class BlogPost {
  @Prop({ required: true })
  title: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ required: true })
  excerpt: string;

  @Prop({ required: true })
  content: string;

  @Prop()
  coverImage?: string;

  @Prop({ default: 'Dr. Kavya Sharma' })
  authorName: string;

  @Prop({ default: 'Organic Living' })
  category: string;

  @Prop({ default: true })
  isPublished: boolean;

  @Prop({ default: () => new Date() })
  publishedAt: Date;
}
export const BlogPostSchema = SchemaFactory.createForClass(BlogPost);

@Schema({ timestamps: true })
export class NewsletterSubscriber {
  @Prop({ required: true, unique: true, lowercase: true })
  email: string;

  @Prop({ default: true })
  isActive: boolean;
}
export const NewsletterSubscriberSchema =
  SchemaFactory.createForClass(NewsletterSubscriber);

@Schema({ timestamps: true })
export class Review {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  userName: string;

  @Prop({ required: true, min: 1, max: 5 })
  rating: number;

  @Prop()
  title?: string;

  @Prop({ required: true })
  comment: string;

  @Prop({ default: false })
  isVerifiedPurchase: boolean;

  @Prop({ default: true })
  isApproved: boolean;
}
export const ReviewSchema = SchemaFactory.createForClass(Review);

@Schema({ timestamps: true })
export class AdminActivityLog {
  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ required: true })
  action: string;

  @Prop({ required: true })
  entityType: string;

  @Prop()
  entityId?: string;

  @Prop()
  details?: string;
}
export const AdminActivityLogSchema =
  SchemaFactory.createForClass(AdminActivityLog);

@Schema({ timestamps: true })
export class StoreSetting {
  @Prop({ required: true, unique: true })
  key: string;

  @Prop({ required: true })
  value: string;
}
export const StoreSettingSchema = SchemaFactory.createForClass(StoreSetting);
