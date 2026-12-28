import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

export type MovementType =
  | "INWARD"
  | "OUTWARD"
  | "ADJUSTMENT"
  | "DAMAGED"
  | "EXPIRED"
  | "RETURN"
  | "ORDER_RESERVE"
  | "ORDER_RELEASE";

interface StockChangeInput {
  variantId: string;
  type: MovementType;
  quantityDelta: number; // positive adds stock, negative deducts stock
  unitCost?: number;
  batchNumber?: string;
  expiresAt?: Date | null;
  supplierId?: string;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  performedById?: string;
  authorizeNegative?: boolean;
}

export async function recordStockMovement(
  input: StockChangeInput,
  tx?: Prisma.TransactionClient
) {
  const db = tx ?? prisma;
  const variant = await db.productVariant.findUnique({
    where: { id: input.variantId },
  });
  if (!variant) {
    throw new Error(`Variant not found: ${input.variantId}`);
  }

  const previousStock = variant.stock;
  const newStock = previousStock + input.quantityDelta;

  if (
    newStock < 0 &&
    !variant.allowNegativeStock &&
    !input.authorizeNegative
  ) {
    throw new Error(
      `Insufficient stock for SKU ${variant.sku}. Available: ${previousStock}, requested change: ${input.quantityDelta}`
    );
  }

  let batchId: string | undefined;
  if (input.quantityDelta > 0 && input.batchNumber) {
    const batch = await db.inventoryBatch.create({
      data: {
        variantId: variant.id,
        batchNumber: input.batchNumber,
        quantity: input.quantityDelta,
        remainingQty: input.quantityDelta,
        costPrice: input.unitCost ?? variant.costPrice,
        expiresAt: input.expiresAt ?? undefined,
        supplierId: input.supplierId ?? undefined,
      },
    });
    batchId = batch.id;
  }

  await db.productVariant.update({
    where: { id: variant.id },
    data: { stock: newStock },
  });

  const movement = await db.inventoryMovement.create({
    data: {
      variantId: variant.id,
      batchId,
      type: input.type,
      quantity: input.quantityDelta,
      previousStock,
      newStock,
      unitCost: input.unitCost ?? variant.costPrice,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      reason: input.reason,
      performedById: input.performedById,
    },
  });

  return { previousStock, newStock, movement };
}
