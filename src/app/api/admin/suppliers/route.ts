import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { recordStockMovement } from "@/lib/inventory";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [suppliers, purchaseOrders, variants] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.purchaseOrder.findMany({
      include: {
        supplier: true,
        items: { include: { variant: { include: { product: { select: { name: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productVariant.findMany({
      where: { isActive: true },
      include: { product: { select: { name: true } } },
    }),
  ]);

  return NextResponse.json({ suppliers, purchaseOrders, variants });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.entity === "SUPPLIER") {
    const supplier = await prisma.supplier.create({
      data: {
        name: body.name,
        contactName: body.contactName,
        email: body.email,
        phone: body.phone,
        gstin: body.gstin,
        city: body.city,
        state: body.state,
        paymentTerms: body.paymentTerms || "Net 30",
      },
    });
    await logAdminAction(admin.userId, "CREATE_SUPPLIER", "Supplier", supplier.id, supplier.name);
    return NextResponse.json({ supplier }, { status: 201 });
  }

  // Create Purchase Order
  const items = body.items || [];
  let subtotal = 0;
  let gstAmount = 0;
  for (const i of items) {
    const line = Number(i.quantityOrdered) * Number(i.unitCost);
    subtotal += line;
    gstAmount += (line * Number(i.gstRate || 5)) / 100;
  }

  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId: body.supplierId,
      status: "ORDERED",
      subtotal,
      gstAmount,
      totalAmount: subtotal + gstAmount,
      expectedDate: body.expectedDate ? new Date(body.expectedDate) : undefined,
      notes: body.notes,
      createdById: admin.userId,
      items: {
        create: items.map((i: { variantId: string; quantityOrdered: number; unitCost: number; gstRate?: number; batchNumber?: string }) => ({
          variantId: i.variantId,
          quantityOrdered: Number(i.quantityOrdered),
          unitCost: Number(i.unitCost),
          gstRate: Number(i.gstRate || 5),
          batchNumber: i.batchNumber || `BATCH-${Date.now().toString(36).toUpperCase()}`,
        })),
      },
    },
    include: { supplier: true, items: true },
  });

  await logAdminAction(admin.userId, "CREATE_PO", "PurchaseOrder", po.id, po.poNumber);
  return NextResponse.json({ purchaseOrder: po }, { status: 201 });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { purchaseOrderId, action } = await req.json();
  if (!purchaseOrderId) return NextResponse.json({ error: "purchaseOrderId required" }, { status: 400 });

  const po = await prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    include: { items: true },
  });
  if (!po) return NextResponse.json({ error: "PO not found" }, { status: 404 });

  if (action === "RECEIVE_ALL" && po.status !== "RECEIVED") {
    await prisma.$transaction(async (tx) => {
      for (const item of po.items) {
        const toReceive = item.quantityOrdered - item.quantityReceived;
        if (toReceive > 0) {
          await recordStockMovement(
            {
              variantId: item.variantId,
              type: "INWARD",
              quantityDelta: toReceive,
              unitCost: item.unitCost,
              batchNumber: item.batchNumber || `PO-${po.poNumber}`,
              supplierId: po.supplierId,
              referenceType: "PURCHASE_ORDER",
              referenceId: po.id,
              reason: `Goods received from ${po.poNumber}`,
              performedById: admin.userId,
            },
            tx
          );
          await tx.purchaseOrderItem.update({
            where: { id: item.id },
            data: { quantityReceived: item.quantityOrdered },
          });
        }
      }
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: "RECEIVED", receivedDate: new Date() },
      });
    });
    await logAdminAction(admin.userId, "RECEIVE_PO", "PurchaseOrder", po.id, po.poNumber);
  }

  return NextResponse.json({ ok: true });
}
