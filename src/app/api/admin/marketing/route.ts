import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [coupons, blogs, pincodes, subscribers, settings] = await Promise.all([
    prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.blogPost.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.serviceablePincode.findMany({ orderBy: { pincode: "asc" } }),
    prisma.newsletterSubscriber.count(),
    prisma.storeSetting.findMany(),
  ]);

  return NextResponse.json({ coupons, blogs, pincodes, subscribers, settings });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.entity === "COUPON") {
    const coupon = await prisma.coupon.create({
      data: {
        code: String(body.code).trim().toUpperCase(),
        description: body.description || "",
        discountType: body.discountType || "PERCENTAGE",
        discountValue: Number(body.discountValue),
        minOrderAmount: Number(body.minOrderAmount || 0),
        maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
        isActive: true,
      },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  }

  if (body.entity === "BLOG") {
    const slug = String(body.title).toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36).slice(-3);
    const blog = await prisma.blogPost.create({
      data: {
        title: body.title,
        slug,
        excerpt: body.excerpt,
        content: body.content,
        category: body.category || "Organic Living",
        coverImage: "/images/categories/tea-herbal-tea.svg",
      },
    });
    return NextResponse.json({ blog }, { status: 201 });
  }

  if (body.entity === "PINCODE") {
    const pin = await prisma.serviceablePincode.upsert({
      where: { pincode: body.pincode },
      update: {
        city: body.city,
        state: body.state,
        deliveryDays: Number(body.deliveryDays || 3),
        shippingCharge: Number(body.shippingCharge || 0),
        codAvailable: Boolean(body.codAvailable ?? true),
      },
      create: {
        pincode: body.pincode,
        city: body.city,
        state: body.state,
        deliveryDays: Number(body.deliveryDays || 3),
        shippingCharge: Number(body.shippingCharge || 0),
        codAvailable: Boolean(body.codAvailable ?? true),
      },
    });
    return NextResponse.json({ pincode: pin }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown entity" }, { status: 400 });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  if (entity === "COUPON") await prisma.coupon.delete({ where: { id } });
  if (entity === "BLOG") await prisma.blogPost.delete({ where: { id } });
  if (entity === "PINCODE") await prisma.serviceablePincode.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
