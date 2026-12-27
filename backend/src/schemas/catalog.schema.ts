import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CategoryDocument = HydratedDocument<Category>;
export type BrandDocument = HydratedDocument<Brand>;
export type ProductDocument = HydratedDocument<Product>;

@Schema({ timestamps: true })
export class Category {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  slug: string;

  @Prop()
  description?: string;

  @Prop()
  imageUrl?: string;

  @Prop({ type: Types.ObjectId, ref: 'Category' })
  parentId?: Types.ObjectId;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  seoTitle?: string;

  @Prop()
  seoDescription?: string;
}
export const CategorySchema = SchemaFactory.createForClass(Category);

@Schema({ timestamps: true })
export class Brand {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  slug: string;

  @Prop()
  description?: string;

  @Prop()
  logoUrl?: string;

  @Prop({ default: true })
  isActive: boolean;
}
export const BrandSchema = SchemaFactory.createForClass(Brand);

@Schema({ _id: true })
export class ProductImage {
  @Prop({ required: true })
  url: string;

  @Prop()
  alt?: string;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ default: false })
  isPrimary: boolean;
}
export const ProductImageSchema = SchemaFactory.createForClass(ProductImage);

@Schema({ _id: true, timestamps: true })
export class ProductVariant {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  barcode: string;

  @Prop({ required: true })
  mrp: number;

  @Prop({ required: true })
  sellingPrice: number;

  @Prop({ default: 0 })
  costPrice: number;

  @Prop({ default: 500 })
  weightGrams: number;

  @Prop({ default: 0 })
  stock: number;

  @Prop({ default: 10 })
  minStockLevel: number;

  @Prop({ default: false })
  allowNegativeStock: boolean;

  @Prop({ default: false })
  isDefault: boolean;

  @Prop({ default: true })
  isActive: boolean;
}
export const ProductVariantSchema = SchemaFactory.createForClass(ProductVariant);

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  slug: string;

  @Prop()
  shortDescription?: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'Category', required: true })
  categoryId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Brand' })
  brandId?: Types.ObjectId;

  @Prop({
    type: String,
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
    default: 'PUBLISHED',
  })
  status: string;

  @Prop({ default: false })
  isFeatured: boolean;

  @Prop({ default: false })
  isBestseller: boolean;

  @Prop({ default: false })
  isNewArrival: boolean;

  @Prop({ default: true })
  isOrganicCertified: boolean;

  @Prop()
  origin?: string;

  @Prop()
  sourcingStory?: string;

  @Prop()
  ingredients?: string;

  @Prop({ type: Object })
  nutritionalInfo?: Record<string, string>;

  @Prop()
  storageInstructions?: string;

  @Prop()
  manufacturingInfo?: string;

  @Prop()
  shelfLife?: string;

  @Prop()
  certifications?: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ default: '0901' })
  hsnCode: string;

  @Prop({ default: 5 })
  gstRate: number;

  @Prop()
  seoTitle?: string;

  @Prop()
  seoDescription?: string;

  @Prop({ default: 0 })
  ratingAvg: number;

  @Prop({ default: 0 })
  reviewCount: number;

  @Prop({ type: [ProductImageSchema], default: [] })
  images: ProductImage[];

  @Prop({ type: [ProductVariantSchema], default: [] })
  variants: ProductVariant[];
}
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ 'variants.sku': 1 });
ProductSchema.index({ name: 'text', shortDescription: 'text', tags: 'text' });
