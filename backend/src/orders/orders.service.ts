import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../schemas/catalog.schema';
import { InventoryMovement, InventoryMovementDocument } from '../schemas/inventory.schema';
import {
  Coupon,
  CouponDocument,
  ServiceablePincode,
  ServiceablePincodeDocument,
} from '../schemas/marketing.schema';
import {
  Order,
  OrderDocument,
  ReturnRequest,
  ReturnRequestDocument,
} from '../schemas/order.schema';
import { normalizeOrder } from '../common/normalize';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(ReturnRequest.name)
    private returnModel: Model<ReturnRequestDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(InventoryMovement.name)
    private movementModel: Model<InventoryMovementDocument>,
    @InjectModel(Coupon.name) private couponModel: Model<CouponDocument>,
    @InjectModel(ServiceablePincode.name)
    private pincodeModel: Model<ServiceablePincodeDocument>,
  ) {}

  async checkPincode(pincode: string) {
    if (!/^\d{6}$/.test(pincode)) {
      throw new BadRequestException('Please enter a valid 6-digit PIN code');
    }
    const found = await this.pincodeModel.findOne({ pincode, isActive: true }).lean();
    if (found) return { serviceable: true, ...found };
    return {
      serviceable: true,
      pincode,
      city: 'Pan-India Express',
      state: 'India',
      deliveryDays: 5,
      codAvailable: true,
      shippingCharge: 69,
    };
  }

  async validateCoupon(code: string, subtotal: number) {
    const coupon = await this.couponModel
      .findOne({ code: code.trim().toUpperCase(), isActive: true })
      .lean();
    if (!coupon) throw new NotFoundException('Invalid or inactive coupon');
    const now = new Date();
    if (coupon.startsAt > now || (coupon.expiresAt && coupon.expiresAt < now)) {
      throw new BadRequestException('Coupon expired');
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('Coupon usage limit reached');
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new BadRequestException(
        `Minimum order ₹${coupon.minOrderAmount} required`,
      );
    }
    let discount =
      coupon.discountType === 'PERCENTAGE'
        ? (subtotal * coupon.discountValue) / 100
        : coupon.discountValue;
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
    return {
      code: coupon.code,
      description: coupon.description,
      discountAmount: Number(Math.min(discount, subtotal).toFixed(2)),
    };
  }

  async createOrder(
    dto: {
      items: { variantId?: string; sku?: string; quantity: number }[];
      shippingName: string;
      shippingPhone: string;
      guestEmail?: string;
      shippingLine1: string;
      shippingLine2?: string;
      shippingCity: string;
      shippingState: string;
      shippingPincode: string;
      paymentMethod: string;
      couponCode?: string;
    },
    userId?: string,
  ) {
    if (!dto.items?.length) {
      throw new BadRequestException('Cart cannot be empty');
    }

    let subtotal = 0;
    let totalGst = 0;
    const orderItems: Order['items'] = [];
    const stockUpdates: {
      product: ProductDocument;
      variantIndex: number;
      qty: number;
      prevStock: number;
    }[] = [];

    for (const item of dto.items) {
      let product: ProductDocument | null = null;
      if (item.variantId && Types.ObjectId.isValid(item.variantId)) {
        product = await this.productModel.findOne({
          'variants._id': new Types.ObjectId(item.variantId),
          status: 'PUBLISHED',
        });
      }
      if (!product && item.sku) {
        product = await this.productModel.findOne({
          'variants.sku': item.sku,
          status: 'PUBLISHED',
        });
      }
      if (!product) {
        throw new BadRequestException(
          'Selected product variant is unavailable. Please refresh your cart.',
        );
      }
      const vIdx = product.variants.findIndex(
        (v) =>
          (item.variantId && String(v._id) === item.variantId) ||
          (item.sku && v.sku === item.sku),
      );
      const variant = product.variants[vIdx];
      if (!variant || !variant.isActive) {
        throw new BadRequestException('Selected variant is inactive');
      }
      if (variant.stock < item.quantity && !variant.allowNegativeStock) {
        throw new BadRequestException(
          `Insufficient stock for SKU ${variant.sku}. Available: ${variant.stock}`,
        );
      }

      const lineTotal = variant.sellingPrice * item.quantity;
      const lineGst = Number(
        ((lineTotal * product.gstRate) / (100 + product.gstRate)).toFixed(2),
      );
      subtotal += lineTotal;
      totalGst += lineGst;

      orderItems.push({
        productId: product._id,
        variantId: variant._id!,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        quantity: item.quantity,
        mrp: variant.mrp,
        unitPrice: variant.sellingPrice,
        gstRate: product.gstRate,
        gstAmount: lineGst,
        totalPrice: lineTotal,
      });

      stockUpdates.push({
        product,
        variantIndex: vIdx,
        qty: item.quantity,
        prevStock: variant.stock,
      });
    }

    let discountAmount = 0;
    let appliedCoupon: string | undefined;
    if (dto.couponCode) {
      const c = await this.validateCoupon(dto.couponCode, subtotal);
      discountAmount = c.discountAmount;
      appliedCoupon = c.code;
      await this.couponModel.updateOne(
        { code: c.code },
        { $inc: { usedCount: 1 } },
      );
    }

    const pinRecord = await this.pincodeModel
      .findOne({ pincode: dto.shippingPincode })
      .lean();
    const shippingCharge =
      subtotal - discountAmount >= 799
        ? 0
        : pinRecord
          ? pinRecord.shippingCharge
          : 69;

    const totalAmount = Number(
      (subtotal - discountAmount + shippingCharge).toFixed(2),
    );
    const isIntra =
      dto.shippingState.trim().toLowerCase() === 'maharashtra';

    const orderNumber = `ARN-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;

    const order = await this.orderModel.create({
      orderNumber,
      userId: userId ? new Types.ObjectId(userId) : undefined,
      guestEmail: dto.guestEmail,
      guestPhone: dto.shippingPhone,
      shippingName: dto.shippingName,
      shippingPhone: dto.shippingPhone,
      shippingLine1: dto.shippingLine1,
      shippingLine2: dto.shippingLine2,
      shippingCity: dto.shippingCity,
      shippingState: dto.shippingState,
      shippingPincode: dto.shippingPincode,
      status: 'NEW_ORDER',
      paymentMethod: dto.paymentMethod,
      paymentStatus: dto.paymentMethod === 'COD' ? 'PENDING' : 'PAID',
      paymentGatewayRef:
        dto.paymentMethod === 'COD'
          ? undefined
          : `PAY-${Date.now().toString(36).toUpperCase()}`,
      subtotal,
      discountAmount,
      couponCode: appliedCoupon,
      gstAmount: Number(totalGst.toFixed(2)),
      cgstAmount: isIntra ? Number((totalGst / 2).toFixed(2)) : 0,
      sgstAmount: isIntra ? Number((totalGst / 2).toFixed(2)) : 0,
      igstAmount: isIntra ? 0 : Number(totalGst.toFixed(2)),
      shippingCharge,
      totalAmount,
      estimatedDelivery: new Date(
        Date.now() + (pinRecord?.deliveryDays || 4) * 86400000,
      ),
      items: orderItems,
      timeline: [
        {
          status: 'NEW_ORDER',
          note: `Order placed via ${dto.paymentMethod}`,
          notifiedCustomer: true,
        },
      ],
    });

    // Deduct stock and record audit movements
    for (const su of stockUpdates) {
      const v = su.product.variants[su.variantIndex];
      const newStock = v.stock - su.qty;
      v.stock = newStock;
      await su.product.save();

      await this.movementModel.create({
        productId: su.product._id,
        variantId: v._id,
        sku: v.sku,
        type: 'OUTWARD',
        quantity: -su.qty,
        previousStock: su.prevStock,
        newStock,
        unitCost: v.costPrice,
        referenceType: 'ORDER',
        referenceId: String(order._id),
        reason: `Customer Order ${orderNumber}`,
        performedById: userId ? new Types.ObjectId(userId) : undefined,
      });
    }

    return normalizeOrder(order.toObject());
  }

  async getCustomerOrders(userId: string) {
    const orders = await this.orderModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean();
    return orders.map((o) => normalizeOrder(o));
  }

  async requestReturn(userId: string, orderId: string, reason: string) {
    const order = await this.orderModel.findOne({
      _id: new Types.ObjectId(orderId),
      userId: new Types.ObjectId(userId),
    });
    if (!order) throw new NotFoundException('Order not found');

    const ret = await this.returnModel.create({
      orderId: order._id,
      userId: new Types.ObjectId(userId),
      reason,
      refundAmount: order.totalAmount,
    });

    order.status = 'RETURN_REQUESTED';
    order.timeline.push({
      status: 'RETURN_REQUESTED',
      note: `Customer requested return: ${reason}`,
      notifiedCustomer: true,
      createdAt: new Date(),
    });
    await order.save();
    return ret;
  }
}
