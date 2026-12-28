import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: true, brand: true, images: true, variants: true },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.shortDescription !== undefined ? { shortDescription: body.shortDescription } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
      ...(body.brandId !== undefined ? { brandId: body.brandId || null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.isFeatured !== undefined ? { isFeatured: Boolean(body.isFeatured) } : {}),
      ...(body.isBestseller !== undefined ? { isBestseller: Boolean(body.isBestseller) } : {}),
      ...(body.isNewArrival !== undefined ? { isNewArrival: Boolean(body.isNewArrival) } : {}),
      ...(body.gstRate !== undefined ? { gstRate: Number(body.gstRate) } : {}),
      ...(body.hsnCode !== undefined ? { hsnCode: body.hsnCode } : {}),
      ...(body.seoTitle !== undefined ? { seoTitle: body.seoTitle } : {}),
      ...(body.seoDescription !== undefined ? { seoDescription: body.seoDescription } : {}),
      ...(body.tags !== undefined ? { tags: body.tags } : {}),
    },
    include: { category: true, brand: true, images: true, variants: true },
  });

  if (Array.isArray(body.variants)) {
    for (const v of body.variants) {
      if (v.id) {
        await prisma.productVariant.update({
          where: { id: v.id },
          data: {
            name: v.name,
            mrp: Number(v.mrp),
            sellingPrice: Number(v.sellingPrice),
            costPrice: Number(v.costPrice ?? 0),
            minStockLevel: Number(v.minStockLevel ?? 10),
          },
        });
      }
    }
  }

  await logAdminAction(admin.userId, "UPDATE_PRODUCT", "Product", id, updated.name);
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  await prisma.product.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });
  await logAdminAction(admin.userId, "ARCHIVE_PRODUCT", "Product", id);
  return NextResponse.json({ ok: true });
}
