import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const category = searchParams.get("category") || "";
  const brand = searchParams.get("brand") || "";
  const minPrice = Number(searchParams.get("minPrice") || 0);
  const maxPrice = Number(searchParams.get("maxPrice") || 0);
  const inStockOnly = searchParams.get("inStock") === "true";
  const minRating = Number(searchParams.get("minRating") || 0);
  const onSaleOnly = searchParams.get("onSale") === "true";
  const sort = searchParams.get("sort") || "popular";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 12)));

  const where: Record<string, unknown> = {
    status: "PUBLISHED",
  };

  if (q) {
    where.OR = [
      { name: { contains: q } },
      { shortDescription: { contains: q } },
      { tags: { contains: q } },
      { ingredients: { contains: q } },
    ];
  }
  if (category) {
    where.category = { slug: category };
  }
  if (brand) {
    where.brand = { slug: brand };
  }
  if (minRating > 0) {
    where.ratingAvg = { gte: minRating };
  }

  const allProducts = await prisma.product.findMany({
    where,
    include: {
      category: true,
      brand: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: { sellingPrice: "asc" } },
    },
    orderBy:
      sort === "newest"
        ? { createdAt: "desc" }
        : sort === "rating"
        ? { ratingAvg: "desc" }
        : { isBestseller: "desc" },
  });

  // Apply variant-level filters (price, stock, discount) accurately
  let filtered = allProducts.filter((p) => {
    const def = p.variants.find((v) => v.isDefault) || p.variants[0];
    if (!def) return false;
    if (minPrice > 0 && def.sellingPrice < minPrice) return false;
    if (maxPrice > 0 && def.sellingPrice > maxPrice) return false;
    if (inStockOnly && p.variants.every((v) => v.stock <= 0)) return false;
    if (onSaleOnly && def.mrp <= def.sellingPrice) return false;
    return true;
  });

  if (sort === "price_asc") {
    filtered = filtered.sort((a, b) => {
      const pa = (a.variants.find((v) => v.isDefault) || a.variants[0])?.sellingPrice || 0;
      const pb = (b.variants.find((v) => v.isDefault) || b.variants[0])?.sellingPrice || 0;
      return pa - pb;
    });
  } else if (sort === "price_desc") {
    filtered = filtered.sort((a, b) => {
      const pa = (a.variants.find((v) => v.isDefault) || a.variants[0])?.sellingPrice || 0;
      const pb = (b.variants.find((v) => v.isDefault) || b.variants[0])?.sellingPrice || 0;
      return pb - pa;
    });
  }

  const total = filtered.length;
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  return NextResponse.json({
    products: paginated,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
}
