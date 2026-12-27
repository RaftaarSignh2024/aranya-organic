import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SupplierDocument = HydratedDocument<Supplier>;
export type PurchaseOrderDocument = HydratedDocument<PurchaseOrder>;

@Schema({ timestamps: true })
export class Supplier {
  @Prop({ required: true })
  name: string;

  @Prop()
  contactName?: string;

  @Prop()
  email?: string;

  @Prop({ required: true })
  phone: string;

  @Prop()
  gstin?: string;

  @Prop()
  address?: string;

  @Prop()
  city?: string;

  @Prop()
  state?: string;

  @Prop()
  pincode?: string;

  @Prop({ default: 'Net 30' })
  paymentTerms: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  notes?: string;
}
export const SupplierSchema = SchemaFactory.createForClass(Supplier);

@Schema({ _id: true })
export class PurchaseOrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  variantId: Types.ObjectId;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  productName: string;

  @Prop({ required: true })
  variantName: string;

  @Prop({ required: true })
  quantityOrdered: number;

  @Prop({ default: 0 })
  quantityReceived: number;

  @Prop({ required: true })
  unitCost: number;

  @Prop({ default: 5 })
  gstRate: number;

  @Prop()
  batchNumber?: string;

  @Prop()
  expiresAt?: Date;
}
export const PurchaseOrderItemSchema =
  SchemaFactory.createForClass(PurchaseOrderItem);

@Schema({ timestamps: true })
export class PurchaseOrder {
  @Prop({ required: true, unique: true })
  poNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'Supplier', required: true })
  supplierId: Types.ObjectId;

  @Prop({
    type: String,
    enum: ['DRAFT', 'ORDERED', 'PARTIAL', 'RECEIVED', 'CANCELLED'],
    default: 'ORDERED',
  })
  status: string;

  @Prop({ default: 0 })
  subtotal: number;

  @Prop({ default: 0 })
  gstAmount: number;

  @Prop({ default: 0 })
  totalAmount: number;

  @Prop()
  expectedDate?: Date;

  @Prop()
  receivedDate?: Date;

  @Prop()
  notes?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdById?: Types.ObjectId;

  @Prop({ type: [PurchaseOrderItemSchema], default: [] })
  items: PurchaseOrderItem[];
}
export const PurchaseOrderSchema = SchemaFactory.createForClass(PurchaseOrder);
