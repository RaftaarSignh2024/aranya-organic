import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const { code, subtotal } = await req.json();
  if (!code) return NextResponse.json({ error: "Coupon code is required" }, { status: 400 });

  const coupon = await prisma.coupon.findUnique({
    where: { code: String(code).trim().toUpperCase() },
  });

  if (!coupon || !coupon.isActive) {
    return NextResponse.json({ error: "Invalid or inactive coupon code" }, { status: 404 });
  }
  const now = new Date();
  if (coupon.startsAt > now || (coupon.expiresAt && coupon.expiresAt < now)) {
    return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
  }
  if (subtotal < coupon.minOrderAmount) {
    return NextResponse.json(
      { error: `Minimum order of ₹${coupon.minOrderAmount} required for this coupon` },
      { status: 400 }
    );
  }

  let discount =
    coupon.discountType === "PERCENTAGE"
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.maxDiscount && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  discount = Number(Math.min(discount, subtotal).toFixed(2));

  return NextResponse.json({
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountAmount: discount,
    },
  });
}
