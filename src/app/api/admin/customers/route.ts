import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const customers = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    include: {
      orders: {
        where: { status: { not: "CANCELLED" } },
        select: { totalAmount: true, createdAt: true },
      },
      _count: { select: { orders: true, reviews: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = customers.map((c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    segment: c.segment,
    notes: c.notes,
    isActive: c.isActive,
    createdAt: c.createdAt,
    orderCount: c._count.orders,
    reviewCount: c._count.reviews,
    lifetimeValue: Number(c.orders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2)),
    lastOrderAt: c.orders[0]?.createdAt || null,
  }));

  return NextResponse.json({ customers: formatted });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { userId, segment, notes, isActive } = await req.json();
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(segment ? { segment } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });
  return NextResponse.json({ customer: updated });
}
