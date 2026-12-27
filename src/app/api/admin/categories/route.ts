import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logAdminAction } from "@/lib/auth";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    }),
  ]);
  return NextResponse.json({ categories, brands });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (body.type === "BRAND") {
    const slug = String(body.name).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const brand = await prisma.brand.create({
      data: { name: body.name, slug, description: body.description || "" },
    });
    await logAdminAction(admin.userId, "CREATE_BRAND", "Brand", brand.id, brand.name);
    return NextResponse.json({ brand }, { status: 201 });
  }

  const slug =
    body.slug ||
    String(body.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");

  const category = await prisma.category.create({
    data: {
      name: body.name,
      slug,
      description: body.description || "",
      imageUrl: body.imageUrl || "/images/categories/organic-grocery.svg",
      sortOrder: Number(body.sortOrder ?? 99),
    },
  });
  await logAdminAction(admin.userId, "CREATE_CATEGORY", "Category", category.id, category.name);
  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await prisma.category.update({ where: { id }, data: { isActive: false } });
  return NextResponse.json({ ok: true });
}
