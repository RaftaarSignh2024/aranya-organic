import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { recordStockMovement, type MovementType } from "@/lib/inventory";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [variants, movements, batches] = await Promise.all([
    prisma.productVariant.findMany({
      where: { isActive: true },
      include: {
        product: { select: { id: true, name: true, slug: true, category: { select: { name: true } } } },
      },
      orderBy: { stock: "asc" },
    }),
    prisma.inventoryMovement.findMany({
      take: 60,
      orderBy: { createdAt: "desc" },
      include: {
        variant: { include: { product: { select: { name: true } } } },
        performedBy: { select: { name: true } },
      },
    }),
    prisma.inventoryBatch.findMany({
      where: { remainingQty: { gt: 0 } },
      include: {
        variant: { include: { product: { select: { name: true } } } },
        supplier: { select: { name: true } },
      },
      orderBy: { expiresAt: "asc" },
    }),
  ]);

  const totalValuation = variants.reduce(
    (sum, v) => sum + Math.max(0, v.stock) * (v.costPrice || v.sellingPrice * 0.6),
    0
  );

  return NextResponse.json({
    variants,
    movements,
    batches,
    summary: {
      totalSkus: variants.length,
      totalUnits: variants.reduce((s, v) => s + Math.max(0, v.stock), 0),
      lowStockCount: variants.filter((v) => v.stock > 0 && v.stock <= v.minStockLevel).length,
      outOfStockCount: variants.filter((v) => v.stock <= 0).length,
      totalValuation: Number(totalValuation.toFixed(2)),
    },
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const {
      variantId,
      type,
      quantity,
      unitCost,
      batchNumber,
      expiresAt,
      reason,
      authorizeNegative,
    } = body;

    const absQty = Math.abs(Number(quantity));
    if (!variantId || !absQty) {
      return NextResponse.json({ error: "Variant and non-zero quantity required" }, { status: 400 });
    }

    let delta = absQty;
    if (["OUTWARD", "DAMAGED", "EXPIRED"].includes(type)) {
      delta = -absQty;
    } else if (type === "ADJUSTMENT") {
      delta = Number(quantity); // signed
    }

    const res = await recordStockMovement({
      variantId,
      type: type as MovementType,
      quantityDelta: delta,
      unitCost: unitCost ? Number(unitCost) : undefined,
      batchNumber: batchNumber || undefined,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      referenceType: "MANUAL",
      reason: reason || `Admin ${type}`,
      performedById: admin.userId,
      authorizeNegative: Boolean(authorizeNegative),
    });

    await logAdminAction(
      admin.userId,
      `INVENTORY_${type}`,
      "ProductVariant",
      variantId,
      `Delta ${delta}, new stock: ${res.newStock}`
    );

    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Inventory update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
