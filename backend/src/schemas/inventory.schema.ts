import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type InventoryBatchDocument = HydratedDocument<InventoryBatch>;
export type InventoryMovementDocument = HydratedDocument<InventoryMovement>;

@Schema({ timestamps: true })
export class InventoryBatch {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  variantId: Types.ObjectId;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  batchNumber: string;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  remainingQty: number;

  @Prop({ default: 0 })
  costPrice: number;

  @Prop()
  manufacturedAt?: Date;

  @Prop()
  expiresAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Supplier' })
  supplierId?: Types.ObjectId;
}
export const InventoryBatchSchema = SchemaFactory.createForClass(InventoryBatch);

@Schema({ timestamps: true })
export class InventoryMovement {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  variantId: Types.ObjectId;

  @Prop({ required: true })
  sku: string;

  @Prop({ type: Types.ObjectId, ref: 'InventoryBatch' })
  batchId?: Types.ObjectId;

  @Prop({
    type: String,
    enum: [
      'INWARD',
      'OUTWARD',
      'ADJUSTMENT',
      'DAMAGED',
      'EXPIRED',
      'RETURN',
      'ORDER_RESERVE',
      'ORDER_RELEASE',
    ],
    required: true,
  })
  type: string;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  previousStock: number;

  @Prop({ required: true })
  newStock: number;

  @Prop({ default: 0 })
  unitCost: number;

  @Prop()
  referenceType?: string;

  @Prop()
  referenceId?: string;

  @Prop()
  reason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  performedById?: Types.ObjectId;
}
export const InventoryMovementSchema =
  SchemaFactory.createForClass(InventoryMovement);
