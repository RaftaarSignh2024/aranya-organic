import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../schemas/catalog.schema';
import {
  InventoryBatch,
  InventoryBatchDocument,
  InventoryMovement,
  InventoryMovementDocument,
} from '../schemas/inventory.schema';
import {
  AdminActivityLog,
  AdminActivityLogDocument,
  BlogPost,
  BlogPostDocument,
  Coupon,
  CouponDocument,
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
  ServiceablePincode,
  ServiceablePincodeDocument,
  StoreSetting,
  StoreSettingDocument,
} from '../schemas/marketing.schema';
import { Order, OrderDocument } from '../schemas/order.schema';
import { normalizeOrder } from '../common/normalize';
import {
  PurchaseOrder,
  PurchaseOrderDocument,
  Supplier,
  SupplierDocument,
} from '../schemas/supplier.schema';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class AdminOperationsService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(InventoryBatch.name)
    private batchModel: Model<InventoryBatchDocument>,
    @InjectModel(InventoryMovement.name)
    private movementModel: Model<InventoryMovementDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Supplier.name) private supplierModel: Model<SupplierDocument>,
    @InjectModel(PurchaseOrder.name)
    private poModel: Model<PurchaseOrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Coupon.name) private couponModel: Model<CouponDocument>,
    @InjectModel(BlogPost.name) private blogModel: Model<BlogPostDocument>,
    @InjectModel(ServiceablePincode.name)
    private pincodeModel: Model<ServiceablePincodeDocument>,
    @InjectModel(NewsletterSubscriber.name)
    private newsletterModel: Model<NewsletterSubscriberDocument>,
    @InjectModel(AdminActivityLog.name)
    private logModel: Model<AdminActivityLogDocument>,
    @InjectModel(StoreSetting.name)
    private settingModel: Model<StoreSettingDocument>,
  ) {}

  async getInventoryOverview() {
    const [products, movements, batches] = await Promise.all([
      this.productModel.find({ status: { $ne: 'ARCHIVED' } }).lean(),
      this.movementModel.find().sort({ createdAt: -1 }).limit(60).lean(),
      this.batchModel
        .find({ remainingQty: { $gt: 0 } })
        .sort({ expiresAt: 1 })
        .lean(),
    ]);

    const variants = products.flatMap((p) =>
      p.variants.map((v) => ({
        ...v,
        id: String(v._id),
        productId: String(p._id),
        productName: p.name,
        product: { name: p.name, category: { name: '' } },
      })),
    );
    const totalValuation = variants.reduce(
      (s, v) =>
        s + Math.max(0, v.stock) * (v.costPrice || v.sellingPrice * 0.6),
      0,
    );

    return {
      variants,
      movements: movements.map((m) => ({
        ...m,
        id: String(m._id),
        variant: { sku: m.sku, name: '', product: { name: '' } },
      })),
      batches: batches.map((b) => ({
        ...b,
        id: String(b._id),
        variant: { sku: b.sku, name: '', product: { name: '' } },
      })),
      summary: {
        totalSkus: variants.length,
        totalUnits: variants.reduce((s, v) => s + Math.max(0, v.stock), 0),
        lowStockCount: variants.filter(
          (v) => v.stock > 0 && v.stock <= v.minStockLevel,
        ).length,
        outOfStockCount: variants.filter((v) => v.stock <= 0).length,
        totalValuation: Number(totalValuation.toFixed(2)),
      },
    };
  }

  async recordMovement(
    dto: {
      sku: string;
      type: string;
      quantity: number;
      unitCost?: number;
      batchNumber?: string;
      expiresAt?: string;
      reason?: string;
      authorizeNegative?: boolean;
    },
    adminId: string,
  ) {
    const product = await this.productModel.findOne({ 'variants.sku': dto.sku });
    if (!product) throw new NotFoundException(`SKU not found: ${dto.sku}`);

    const variant = product.variants.find((v) => v.sku === dto.sku);
    if (!variant) throw new NotFoundException(`Variant not found: ${dto.sku}`);

    const absQty = Math.abs(Number(dto.quantity));
    let delta = absQty;
    if (['OUTWARD', 'DAMAGED', 'EXPIRED'].includes(dto.type)) delta = -absQty;
    else if (dto.type === 'ADJUSTMENT') delta = Number(dto.quantity);

    const previousStock = variant.stock;
    const newStock = previousStock + delta;

    if (
      newStock < 0 &&
      !variant.allowNegativeStock &&
      !dto.authorizeNegative
    ) {
      throw new BadRequestException(
        `Insufficient stock for ${dto.sku}. Available: ${previousStock}`,
      );
    }

    let batchId: Types.ObjectId | undefined;
    if (delta > 0 && dto.batchNumber) {
      const batch = await this.batchModel.create({
        productId: product._id,
        variantId: variant._id,
        sku: variant.sku,
        batchNumber: dto.batchNumber,
        quantity: delta,
        remainingQty: delta,
        costPrice: dto.unitCost ?? variant.costPrice,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      });
      batchId = batch._id;
    }

    variant.stock = newStock;
    await product.save();

    const movement = await this.movementModel.create({
      productId: product._id,
      variantId: variant._id,
      sku: variant.sku,
      batchId,
      type: dto.type,
      quantity: delta,
      previousStock,
      newStock,
      unitCost: dto.unitCost ?? variant.costPrice,
      referenceType: 'MANUAL',
      reason: dto.reason,
      performedById: new Types.ObjectId(adminId),
    });

    return { previousStock, newStock, movement };
  }

  async listOrders(q?: string, status?: string, paymentStatus?: string) {
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (q) {
      filter.$or = [
        { orderNumber: { $regex: q, $options: 'i' } },
        { shippingName: { $regex: q, $options: 'i' } },
        { shippingPhone: { $regex: q, $options: 'i' } },
      ];
    }
    const orders = await this.orderModel.find(filter).sort({ createdAt: -1 }).lean();
    return { orders: orders.map((o) => normalizeOrder(o)) };
  }

  async updateOrder(
    orderId: string,
    body: {
      status?: string;
      paymentStatus?: string;
      trackingNumber?: string;
      courierName?: string;
      internalNotes?: string;
      refundAmount?: number;
      notifyCustomer?: boolean;
      note?: string;
    },
    adminId: string,
  ) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');

    const prevStatus = order.status;
    if (body.status) order.status = body.status;
    if (body.paymentStatus) order.paymentStatus = body.paymentStatus;
    if (body.trackingNumber !== undefined)
      order.trackingNumber = body.trackingNumber;
    if (body.courierName !== undefined) order.courierName = body.courierName;
    if (body.internalNotes !== undefined)
      order.internalNotes = body.internalNotes;
    if (body.refundAmount !== undefined)
      order.refundAmount = Number(body.refundAmount);

    if (body.status && body.status !== prevStatus) {
      order.timeline.push({
        status: body.status,
        note: body.note || `Updated from ${prevStatus} to ${body.status}`,
        notifiedCustomer: Boolean(body.notifyCustomer ?? true),
        createdById: new Types.ObjectId(adminId),
        createdAt: new Date(),
      });

      if (
        (body.status === 'CANCELLED' || body.status === 'RETURNED') &&
        !['CANCELLED', 'RETURNED', 'REFUNDED'].includes(prevStatus)
      ) {
        for (const item of order.items) {
          await this.recordMovement(
            {
              sku: item.sku,
              type: body.status === 'RETURNED' ? 'RETURN' : 'ORDER_RELEASE',
              quantity: item.quantity,
              reason: `Order ${order.orderNumber} ${body.status}`,
            },
            adminId,
          );
        }
      }
    }

    await order.save();
    await this.logModel.create({
      userId: new Types.ObjectId(adminId),
      action: 'UPDATE_ORDER',
      entityType: 'Order',
      entityId: orderId,
      details: `Status: ${order.status}`,
    });
    return order;
  }

  async listSuppliersAndPOs() {
    const [suppliers, purchaseOrders, products] = await Promise.all([
      this.supplierModel.find().sort({ createdAt: -1 }).lean(),
      this.poModel
        .find()
        .populate('supplierId', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      this.productModel.find({ status: { $ne: 'ARCHIVED' } }).lean(),
    ]);
    const variants = products.flatMap((p) =>
      p.variants
        .filter((v) => v.isActive)
        .map((v) => ({
          id: String(v._id),
          name: v.name,
          sku: v.sku,
          costPrice: v.costPrice,
          product: { name: p.name },
        })),
    );
    return {
      suppliers: suppliers.map((s) => ({ ...s, id: String(s._id) })),
      purchaseOrders: purchaseOrders.map((po) => ({
        ...po,
        id: String(po._id),
        supplier: po.supplierId || { name: 'Supplier' },
        items: (po.items || []).map((i) => ({
          ...i,
          variant: {
            sku: i.sku,
            name: i.variantName,
            product: { name: i.productName },
          },
        })),
      })),
      variants,
    };
  }

  async createSupplier(body: Record<string, unknown>) {
    return this.supplierModel.create(body);
  }

  async createPO(
    body: {
      supplierId: string;
      notes?: string;
      items: {
        sku: string;
        quantityOrdered: number;
        unitCost: number;
        gstRate?: number;
      }[];
    },
    adminId: string,
  ) {
    const resolvedItems: PurchaseOrder['items'] = [];
    let subtotal = 0;
    let gstAmount = 0;

    for (const i of body.items) {
      const product = await this.productModel.findOne({ 'variants.sku': i.sku });
      if (!product) throw new NotFoundException(`SKU not found: ${i.sku}`);
      const v = product.variants.find((x) => x.sku === i.sku)!;
      const line = Number(i.quantityOrdered) * Number(i.unitCost);
      subtotal += line;
      gstAmount += (line * Number(i.gstRate || 5)) / 100;
      resolvedItems.push({
        productId: product._id,
        variantId: v._id!,
        sku: v.sku,
        productName: product.name,
        variantName: v.name,
        quantityOrdered: Number(i.quantityOrdered),
        quantityReceived: 0,
        unitCost: Number(i.unitCost),
        gstRate: Number(i.gstRate || 5),
        batchNumber: `BATCH-${Date.now().toString(36).toUpperCase()}`,
      });
    }

    return this.poModel.create({
      poNumber: `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId: new Types.ObjectId(body.supplierId),
      status: 'ORDERED',
      subtotal,
      gstAmount,
      totalAmount: subtotal + gstAmount,
      notes: body.notes,
      createdById: new Types.ObjectId(adminId),
      items: resolvedItems,
    });
  }

  async receivePO(poId: string, adminId: string) {
    const po = await this.poModel.findById(poId);
    if (!po) throw new NotFoundException('PO not found');
    if (po.status === 'RECEIVED') return po;

    for (const item of po.items) {
      const toReceive = item.quantityOrdered - item.quantityReceived;
      if (toReceive > 0) {
        await this.recordMovement(
          {
            sku: item.sku,
            type: 'INWARD',
            quantity: toReceive,
            unitCost: item.unitCost,
            batchNumber: item.batchNumber || `PO-${po.poNumber}`,
            reason: `Goods received from ${po.poNumber}`,
          },
          adminId,
        );
        item.quantityReceived = item.quantityOrdered;
      }
    }
    po.status = 'RECEIVED';
    po.receivedDate = new Date();
    await po.save();
    return po;
  }

  async listCustomers() {
    const customers = await this.userModel
      .find({ role: 'CUSTOMER' })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const orders = await this.orderModel
      .find({ status: { $ne: 'CANCELLED' } })
      .select('userId totalAmount')
      .lean();

    return {
      customers: customers.map((c) => {
        const custOrders = orders.filter(
          (o) => String(o.userId) === String(c._id),
        );
        return {
          ...c,
          id: String(c._id),
          orderCount: custOrders.length,
          lifetimeValue: Number(
            custOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2),
          ),
        };
      }),
    };
  }

  async updateCustomer(
    userId: string,
    body: { segment?: string; notes?: string; isActive?: boolean },
  ) {
    return this.userModel
      .findByIdAndUpdate(userId, body, { new: true })
      .select('-passwordHash');
  }

  async getReturnPolicy() {
    const doc = await this.settingModel
      .findOne({ key: 'return_policy' })
      .lean();
    if (doc?.value) {
      try {
        return { policy: JSON.parse(doc.value) };
      } catch {
        // fallback
      }
    }
    return {
      policy: {
        title: 'Return & Refund Policy',
        lastUpdated: 'December 2026',
        summary:
          'Every Aranya Organics jar is lab-tested and packed with care. If your order arrives damaged, leaking, or incorrect, we offer a hassle-free 7-day replacement or full refund.',
        sections: [
          {
            heading: '1. Eligibility for Returns',
            body: 'You may request a return or replacement within 7 days of delivery if you receive a damaged glass jar, broken seal, leaked honey/ghee, expired batch, or an incorrect product.',
          },
          {
            heading: '2. Non-Returnable Items',
            body: 'Because our products are certified organic consumable foods, opened or partially consumed jars cannot be returned unless there is a verified quality or transit issue.',
          },
          {
            heading: '3. Refund Process & Timeline',
            body: 'Once approved, refunds are initiated within 24–48 hours to your original payment method in 5–7 business days.',
          },
          {
            heading: '4. How to Raise a Return Request',
            body: 'Sign in to your Account, open Orders & Tracking, and click Request Return on the delivered order, or email care@aranyaorganics.in.',
          },
        ],
      },
    };
  }

  async saveReturnPolicy(policy: unknown) {
    await this.settingModel.findOneAndUpdate(
      { key: 'return_policy' },
      { key: 'return_policy', value: JSON.stringify(policy) },
      { upsert: true, returnDocument: 'after' },
    );
    return { policy };
  }

  async getHomepageSections() {
    const doc = await this.settingModel
      .findOne({ key: 'homepage_sections' })
      .lean();
    if (doc?.value) {
      try {
        return { sections: JSON.parse(doc.value) };
      } catch {
        // fallback
      }
    }
    return {
      sections: [
        { key: 'categories', eyebrow: 'Curated Pantry', title: 'Shop by Organic Category', visible: true, productIds: [] },
        { key: 'bestsellers', eyebrow: 'Customer Favorites', title: 'Best-Selling Organics', visible: true, productIds: [] },
        { key: 'newArrivals', eyebrow: 'Fresh This Season', title: 'New Arrivals', visible: true, productIds: [] },
        { key: 'featured', eyebrow: 'Curated Selection', title: 'Featured Harvests', visible: true, productIds: [] },
      ],
    };
  }

  async saveHomepageSections(sections: unknown[]) {
    await this.settingModel.findOneAndUpdate(
      { key: 'homepage_sections' },
      { key: 'homepage_sections', value: JSON.stringify(sections) },
      { upsert: true, returnDocument: 'after' },
    );
    return { sections };
  }

  async getMarketingData() {
    const [coupons, blogs, pincodes, subscribersCount] = await Promise.all([
      this.couponModel.find().sort({ createdAt: -1 }).lean(),
      this.blogModel.find().sort({ createdAt: -1 }).lean(),
      this.pincodeModel.find().sort({ pincode: 1 }).lean(),
      this.newsletterModel.countDocuments(),
    ]);
    return {
      coupons: coupons.map((c) => ({ ...c, id: String(c._id) })),
      blogs: blogs.map((b) => ({ ...b, id: String(b._id) })),
      pincodes: pincodes.map((p) => ({ ...p, id: String(p._id) })),
      subscribers: subscribersCount,
    };
  }

  async createCoupon(body: Record<string, unknown>) {
    return this.couponModel.create(body);
  }

  async askAi(prompt: string) {
    const [orders, products, customers] = await Promise.all([
      this.orderModel.find({ status: { $ne: 'CANCELLED' } }).lean(),
      this.productModel.find({ status: { $ne: 'ARCHIVED' } }).lean(),
      this.userModel.countDocuments({ role: 'CUSTOMER' }),
    ]);

    const revenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const lowStock = products
      .flatMap((p) => p.variants.map((v) => ({ ...v, productName: p.name })))
      .filter((v) => v.stock <= v.minStockLevel);

    const q = (prompt || '').toLowerCase();
    if (q.includes('stock') || q.includes('reorder')) {
      return {
        source: 'aranya-mongo-ai',
        reply: `Low/Out-of-stock SKUs (${lowStock.length}): ${lowStock
          .map((v) => `${v.productName} [${v.sku}: ${v.stock}]`)
          .join(', ')}`,
      };
    }

    return {
      source: 'aranya-mongo-ai',
      reply: `Live MongoDB Snapshot: Revenue ₹${revenue.toFixed(2)} across ${orders.length} orders, ${customers} customers, and ${lowStock.length} SKUs needing replenishment.`,
    };
  }
}
