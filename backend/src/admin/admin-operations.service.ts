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
import {
  Order,
  OrderDocument,
  ReturnRequest,
  ReturnRequestDocument,
} from '../schemas/order.schema';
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
    @InjectModel(ReturnRequest.name)
    private returnModel: Model<ReturnRequestDocument>,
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

  async getCustomerDetail(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid customer ID');
    }
    const customer = await this.userModel
      .findById(userId)
      .select('-passwordHash')
      .lean();
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const [orders, returns] = await Promise.all([
      this.orderModel
        .find({ userId: new Types.ObjectId(userId) })
        .sort({ createdAt: -1 })
        .lean(),
      this.returnModel
        .find({ userId: new Types.ObjectId(userId) })
        .populate('orderId', 'orderNumber')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const activeOrders = orders.filter((o) => o.status !== 'CANCELLED');
    const lifetimeValue = Number(
      activeOrders.reduce((s, o) => s + (o.totalAmount || 0), 0).toFixed(2),
    );
    const avgOrderValue = activeOrders.length
      ? Number((lifetimeValue / activeOrders.length).toFixed(2))
      : 0;

    return {
      customer: {
        ...customer,
        id: String(customer._id),
      },
      stats: {
        orderCount: activeOrders.length,
        lifetimeValue,
        avgOrderValue,
        lastOrderDate: orders[0]
          ? (orders[0] as unknown as { createdAt: Date }).createdAt
          : null,
        returnsCount: returns.length,
      },
      orders: orders.map((o) => normalizeOrder(o)),
      returns: returns.map((r) => {
        const ord = r.orderId as unknown as { orderNumber?: string } | null;
        return {
          id: String(r._id),
          orderNumber: ord?.orderNumber || 'N/A',
          reason: r.reason,
          status: r.status,
          refundAmount: r.refundAmount || 0,
          createdAt: (r as unknown as { createdAt: Date }).createdAt,
        };
      }),
    };
  }

  async updateCustomer(
    userId: string,
    body: { segment?: string; notes?: string; isActive?: boolean },
    adminId?: string,
  ) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid customer ID');
    }
    const updated = await this.userModel
      .findByIdAndUpdate(userId, body, { returnDocument: 'after' })
      .select('-passwordHash')
      .lean();
    if (!updated) {
      throw new NotFoundException('Customer not found');
    }
    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action:
        body.isActive !== undefined
          ? body.isActive
            ? 'ACTIVATE_CUSTOMER'
            : 'DEACTIVATE_CUSTOMER'
          : 'UPDATE_CUSTOMER',
      entityType: 'User',
      entityId: userId,
      details: `Updated ${updated.email}: segment=${updated.segment}, active=${updated.isActive}`,
    });
    return { customer: { ...updated, id: String(updated._id) } };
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
    if (q.includes('seo') || q.includes('description') || q.includes('copy')) {
      return {
        source: 'aranya-mongo-ai',
        reply: `SEO Product Copy Template:\nTitle: Certified Organic ${products[0]?.name || 'Aranya Harvest'} — Pure, Lab-Tested & Farm-Direct\nMeta: Shop small-batch, chemical-free organic essentials sourced directly from regenerative Indian farms. Lab-tested purity with fast pan-India delivery.`,
      };
    }
    if (q.includes('gst') || q.includes('tax')) {
      const gstTotal = orders.reduce((s, o) => s + (o.gstAmount || 0), 0);
      return {
        source: 'aranya-mongo-ai',
        reply: `GST Snapshot: Total GST collected across ${orders.length} active orders is ₹${gstTotal.toFixed(2)}. Visit Tax & GST (/admin/gst) for GSTR-1 HSN summaries and state-wise CGST/SGST/IGST splits.`,
      };
    }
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

  async deleteCoupon(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid coupon ID');
    }
    await this.couponModel.findByIdAndDelete(id);
    return { ok: true };
  }

  async createPincode(body: {
    pincode: string;
    city: string;
    state: string;
    deliveryDays?: number;
    shippingCharge?: number;
  }) {
    const pincode = String(body.pincode || '').trim();
    if (!/^\d{6}$/.test(pincode)) {
      throw new BadRequestException('PIN code must be 6 digits');
    }
    const created = await this.pincodeModel.findOneAndUpdate(
      { pincode },
      {
        pincode,
        city: String(body.city || '').trim(),
        state: String(body.state || '').trim(),
        deliveryDays: Number(body.deliveryDays || 3),
        shippingCharge: Number(body.shippingCharge || 0),
        isServiceable: true,
      },
      { upsert: true, returnDocument: 'after' },
    );
    return { pincode: { ...created.toObject(), id: String(created._id) } };
  }

  async deletePincode(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid pincode ID');
    }
    await this.pincodeModel.findByIdAndDelete(id);
    return { ok: true };
  }

  async getReturnRequests(status?: string) {
    const query: Record<string, unknown> = {};
    if (status) query.status = status;
    const rows = await this.returnModel
      .find(query)
      .populate('orderId', 'orderNumber totalAmount shippingName shippingPhone status paymentStatus')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    return {
      returns: rows.map((r) => {
        const ord = r.orderId as unknown as {
          _id?: Types.ObjectId;
          orderNumber?: string;
          totalAmount?: number;
          shippingName?: string;
          shippingPhone?: string;
          status?: string;
          paymentStatus?: string;
        } | null;
        const usr = r.userId as unknown as { name?: string; email?: string } | null;
        return {
          id: String(r._id),
          orderId: ord?._id ? String(ord._id) : String(r.orderId),
          orderNumber: ord?.orderNumber || 'N/A',
          orderTotal: ord?.totalAmount || 0,
          customerName: usr?.name || ord?.shippingName || 'Guest',
          customerEmail: usr?.email || '',
          customerPhone: ord?.shippingPhone || '',
          reason: r.reason,
          status: r.status,
          refundAmount: r.refundAmount || 0,
          adminNotes: r.adminNotes || '',
          createdAt: (r as unknown as { createdAt: Date }).createdAt,
        };
      }),
    };
  }

  async updateReturnRequest(
    id: string,
    body: { status: string; refundAmount?: number; adminNotes?: string },
    adminId?: string,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid return request ID');
    }
    const existing = await this.returnModel.findById(id);
    if (!existing) throw new NotFoundException('Return request not found');

    existing.status = body.status;
    if (body.refundAmount !== undefined) {
      existing.refundAmount = Number(body.refundAmount);
    }
    if (body.adminNotes !== undefined) {
      existing.adminNotes = body.adminNotes;
    }
    await existing.save();

    if (existing.orderId) {
      const orderUpdate: Record<string, unknown> = {};
      if (body.status === 'REFUNDED') {
        orderUpdate.status = 'REFUNDED';
        orderUpdate.paymentStatus = 'REFUNDED';
        if (existing.refundAmount > 0) {
          orderUpdate.refundAmount = existing.refundAmount;
        }
      } else if (body.status === 'APPROVED') {
        orderUpdate.status = 'RETURN_REQUESTED';
      } else if (body.status === 'RECEIVED') {
        orderUpdate.status = 'RETURNED';
      }
      if (Object.keys(orderUpdate).length) {
        await this.orderModel.findByIdAndUpdate(existing.orderId, {
          $set: orderUpdate,
          $push: {
            timeline: {
              status: String(orderUpdate.status || body.status),
              note: `Return ${body.status}${body.adminNotes ? `: ${body.adminNotes}` : ''}`,
              notifiedCustomer: true,
              createdAt: new Date(),
            },
          },
        });
      }
    }

    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action: 'UPDATE_RETURN_REQUEST',
      entityType: 'ReturnRequest',
      entityId: id,
      details: `Status=${body.status}, Refund=₹${existing.refundAmount}`,
    });

    return { returnRequest: { ...existing.toObject(), id: String(existing._id) } };
  }

  async getAuditLogs(action?: string, entityType?: string, q?: string) {
    const query: Record<string, unknown> = {};
    if (action) query.action = action;
    if (entityType) query.entityType = entityType;
    if (q) {
      query.$or = [
        { action: new RegExp(q, 'i') },
        { entityType: new RegExp(q, 'i') },
        { details: new RegExp(q, 'i') },
      ];
    }
    const logs = await this.logModel
      .find(query)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    return {
      logs: logs.map((l) => {
        const usr = l.userId as unknown as {
          name?: string;
          email?: string;
          role?: string;
        } | null;
        return {
          id: String(l._id),
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId || '',
          details: l.details || '',
          actorName: usr?.name || 'System',
          actorEmail: usr?.email || '',
          actorRole: usr?.role || 'ADMIN',
          createdAt: (l as unknown as { createdAt: Date }).createdAt,
        };
      }),
    };
  }

  private defaultGstConfig() {
    return {
      legalName: 'Aranya Organics Pvt. Ltd.',
      gstin: '27AABCA1234F1Z5',
      originState: 'Maharashtra',
      invoicePrefix: 'ARN-INV',
      priceInclusive: true,
      shippingSacCode: '996812',
      shippingGstRate: 18,
    };
  }

  async getGstReport(
    from?: string,
    to?: string,
    slab?: string,
    state?: string,
  ) {
    const [settingDoc, products] = await Promise.all([
      this.settingModel.findOne({ key: 'gst_config' }).lean(),
      this.productModel
        .find({ status: { $ne: 'ARCHIVED' } })
        .populate('categoryId', 'name')
        .sort({ name: 1 })
        .lean(),
    ]);

    let config = this.defaultGstConfig();
    if (settingDoc?.value) {
      try {
        config = { ...config, ...JSON.parse(settingDoc.value) };
      } catch {
        // fallback to default
      }
    }

    const orderQuery: Record<string, unknown> = {
      status: { $nin: ['CANCELLED', 'REFUNDED'] },
    };
    if (from || to) {
      const createdAt: Record<string, Date> = {};
      if (from) createdAt.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        createdAt.$lte = end;
      }
      orderQuery.createdAt = createdAt;
    }
    if (state) {
      orderQuery.shippingState = new RegExp(`^${state}$`, 'i');
    }

    const orders = await this.orderModel
      .find(orderQuery)
      .sort({ createdAt: -1 })
      .lean();

    const productMeta = new Map<
      string,
      { hsnCode: string; gstRate: number; name: string }
    >();
    for (const p of products) {
      productMeta.set(String(p._id), {
        hsnCode: p.hsnCode || '0901',
        gstRate: Number(p.gstRate ?? 5),
        name: p.name,
      });
    }

    const originNorm = (config.originState || 'Maharashtra')
      .trim()
      .toLowerCase();
    const slabFilter =
      slab !== undefined && slab !== '' ? Number(slab) : null;

    const round2 = (n: number) => Math.round(n * 100) / 100;

    let orderCount = 0;
    let taxableValue = 0;
    let totalGst = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let grossInvoiceValue = 0;
    let zeroRatedValue = 0;

    const hsnMap = new Map<
      string,
      {
        hsnCode: string;
        gstRate: number;
        description: string;
        qty: number;
        taxableValue: number;
        cgst: number;
        sgst: number;
        igst: number;
        totalTax: number;
      }
    >();

    const slabMap = new Map<
      number,
      {
        gstRate: number;
        itemsCount: number;
        taxableValue: number;
        cgst: number;
        sgst: number;
        igst: number;
        totalTax: number;
      }
    >();

    const stateMap = new Map<
      string,
      {
        state: string;
        supplyType: 'Intra-State' | 'Inter-State';
        ordersCount: number;
        taxableValue: number;
        cgst: number;
        sgst: number;
        igst: number;
        totalTax: number;
      }
    >();

    const invoices: {
      id: string;
      orderNumber: string;
      createdAt: Date;
      customerName: string;
      shippingState: string;
      supplyType: 'Intra-State' | 'Inter-State';
      taxableValue: number;
      cgst: number;
      sgst: number;
      igst: number;
      totalGst: number;
      totalAmount: number;
      paymentStatus: string;
      status: string;
    }[] = [];

    for (const o of orders) {
      const shipState = (o.shippingState || config.originState || 'Unknown').trim();
      const isIntra = shipState.toLowerCase() === originNorm;
      const supplyType: 'Intra-State' | 'Inter-State' = isIntra
        ? 'Intra-State'
        : 'Inter-State';

      let orderTaxable = 0;
      let orderGst = 0;
      let matchedSlab = false;

      for (const item of o.items || []) {
        const meta = productMeta.get(String(item.productId));
        const rate = Number(item.gstRate ?? meta?.gstRate ?? 5);
        if (slabFilter !== null && rate !== slabFilter) continue;
        matchedSlab = true;

        const hsnCode = meta?.hsnCode || '0901';
        const lineTotal = Number(item.totalPrice || 0);
        const lineGst = Number(item.gstAmount || 0);
        const lineTaxable = Math.max(0, lineTotal - lineGst);
        const lineCgst = isIntra ? lineGst / 2 : 0;
        const lineSgst = isIntra ? lineGst / 2 : 0;
        const lineIgst = isIntra ? 0 : lineGst;

        orderTaxable += lineTaxable;
        orderGst += lineGst;
        if (rate === 0) zeroRatedValue += lineTaxable;

        const hsnKey = `${hsnCode}__${rate}`;
        const existingHsn = hsnMap.get(hsnKey) || {
          hsnCode,
          gstRate: rate,
          description: meta?.name || item.productName,
          qty: 0,
          taxableValue: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          totalTax: 0,
        };
        existingHsn.qty += Number(item.quantity || 0);
        existingHsn.taxableValue += lineTaxable;
        existingHsn.cgst += lineCgst;
        existingHsn.sgst += lineSgst;
        existingHsn.igst += lineIgst;
        existingHsn.totalTax += lineGst;
        hsnMap.set(hsnKey, existingHsn);

        const existingSlab = slabMap.get(rate) || {
          gstRate: rate,
          itemsCount: 0,
          taxableValue: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          totalTax: 0,
        };
        existingSlab.itemsCount += Number(item.quantity || 0);
        existingSlab.taxableValue += lineTaxable;
        existingSlab.cgst += lineCgst;
        existingSlab.sgst += lineSgst;
        existingSlab.igst += lineIgst;
        existingSlab.totalTax += lineGst;
        slabMap.set(rate, existingSlab);
      }

      if (slabFilter !== null && !matchedSlab) continue;

      orderCount += 1;
      const ordCgst = isIntra ? orderGst / 2 : 0;
      const ordSgst = isIntra ? orderGst / 2 : 0;
      const ordIgst = isIntra ? 0 : orderGst;

      taxableValue += orderTaxable;
      totalGst += orderGst;
      cgstTotal += ordCgst;
      sgstTotal += ordSgst;
      igstTotal += ordIgst;
      grossInvoiceValue += Number(o.totalAmount || 0);

      const stEntry = stateMap.get(shipState) || {
        state: shipState,
        supplyType,
        ordersCount: 0,
        taxableValue: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        totalTax: 0,
      };
      stEntry.ordersCount += 1;
      stEntry.taxableValue += orderTaxable;
      stEntry.cgst += ordCgst;
      stEntry.sgst += ordSgst;
      stEntry.igst += ordIgst;
      stEntry.totalTax += orderGst;
      stateMap.set(shipState, stEntry);

      invoices.push({
        id: String(o._id),
        orderNumber: o.orderNumber,
        createdAt: (o as unknown as { createdAt: Date }).createdAt,
        customerName: o.shippingName,
        shippingState: shipState,
        supplyType,
        taxableValue: round2(orderTaxable),
        cgst: round2(ordCgst),
        sgst: round2(ordSgst),
        igst: round2(ordIgst),
        totalGst: round2(orderGst),
        totalAmount: round2(Number(o.totalAmount || 0)),
        paymentStatus: o.paymentStatus,
        status: o.status,
      });
    }

    return {
      config,
      summary: {
        orderCount,
        taxableValue: round2(taxableValue),
        totalGst: round2(totalGst),
        cgst: round2(cgstTotal),
        sgst: round2(sgstTotal),
        igst: round2(igstTotal),
        grossInvoiceValue: round2(grossInvoiceValue),
        zeroRatedValue: round2(zeroRatedValue),
      },
      hsnSummary: Array.from(hsnMap.values())
        .map((r) => ({
          ...r,
          taxableValue: round2(r.taxableValue),
          cgst: round2(r.cgst),
          sgst: round2(r.sgst),
          igst: round2(r.igst),
          totalTax: round2(r.totalTax),
        }))
        .sort((a, b) => b.taxableValue - a.taxableValue),
      slabSummary: Array.from(slabMap.values())
        .map((r) => ({
          ...r,
          taxableValue: round2(r.taxableValue),
          cgst: round2(r.cgst),
          sgst: round2(r.sgst),
          igst: round2(r.igst),
          totalTax: round2(r.totalTax),
        }))
        .sort((a, b) => a.gstRate - b.gstRate),
      stateSummary: Array.from(stateMap.values())
        .map((r) => ({
          ...r,
          taxableValue: round2(r.taxableValue),
          cgst: round2(r.cgst),
          sgst: round2(r.sgst),
          igst: round2(r.igst),
          totalTax: round2(r.totalTax),
        }))
        .sort((a, b) => b.taxableValue - a.taxableValue),
      invoices: invoices.slice(0, 100),
      products: products.map((p) => ({
        id: String(p._id),
        name: p.name,
        categoryName:
          (p.categoryId as unknown as { name?: string })?.name || 'General',
        gstRate: Number(p.gstRate ?? 5),
        hsnCode: p.hsnCode || '0901',
        status: p.status,
      })),
    };
  }

  async saveGstConfig(config: Record<string, unknown>, adminId?: string) {
    const merged = { ...this.defaultGstConfig(), ...config };
    await this.settingModel.findOneAndUpdate(
      { key: 'gst_config' },
      { key: 'gst_config', value: JSON.stringify(merged) },
      { upsert: true, returnDocument: 'after' },
    );
    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action: 'UPDATE_GST_CONFIG',
      entityType: 'StoreSetting',
      entityId: 'gst_config',
      details: `Updated GSTIN=${merged.gstin}, originState=${merged.originState}`,
    });
    return { config: merged };
  }

  async updateProductGst(
    productId: string,
    body: { gstRate?: number; hsnCode?: string },
    adminId?: string,
  ) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new BadRequestException('Invalid product ID');
    }
    const update: Record<string, unknown> = {};
    if (body.gstRate !== undefined) {
      const rate = Number(body.gstRate);
      if (Number.isNaN(rate) || rate < 0 || rate > 28) {
        throw new BadRequestException('GST rate must be between 0 and 28');
      }
      update.gstRate = rate;
    }
    if (body.hsnCode !== undefined) {
      update.hsnCode = String(body.hsnCode).trim();
    }
    const updated = await this.productModel
      .findByIdAndUpdate(productId, update, { returnDocument: 'after' })
      .lean();
    if (!updated) {
      throw new NotFoundException('Product not found');
    }
    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action: 'UPDATE_PRODUCT_GST',
      entityType: 'Product',
      entityId: productId,
      details: `Updated HSN=${updated.hsnCode}, GST=${updated.gstRate}% for ${updated.name}`,
    });
    return {
      product: {
        id: String(updated._id),
        name: updated.name,
        gstRate: updated.gstRate,
        hsnCode: updated.hsnCode,
      },
    };
  }

  async getStorefrontContent() {
    const [testDoc, guideDoc] = await Promise.all([
      this.settingModel.findOne({ key: 'homepage_testimonials' }).lean(),
      this.settingModel.findOne({ key: 'homepage_guides' }).lean(),
    ]);

    let testimonials = [
      {
        id: 'test-1',
        name: 'Ananya Deshmukh',
        city: 'Mumbai',
        quote:
          'The A2 Gir Cow Bilona Ghee has the exact grainy texture and aroma my grandmother used to make at home.',
        rating: 5,
        visible: true,
      },
      {
        id: 'test-2',
        name: 'Dr. Vikramaditya Rao',
        city: 'Bengaluru',
        quote:
          'Finally a brand that shares real batch traceability and NMR purity data. Lakadong turmeric potency is unmatched.',
        rating: 5,
        visible: true,
      },
      {
        id: 'test-3',
        name: 'Meera Krishnan',
        city: 'Chennai',
        quote:
          'Switched our entire kitchen to Aranya cold-pressed oils and unpolished dals. Delivery is always plastic-free and prompt.',
        rating: 5,
        visible: true,
      },
    ];
    if (testDoc?.value) {
      try {
        testimonials = JSON.parse(testDoc.value);
      } catch {
        // fallback
      }
    }

    let guides = [
      {
        id: 'blog-1',
        category: 'Ayurveda & Ghee',
        title: 'Why Bilona-Churned A2 Ghee Retains More Butyrate',
        excerpt:
          'Slow-culturing whole A2 milk into curd before wooden-churning preserves fat-soluble vitamins and gut-nourishing short-chain fatty acids.',
        visible: true,
      },
      {
        id: 'blog-2',
        category: 'Raw Honey',
        title: 'How to Identify Unheated Multiflora Forest Honey',
        excerpt:
          'Raw, unfiltered honey retains natural pollen, diastase enzymes, and gentle floral aromatics lost during industrial pasteurization.',
        visible: true,
      },
      {
        id: 'blog-3',
        category: 'Himalayan Tea',
        title: 'First Flush vs. Whole-Leaf Green Tea: Brewing Temperatures',
        excerpt:
          'Steeping delicate single-estate Himalayan leaves at 80–85°C unlocks sweet vegetal notes without bitterness.',
        visible: true,
      },
    ];
    if (guideDoc?.value) {
      try {
        guides = JSON.parse(guideDoc.value);
      } catch {
        // fallback
      }
    }

    return { testimonials, guides };
  }

  async saveStorefrontContent(
    body: { testimonials?: unknown[]; guides?: unknown[] },
    adminId?: string,
  ) {
    if (Array.isArray(body.testimonials)) {
      await this.settingModel.findOneAndUpdate(
        { key: 'homepage_testimonials' },
        {
          key: 'homepage_testimonials',
          value: JSON.stringify(body.testimonials),
        },
        { upsert: true, returnDocument: 'after' },
      );
    }
    if (Array.isArray(body.guides)) {
      await this.settingModel.findOneAndUpdate(
        { key: 'homepage_guides' },
        { key: 'homepage_guides', value: JSON.stringify(body.guides) },
        { upsert: true, returnDocument: 'after' },
      );
    }
    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action: 'UPDATE_STOREFRONT_CONTENT',
      entityType: 'StoreSetting',
      entityId: 'homepage_content',
      details: `Updated testimonials (${body.testimonials?.length ?? 'unchanged'}) and guides (${body.guides?.length ?? 'unchanged'})`,
    });
    return this.getStorefrontContent();
  }

  private defaultStoreSettings() {
    return {
      storeName: 'Aranya Organics',
      tagline: 'Pure · Traceable · Organic',
      logoUrl: '',
      supportEmail: 'care@aranyaorganics.in',
      supportPhone: '+91 98200 11223',
      whatsappNumber: '+91 98200 11223',
      address: 'Kala Ghoda, Fort, Mumbai, Maharashtra 400001',
      announcementBarEnabled: true,
      announcementBarText:
        'Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off',
      freeShippingThreshold: 799,
      standardShippingFee: 60,
      codEnabled: true,
      codFee: 0,
      onlinePaymentEnabled: true,
      paymentProvider: 'razorpay',
      paymentMode: 'test',
      paymentKeyId: '',
      paymentKeySecret: '',
      paymentWebhookSecret: '',
      upiVpa: '',
      autoCapturePayments: true,
      allowGuestCheckout: true,
      estimatedDeliveryDays: 4,
      orderNumberPrefix: 'ARN',
      minOrderAmount: 199,
      autoConfirmPaidOrders: true,
      lowStockThreshold: 10,
      expiryAlertDays: 45,
      allowNegativeStock: false,
      metaTitle: 'Aranya Organics — Certified Organic Ghee, Teas & Raw Honey',
      metaDescription:
        'Farm-direct, lab-tested certified organic Normal A2 Bilona ghee, Turmeric ghee, single-estate Himalayan teas, and raw forest honey.',
      instagramUrl: 'https://instagram.com/aranyaorganics',
      facebookUrl: 'https://facebook.com/aranyaorganics',
      youtubeUrl: '',
      themePrimary: '#285943',
      themeSecondary: '#6B9B65',
      themeBackground: '#F8F7F1',
      themeSurface: '#FFFFFF',
      themeAccent: '#E9DDC5',
      themeText: '#26352B',
    };
  }

  private maskSettingsSecrets(raw: Record<string, unknown>) {
    const hasKeySecret = Boolean(raw.paymentKeySecret);
    const hasWebhookSecret = Boolean(raw.paymentWebhookSecret);
    return {
      ...raw,
      paymentKeySecret: hasKeySecret ? '••••••••' : '',
      paymentWebhookSecret: hasWebhookSecret ? '••••••••' : '',
      hasPaymentKeySecret: hasKeySecret,
      hasPaymentWebhookSecret: hasWebhookSecret,
    };
  }

  async getStoreSettings() {
    const doc = await this.settingModel
      .findOne({ key: 'store_settings' })
      .lean();
    const defaults = this.defaultStoreSettings();
    if (doc?.value) {
      try {
        return {
          settings: this.maskSettingsSecrets({
            ...defaults,
            ...JSON.parse(doc.value),
          }),
        };
      } catch {
        // fallback
      }
    }
    return { settings: this.maskSettingsSecrets(defaults) };
  }

  async saveStoreSettings(
    settings: Record<string, unknown>,
    adminId?: string,
  ) {
    const existingDoc = await this.settingModel
      .findOne({ key: 'store_settings' })
      .lean();
    let existing: Record<string, unknown> = {};
    if (existingDoc?.value) {
      try {
        existing = JSON.parse(existingDoc.value) as Record<string, unknown>;
      } catch {
        existing = {};
      }
    }

    const sanitized = { ...settings };
    delete sanitized.hasPaymentKeySecret;
    delete sanitized.hasPaymentWebhookSecret;

    if (sanitized.paymentKeySecret === '••••••••') {
      sanitized.paymentKeySecret = existing.paymentKeySecret || '';
    }
    if (sanitized.paymentWebhookSecret === '••••••••') {
      sanitized.paymentWebhookSecret = existing.paymentWebhookSecret || '';
    }

    const merged = { ...this.defaultStoreSettings(), ...existing, ...sanitized };
    await this.settingModel.findOneAndUpdate(
      { key: 'store_settings' },
      { key: 'store_settings', value: JSON.stringify(merged) },
      { upsert: true, returnDocument: 'after' },
    );
    await this.logModel.create({
      userId: adminId ? new Types.ObjectId(adminId) : undefined,
      action: 'UPDATE_STORE_SETTINGS',
      entityType: 'StoreSetting',
      entityId: 'store_settings',
      details: `Updated settings for ${merged.storeName} (Provider=${merged.paymentProvider}/${merged.paymentMode}, FreeShip >= ₹${merged.freeShippingThreshold}, COD=${merged.codEnabled})`,
    });
    return { settings: this.maskSettingsSecrets(merged) };
  }
}
