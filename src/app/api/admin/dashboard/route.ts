import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const period = searchParams.get("period") || "30d";

  let startDate = new Date(Date.now() - 30 * 86400000);
  if (period === "7d") startDate = new Date(Date.now() - 7 * 86400000);
  if (period === "90d") startDate = new Date(Date.now() - 90 * 86400000);
  if (period === "365d") startDate = new Date(Date.now() - 365 * 86400000);
  if (fromParam) startDate = new Date(fromParam);
  const endDate = toParam ? new Date(toParam + "T23:59:59.999Z") : new Date();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    ordersInRange,
    todayOrders,
    totalCustomers,
    totalProducts,
    variants,
    recentOrders,
    recentCustomers,
    pendingReturns,
    openPOs,
  ] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: startDate, lte: endDate } },
      include: {
        items: {
          include: {
            product: { include: { category: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: todayStart }, status: { not: "CANCELLED" } },
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count({ where: { status: { not: "ARCHIVED" } } }),
    prisma.productVariant.findMany({
      where: { isActive: true },
      include: { product: { select: { name: true, slug: true } } },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        shippingName: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        totalAmount: true,
        createdAt: true,
      },
    }),
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      take: 6,
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, segment: true, createdAt: true },
    }),
    prisma.returnRequest.count({ where: { status: "REQUESTED" } }),
    prisma.purchaseOrder.count({ where: { status: { in: ["DRAFT", "ORDERED", "PARTIAL"] } } }),
  ]);

  const nonCancelled = ordersInRange.filter((o) => o.status !== "CANCELLED");
  const totalRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
  const todaysSales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalOrders = ordersInRange.length;
  const pendingOrders = ordersInRange.filter((o) =>
    ["NEW_ORDER", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY"].includes(o.status)
  ).length;
  const completedOrders = ordersInRange.filter((o) => o.status === "DELIVERED").length;
  const cancelledOrders = ordersInRange.filter((o) => o.status === "CANCELLED").length;

  const lowStockVariants = variants.filter((v) => v.stock > 0 && v.stock <= v.minStockLevel);
  const outOfStockVariants = variants.filter((v) => v.stock <= 0);

  // Sales trend by date
  const trendMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of nonCancelled) {
    const day = o.createdAt.toISOString().slice(0, 10);
    const curr = trendMap.get(day) || { date: day, revenue: 0, orders: 0 };
    curr.revenue += o.totalAmount;
    curr.orders += 1;
    trendMap.set(day, curr);
  }

  // Top-selling products & categories
  const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
  const catMap = new Map<string, { name: string; revenue: number; qty: number }>();
  const payMap = new Map<string, { method: string; revenue: number; count: number }>();

  for (const o of nonCancelled) {
    const pm = payMap.get(o.paymentMethod) || { method: o.paymentMethod, revenue: 0, count: 0 };
    pm.revenue += o.totalAmount;
    pm.count += 1;
    payMap.set(o.paymentMethod, pm);

    for (const item of o.items) {
      const p = prodMap.get(item.productId) || { name: item.productName, qty: 0, revenue: 0 };
      p.qty += item.quantity;
      p.revenue += item.totalPrice;
      prodMap.set(item.productId, p);

      const catName = item.product?.category?.name || "Other";
      const c = catMap.get(catName) || { name: catName, revenue: 0, qty: 0 };
      c.revenue += item.totalPrice;
      c.qty += item.quantity;
      catMap.set(catName, c);
    }
  }

  return NextResponse.json({
    kpis: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      todaysSales: Number(todaysSales.toFixed(2)),
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers,
      totalProducts,
      lowStockCount: lowStockVariants.length,
      outOfStockCount: outOfStockVariants.length,
    },
    salesTrend: Array.from(trendMap.values()),
    topProducts: Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    topCategories: Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    revenueByPayment: Array.from(payMap.values()),
    recentOrders,
    recentCustomers,
    inventoryAlerts: [...outOfStockVariants, ...lowStockVariants].slice(0, 10),
    pendingTasks: [
      { label: "New orders awaiting confirmation", count: ordersInRange.filter((o) => o.status === "NEW_ORDER").length, href: "/admin/orders?status=NEW_ORDER" },
      { label: "Low / Out-of-stock SKUs", count: lowStockVariants.length + outOfStockVariants.length, href: "/admin/inventory" },
      { label: "Pending return requests", count: pendingReturns, href: "/admin/orders?status=RETURN_REQUESTED" },
      { label: "Open purchase orders", count: openPOs, href: "/admin/suppliers" },
    ],
  });
}
