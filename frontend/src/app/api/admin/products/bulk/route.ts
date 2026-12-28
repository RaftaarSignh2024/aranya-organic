import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { recordStockMovement } from "@/lib/inventory";

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  if (action === "BULK_PRICE_UPDATE") {
    // updates: [{ sku, mrp, sellingPrice }]
    const updates = body.updates || [];
    let count = 0;
    for (const u of updates) {
      const v = await prisma.productVariant.findUnique({ where: { sku: u.sku } });
      if (v) {
        await prisma.productVariant.update({
          where: { id: v.id },
          data: {
            ...(u.mrp !== undefined ? { mrp: Number(u.mrp) } : {}),
            ...(u.sellingPrice !== undefined ? { sellingPrice: Number(u.sellingPrice) } : {}),
          },
        });
        count++;
      }
    }
    await logAdminAction(admin.userId, "BULK_PRICE_UPDATE", "ProductVariant", undefined, `Updated ${count} SKUs`);
    return NextResponse.json({ updated: count });
  }

  if (action === "BULK_STOCK_UPDATE") {
    // updates: [{ sku, stock }]
    const updates = body.updates || [];
    let count = 0;
    for (const u of updates) {
      const v = await prisma.productVariant.findUnique({ where: { sku: u.sku } });
      if (v) {
        const delta = Number(u.stock) - v.stock;
        if (delta !== 0) {
          await recordStockMovement({
            variantId: v.id,
            type: "ADJUSTMENT",
            quantityDelta: delta,
            reason: "Bulk CSV/Admin stock update",
            performedById: admin.userId,
          });
          count++;
        }
      }
    }
    await logAdminAction(admin.userId, "BULK_STOCK_UPDATE", "ProductVariant", undefined, `Updated ${count} SKUs`);
    return NextResponse.json({ updated: count });
  }

  if (action === "BULK_CSV_IMPORT") {
    // rows: [{ name, categorySlug, sku, variantName, mrp, sellingPrice, stock, gstRate }]
    const rows = body.rows || [];
    let created = 0;
    for (const r of rows) {
      if (!r.name || !r.sku) continue;
      const cat =
        (await prisma.category.findUnique({ where: { slug: r.categorySlug || "organic-grocery" } })) ||
        (await prisma.category.findFirst());
      if (!cat) continue;

      const slug = `${String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
      await prisma.product.create({
        data: {
          name: r.name,
          slug,
          shortDescription: r.shortDescription || `Certified organic ${r.name}`,
          description: r.description || `Pure certified organic ${r.name} sourced directly from partner farms.`,
          categoryId: cat.id,
          gstRate: Number(r.gstRate ?? 5),
          images: { create: [{ url: "/images/categories/organic-grocery.svg", isPrimary: true }] },
          variants: {
            create: [
              {
                name: r.variantName || "500g",
                sku: r.sku,
                barcode: r.barcode || `890${Math.floor(100000000 + Math.random() * 900000000)}`,
                mrp: Number(r.mrp || 299),
                sellingPrice: Number(r.sellingPrice || 249),
                stock: Number(r.stock || 25),
                isDefault: true,
              },
            ],
          },
        },
      });
      created++;
    }
    await logAdminAction(admin.userId, "BULK_CSV_IMPORT", "Product", undefined, `Imported ${created} products`);
    return NextResponse.json({ created });
  }

  return NextResponse.json({ error: "Unknown bulk action" }, { status: 400 });
}
