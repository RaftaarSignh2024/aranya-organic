import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { recordStockMovement } from "@/lib/inventory";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status") || "";
  const paymentStatus = searchParams.get("paymentStatus") || "";
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to + "T23:59:59.999Z") } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q } },
              { shippingName: { contains: q } },
              { shippingPhone: { contains: q } },
              { guestEmail: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: true,
      timeline: { orderBy: { createdAt: "desc" } },
      returnRequests: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const {
      orderId,
      status,
      paymentStatus,
      trackingNumber,
      courierName,
      internalNotes,
      refundAmount,
      notifyCustomer,
    } = body;

    if (!orderId) return NextResponse.json({ error: "orderId required" }, { status: 400 });

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
          ...(courierName !== undefined ? { courierName } : {}),
          ...(internalNotes !== undefined ? { internalNotes } : {}),
          ...(refundAmount !== undefined ? { refundAmount: Number(refundAmount) } : {}),
        },
        include: { items: true, timeline: { orderBy: { createdAt: "desc" } } },
      });

      if (status && status !== existing.status) {
        await tx.orderTimeline.create({
          data: {
            orderId,
            status,
            note: body.note || `Status updated from ${existing.status} to ${status}`,
            notifiedCustomer: Boolean(notifyCustomer ?? true),
            createdById: admin.userId,
          },
        });

        // Release stock back if cancelled or returned from active status
        if (
          (status === "CANCELLED" || status === "RETURNED") &&
          !["CANCELLED", "RETURNED", "REFUNDED"].includes(existing.status)
        ) {
          for (const item of existing.items) {
            await recordStockMovement(
              {
                variantId: item.variantId,
                type: status === "RETURNED" ? "RETURN" : "ORDER_RELEASE",
                quantityDelta: item.quantity,
                referenceType: "ORDER",
                referenceId: existing.id,
                reason: `Order ${existing.orderNumber} ${status}`,
                performedById: admin.userId,
              },
              tx
            );
          }
        }
      }

      return ord;
    });

    await logAdminAction(
      admin.userId,
      "UPDATE_ORDER",
      "Order",
      orderId,
      `Status: ${status || existing.status}`
    );

    return NextResponse.json({ order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
