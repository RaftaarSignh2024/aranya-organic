import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status") || "";

  const products = await prisma.product.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { slug: { contains: q } },
              { tags: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      category: true,
      brand: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { weightGrams: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();

    // Handle Product Duplication
    if (body.duplicateFromId) {
      const src = await prisma.product.findUnique({
        where: { id: body.duplicateFromId },
        include: { images: true, variants: true },
      });
      if (!src) return NextResponse.json({ error: "Source product not found" }, { status: 404 });

      const suffix = Date.now().toString(36).slice(-4);
      const copy = await prisma.product.create({
        data: {
          name: `${src.name} (Copy)`,
          slug: `${src.slug}-copy-${suffix}`,
          shortDescription: src.shortDescription,
          description: src.description,
          categoryId: src.categoryId,
          brandId: src.brandId,
          status: "DRAFT",
          isFeatured: false,
          isBestseller: false,
          isNewArrival: true,
          origin: src.origin,
          sourcingStory: src.sourcingStory,
          ingredients: src.ingredients,
          nutritionalInfo: src.nutritionalInfo,
          storageInstructions: src.storageInstructions,
          manufacturingInfo: src.manufacturingInfo,
          shelfLife: src.shelfLife,
          certifications: src.certifications,
          tags: src.tags,
          hsnCode: src.hsnCode,
          gstRate: src.gstRate,
          seoTitle: src.seoTitle,
          seoDescription: src.seoDescription,
          images: {
            create: src.images.map((img) => ({
              url: img.url,
              alt: img.alt,
              sortOrder: img.sortOrder,
              isPrimary: img.isPrimary,
            })),
          },
          variants: {
            create: src.variants.map((v, idx) => ({
              name: v.name,
              sku: `${v.sku}-CPY-${suffix}${idx}`,
              barcode: `${v.barcode}${idx}${Math.floor(Math.random() * 90 + 10)}`,
              mrp: v.mrp,
              sellingPrice: v.sellingPrice,
              costPrice: v.costPrice,
              weightGrams: v.weightGrams,
              stock: 0,
              minStockLevel: v.minStockLevel,
              isDefault: v.isDefault,
            })),
          },
        },
        include: { category: true, brand: true, images: true, variants: true },
      });

      await logAdminAction(admin.userId, "DUPLICATE_PRODUCT", "Product", copy.id, `Duplicated from ${src.name}`);
      return NextResponse.json({ product: copy }, { status: 201 });
    }

    const slug =
      body.slug ||
      String(body.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
        "-" +
        Date.now().toString(36).slice(-3);

    const product = await prisma.product.create({
      data: {
        name: body.name,
        slug,
        shortDescription: body.shortDescription || "",
        description: body.description || "",
        categoryId: body.categoryId,
        brandId: body.brandId || null,
        status: body.status || "PUBLISHED",
        isFeatured: Boolean(body.isFeatured),
        isBestseller: Boolean(body.isBestseller),
        isNewArrival: Boolean(body.isNewArrival),
        origin: body.origin || "India",
        sourcingStory: body.sourcingStory || "",
        ingredients: body.ingredients || "",
        storageInstructions: body.storageInstructions || "",
        shelfLife: body.shelfLife || "12 Months",
        certifications: body.certifications || "India Organic, FSSAI",
        tags: body.tags || "",
        hsnCode: body.hsnCode || "0901",
        gstRate: Number(body.gstRate ?? 5),
        seoTitle: body.seoTitle || body.name,
        seoDescription: body.seoDescription || body.shortDescription || "",
        images: {
          create: (body.images?.length ? body.images : [{ url: "/images/categories/organic-grocery.svg", isPrimary: true }]).map(
            (img: { url: string; alt?: string; isPrimary?: boolean }, i: number) => ({
              url: img.url,
              alt: img.alt || body.name,
              sortOrder: i,
              isPrimary: i === 0 || Boolean(img.isPrimary),
            })
          ),
        },
        variants: {
          create: (body.variants || []).map(
            (v: {
              name: string;
              sku?: string;
              barcode?: string;
              mrp: number;
              sellingPrice: number;
              costPrice?: number;
              weightGrams?: number;
              stock?: number;
              minStockLevel?: number;
              isDefault?: boolean;
            }, i: number) => ({
              name: v.name || "500g",
              sku: v.sku || `ARN-${Date.now().toString(36).toUpperCase()}-${i}`,
              barcode: v.barcode || `890${Math.floor(100000000 + Math.random() * 900000000)}`,
              mrp: Number(v.mrp),
              sellingPrice: Number(v.sellingPrice),
              costPrice: Number(v.costPrice ?? 0),
              weightGrams: Number(v.weightGrams ?? 500),
              stock: Number(v.stock ?? 0),
              minStockLevel: Number(v.minStockLevel ?? 10),
              isDefault: i === 0 || Boolean(v.isDefault),
            })
          ),
        },
      },
      include: { category: true, brand: true, images: true, variants: true },
    });

    await logAdminAction(admin.userId, "CREATE_PRODUCT", "Product", product.id, product.name);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create product";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
