import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../schemas/catalog.schema';
import { Order, OrderDocument, ReturnRequest, ReturnRequestDocument } from '../schemas/order.schema';
import { PurchaseOrder, PurchaseOrderDocument } from '../schemas/supplier.schema';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class AdminDashboardService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(ReturnRequest.name)
    private returnModel: Model<ReturnRequestDocument>,
    @InjectModel(PurchaseOrder.name)
    private poModel: Model<PurchaseOrderDocument>,
  ) {}

  async getDashboard(period = '30d', from?: string, to?: string) {
    let startDate = new Date(Date.now() - 30 * 86400000);
    if (period === '7d') startDate = new Date(Date.now() - 7 * 86400000);
    if (period === '90d') startDate = new Date(Date.now() - 90 * 86400000);
    if (period === '365d') startDate = new Date(Date.now() - 365 * 86400000);
    if (from) startDate = new Date(from);
    const endDate = to ? new Date(to + 'T23:59:59.999Z') : new Date();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      ordersInRange,
      todayOrders,
      totalCustomers,
      totalProducts,
      products,
      recentOrders,
      recentCustomers,
      pendingReturns,
      openPOs,
    ] = await Promise.all([
      this.orderModel
        .find({ createdAt: { $gte: startDate, $lte: endDate } })
        .sort({ createdAt: 1 })
        .lean(),
      this.orderModel
        .find({ createdAt: { $gte: todayStart }, status: { $ne: 'CANCELLED' } })
        .lean(),
      this.userModel.countDocuments({ role: 'CUSTOMER' }),
      this.productModel.countDocuments({ status: { $ne: 'ARCHIVED' } }),
      this.productModel
        .find({ status: { $ne: 'ARCHIVED' } })
        .populate('categoryId', 'name')
        .lean(),
      this.orderModel.find().sort({ createdAt: -1 }).limit(8).lean(),
      this.userModel
        .find({ role: 'CUSTOMER' })
        .select('name email segment createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      this.returnModel.countDocuments({ status: 'REQUESTED' }),
      this.poModel.countDocuments({
        status: { $in: ['DRAFT', 'ORDERED', 'PARTIAL'] },
      }),
    ]);

    const nonCancelled = ordersInRange.filter((o) => o.status !== 'CANCELLED');
    const totalRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
    const todaysSales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);

    const allVariants = products.flatMap((p) =>
      p.variants
        .filter((v) => v.isActive)
        .map((v) => ({ ...v, productName: p.name })),
    );
    const lowStock = allVariants.filter(
      (v) => v.stock > 0 && v.stock <= v.minStockLevel,
    );
    const outOfStock = allVariants.filter((v) => v.stock <= 0);

    const trendMap = new Map<
      string,
      { date: string; revenue: number; orders: number }
    >();
    const prodMap = new Map<
      string,
      { name: string; qty: number; revenue: number }
    >();
    const payMap = new Map<
      string,
      { method: string; revenue: number; count: number }
    >();

    for (const o of nonCancelled) {
      const day = new Date(
        (o as unknown as { createdAt: Date }).createdAt,
      )
        .toISOString()
        .slice(0, 10);
      const t = trendMap.get(day) || { date: day, revenue: 0, orders: 0 };
      t.revenue += o.totalAmount;
      t.orders += 1;
      trendMap.set(day, t);

      const pm = payMap.get(o.paymentMethod) || {
        method: o.paymentMethod,
        revenue: 0,
        count: 0,
      };
      pm.revenue += o.totalAmount;
      pm.count += 1;
      payMap.set(o.paymentMethod, pm);

      for (const item of o.items) {
        const p = prodMap.get(item.productName) || {
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        p.qty += item.quantity;
        p.revenue += item.totalPrice;
        prodMap.set(item.productName, p);
      }
    }

    return {
      kpis: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        todaysSales: Number(todaysSales.toFixed(2)),
        totalOrders: ordersInRange.length,
        pendingOrders: ordersInRange.filter((o) =>
          [
            'NEW_ORDER',
            'CONFIRMED',
            'PROCESSING',
            'PACKED',
            'SHIPPED',
            'OUT_FOR_DELIVERY',
          ].includes(o.status),
        ).length,
        completedOrders: ordersInRange.filter((o) => o.status === 'DELIVERED')
          .length,
        cancelledOrders: ordersInRange.filter((o) => o.status === 'CANCELLED')
          .length,
        totalCustomers,
        totalProducts,
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
      },
      salesTrend: Array.from(trendMap.values()),
      topProducts: Array.from(prodMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6),
      topCategories: products
        .reduce((acc: { name: string; qty: number; revenue: number }[], p) => {
          const catName =
            (p.categoryId as unknown as { name?: string } | null)?.name ||
            'Organic';
          const existing = acc.find((c) => c.name === catName);
          if (!existing) acc.push({ name: catName, qty: 0, revenue: 0 });
          return acc;
        }, [])
        .slice(0, 6),
      revenueByPayment: Array.from(payMap.values()),
      recentOrders: recentOrders.map((o) => ({ ...o, id: String(o._id) })),
      recentCustomers: recentCustomers.map((c) => ({ ...c, id: String(c._id) })),
      inventoryAlerts: [...outOfStock, ...lowStock].slice(0, 10).map((v) => ({
        ...v,
        id: String(v._id),
        product: { name: v.productName },
      })),
      pendingTasks: [
        {
          label: 'New orders awaiting confirmation',
          count: ordersInRange.filter((o) => o.status === 'NEW_ORDER').length,
          href: '/admin/orders?status=NEW_ORDER',
        },
        {
          label: 'Low / Out-of-stock SKUs',
          count: lowStock.length + outOfStock.length,
          href: '/admin/inventory',
        },
        {
          label: 'Pending return requests',
          count: pendingReturns,
          href: '/admin/orders?status=RETURN_REQUESTED',
        },
        {
          label: 'Open purchase orders',
          count: openPOs,
          href: '/admin/suppliers',
        },
      ],
    };
  }

  async getSalesReport(granularity = 'daily', from?: string, to?: string) {
    const filter: Record<string, unknown> = {};
    if (from || to) {
      filter.createdAt = {
        ...(from ? { $gte: new Date(from) } : {}),
        ...(to ? { $lte: new Date(to + 'T23:59:59.999Z') } : {}),
      };
    }

    const orders = await this.orderModel
      .find(filter)
      .sort({ createdAt: -1 })
      .lean();
    const active = orders.filter((o) => o.status !== 'CANCELLED');

    const grossSales = active.reduce((s, o) => s + o.subtotal, 0);
    const totalDiscounts = active.reduce((s, o) => s + o.discountAmount, 0);
    const gstCollected = active.reduce((s, o) => s + o.gstAmount, 0);
    const shippingRevenue = active.reduce((s, o) => s + o.shippingCharge, 0);
    const refundAmount = orders.reduce((s, o) => s + o.refundAmount, 0);
    const netSales =
      active.reduce((s, o) => s + o.totalAmount, 0) - refundAmount;

    const bucketKey = (d: Date) => {
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      if (granularity === 'monthly') return `${y}-${String(m).padStart(2, '0')}`;
      if (granularity === 'quarterly') return `${y}-Q${Math.ceil(m / 3)}`;
      if (granularity === 'weekly') {
        const start = new Date(d);
        start.setDate(d.getDate() - d.getDay());
        return start.toISOString().slice(0, 10);
      }
      return d.toISOString().slice(0, 10);
    };

    const timeline = new Map<
      string,
      { period: string; gross: number; net: number; orders: number; gst: number }
    >();
    const byProduct = new Map<string, { name: string; qty: number; revenue: number }>();
    const byCustomer = new Map<string, { name: string; orders: number; revenue: number }>();
    const byPayment = new Map<string, { method: string; orders: number; revenue: number }>();

    for (const o of active) {
      const k = bucketKey(
        new Date((o as unknown as { createdAt: Date }).createdAt),
      );
      const b = timeline.get(k) || {
        period: k,
        gross: 0,
        net: 0,
        orders: 0,
        gst: 0,
      };
      b.gross += o.subtotal;
      b.net += o.totalAmount - o.refundAmount;
      b.orders += 1;
      b.gst += o.gstAmount;
      timeline.set(k, b);

      const cust = byCustomer.get(o.shippingName) || { name: o.shippingName, orders: 0, revenue: 0 };
      cust.orders += 1;
      cust.revenue += o.totalAmount;
      byCustomer.set(o.shippingName, cust);

      const pm = byPayment.get(o.paymentMethod) || { method: o.paymentMethod, orders: 0, revenue: 0 };
      pm.orders += 1;
      pm.revenue += o.totalAmount;
      byPayment.set(o.paymentMethod, pm);

      for (const item of o.items) {
        const p = byProduct.get(item.productName) || { name: item.productName, qty: 0, revenue: 0 };
        p.qty += item.quantity;
        p.revenue += item.totalPrice;
        byProduct.set(item.productName, p);
      }
    }

    return {
      summary: {
        totalSales: Number(netSales.toFixed(2)),
        grossSales: Number(grossSales.toFixed(2)),
        netSales: Number(netSales.toFixed(2)),
        totalDiscounts: Number(totalDiscounts.toFixed(2)),
        gstCollected: Number(gstCollected.toFixed(2)),
        shippingRevenue: Number(shippingRevenue.toFixed(2)),
        refundAmount: Number(refundAmount.toFixed(2)),
        averageOrderValue: active.length
          ? Number((netSales / active.length).toFixed(2))
          : 0,
        salesReturnsCount: orders.filter((o) =>
          ['RETURNED', 'REFUNDED'].includes(o.status),
        ).length,
        orderCount: active.length,
      },
      timeline: Array.from(timeline.values()).sort((a, b) =>
        a.period.localeCompare(b.period),
      ),
      byProduct: Array.from(byProduct.values()).sort((a, b) => b.revenue - a.revenue),
      byCategory: [],
      byCustomer: Array.from(byCustomer.values()).sort((a, b) => b.revenue - a.revenue),
      byPayment: Array.from(byPayment.values()),
    };
  }
}
