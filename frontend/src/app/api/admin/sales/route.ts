import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const granularity = searchParams.get("granularity") || "daily"; // daily | weekly | monthly | quarterly

  const orders = await prisma.order.findMany({
    where: {
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to + "T23:59:59.999Z") } : {}),
            },
          }
        : {}),
    },
    include: {
      user: { select: { name: true, email: true } },
      items: { include: { product: { include: { category: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const returnedOrders = orders.filter((o) =>
    ["RETURNED", "REFUNDED"].includes(o.status)
  );

  const grossSales = activeOrders.reduce((s, o) => s + o.subtotal, 0);
  const totalDiscounts = activeOrders.reduce((s, o) => s + o.discountAmount, 0);
  const gstCollected = activeOrders.reduce((s, o) => s + o.gstAmount, 0);
  const shippingRevenue = activeOrders.reduce((s, o) => s + o.shippingCharge, 0);
  const refundAmount = orders.reduce((s, o) => s + o.refundAmount, 0);
  const netSales = activeOrders.reduce((s, o) => s + o.totalAmount, 0) - refundAmount;
  const aov = activeOrders.length ? netSales / activeOrders.length : 0;

  const bucketKey = (d: Date) => {
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    if (granularity === "monthly") return `${y}-${String(m).padStart(2, "0")}`;
    if (granularity === "quarterly") return `${y}-Q${Math.ceil(m / 3)}`;
    if (granularity === "weekly") {
      const start = new Date(d);
      start.setDate(d.getDate() - d.getDay());
      return start.toISOString().slice(0, 10);
    }
    return d.toISOString().slice(0, 10);
  };

  const timelineMap = new Map<string, { period: string; gross: number; net: number; orders: number; gst: number }>();
  const byProduct = new Map<string, { name: string; qty: number; revenue: number }>();
  const byCategory = new Map<string, { name: string; qty: number; revenue: number }>();
  const byCustomer = new Map<string, { name: string; orders: number; revenue: number }>();
  const byPayment = new Map<string, { method: string; orders: number; revenue: number }>();

  for (const o of activeOrders) {
    const k = bucketKey(o.createdAt);
    const b = timelineMap.get(k) || { period: k, gross: 0, net: 0, orders: 0, gst: 0 };
    b.gross += o.subtotal;
    b.net += o.totalAmount - o.refundAmount;
    b.orders += 1;
    b.gst += o.gstAmount;
    timelineMap.set(k, b);

    const custName = o.user?.name || o.shippingName;
    const c = byCustomer.get(custName) || { name: custName, orders: 0, revenue: 0 };
    c.orders += 1;
    c.revenue += o.totalAmount;
    byCustomer.set(custName, c);

    const pm = byPayment.get(o.paymentMethod) || { method: o.paymentMethod, orders: 0, revenue: 0 };
    pm.orders += 1;
    pm.revenue += o.totalAmount;
    byPayment.set(o.paymentMethod, pm);

    for (const item of o.items) {
      const p = byProduct.get(item.productName) || { name: item.productName, qty: 0, revenue: 0 };
      p.qty += item.quantity;
      p.revenue += item.totalPrice;
      byProduct.set(item.productName, p);

      const cat = item.product?.category?.name || "Other";
      const ct = byCategory.get(cat) || { name: cat, qty: 0, revenue: 0 };
      ct.qty += item.quantity;
      ct.revenue += item.totalPrice;
      byCategory.set(cat, ct);
    }
  }

  return NextResponse.json({
    summary: {
      totalSales: Number(netSales.toFixed(2)),
      grossSales: Number(grossSales.toFixed(2)),
      netSales: Number(netSales.toFixed(2)),
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      gstCollected: Number(gstCollected.toFixed(2)),
      shippingRevenue: Number(shippingRevenue.toFixed(2)),
      refundAmount: Number(refundAmount.toFixed(2)),
      averageOrderValue: Number(aov.toFixed(2)),
      salesReturnsCount: returnedOrders.length,
      orderCount: activeOrders.length,
    },
    timeline: Array.from(timelineMap.values()).sort((a, b) => a.period.localeCompare(b.period)),
    byProduct: Array.from(byProduct.values()).sort((a, b) => b.revenue - a.revenue),
    byCategory: Array.from(byCategory.values()).sort((a, b) => b.revenue - a.revenue),
    byCustomer: Array.from(byCustomer.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 15),
    byPayment: Array.from(byPayment.values()),
  });
}
