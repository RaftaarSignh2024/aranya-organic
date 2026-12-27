import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;
export type ReturnRequestDocument = HydratedDocument<ReturnRequest>;

@Schema({ _id: true })
export class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  variantId: Types.ObjectId;

  @Prop({ required: true })
  productName: string;

  @Prop({ required: true })
  variantName: string;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  mrp: number;

  @Prop({ required: true })
  unitPrice: number;

  @Prop({ required: true })
  gstRate: number;

  @Prop({ required: true })
  gstAmount: number;

  @Prop({ required: true })
  totalPrice: number;
}
export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ _id: true })
export class OrderTimelineEntry {
  @Prop({ required: true })
  status: string;

  @Prop()
  note?: string;

  @Prop({ default: false })
  notifiedCustomer: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdById?: Types.ObjectId;

  @Prop({ default: () => new Date() })
  createdAt: Date;
}
export const OrderTimelineEntrySchema =
  SchemaFactory.createForClass(OrderTimelineEntry);

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  orderNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop()
  guestEmail?: string;

  @Prop()
  guestPhone?: string;

  @Prop({ required: true })
  shippingName: string;

  @Prop({ required: true })
  shippingPhone: string;

  @Prop({ required: true })
  shippingLine1: string;

  @Prop()
  shippingLine2?: string;

  @Prop({ required: true })
  shippingCity: string;

  @Prop({ required: true })
  shippingState: string;

  @Prop({ required: true })
  shippingPincode: string;

  @Prop({
    type: String,
    enum: [
      'NEW_ORDER',
      'CONFIRMED',
      'PROCESSING',
      'PACKED',
      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'RETURN_REQUESTED',
      'RETURNED',
      'REFUNDED',
    ],
    default: 'NEW_ORDER',
  })
  status: string;

  @Prop({
    type: String,
    enum: ['COD', 'ONLINE', 'UPI', 'CARD'],
    default: 'COD',
  })
  paymentMethod: string;

  @Prop({
    type: String,
    enum: ['PENDING', 'PAID', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
    default: 'PENDING',
  })
  paymentStatus: string;

  @Prop()
  paymentGatewayRef?: string;

  @Prop({ required: true })
  subtotal: number;

  @Prop({ default: 0 })
  discountAmount: number;

  @Prop()
  couponCode?: string;

  @Prop({ default: 0 })
  gstAmount: number;

  @Prop({ default: 0 })
  cgstAmount: number;

  @Prop({ default: 0 })
  sgstAmount: number;

  @Prop({ default: 0 })
  igstAmount: number;

  @Prop({ default: 0 })
  shippingCharge: number;

  @Prop({ required: true })
  totalAmount: number;

  @Prop({ default: 0 })
  refundAmount: number;

  @Prop()
  trackingNumber?: string;

  @Prop()
  courierName?: string;

  @Prop()
  estimatedDelivery?: Date;

  @Prop()
  internalNotes?: string;

  @Prop({ type: [OrderItemSchema], default: [] })
  items: OrderItem[];

  @Prop({ type: [OrderTimelineEntrySchema], default: [] })
  timeline: OrderTimelineEntry[];
}
export const OrderSchema = SchemaFactory.createForClass(Order);

@Schema({ timestamps: true })
export class ReturnRequest {
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ required: true })
  reason: string;

  @Prop({
    type: String,
    enum: [
      'REQUESTED',
      'APPROVED',
      'PICKED_UP',
      'RECEIVED',
      'REFUNDED',
      'REJECTED',
    ],
    default: 'REQUESTED',
  })
  status: string;

  @Prop({ default: 0 })
  refundAmount: number;

  @Prop()
  adminNotes?: string;
}
export const ReturnRequestSchema = SchemaFactory.createForClass(ReturnRequest);
