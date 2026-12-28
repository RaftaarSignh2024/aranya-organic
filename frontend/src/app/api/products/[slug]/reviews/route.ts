import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to submit a review" }, { status: 401 });
  }

  const { slug } = await params;
  const { rating, title, comment } = await req.json();
  if (!rating || rating < 1 || rating > 5 || !comment) {
    return NextResponse.json({ error: "Rating (1-5) and comment are required" }, { status: 400 });
  }

  const product = await prisma.product.findUnique({ where: { slug } });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const hasPurchased = await prisma.orderItem.findFirst({
    where: {
      productId: product.id,
      order: { userId: session.userId, status: { not: "CANCELLED" } },
    },
  });

  const review = await prisma.review.create({
    data: {
      productId: product.id,
      userId: session.userId,
      rating: Number(rating),
      title: title || null,
      comment,
      isVerifiedPurchase: Boolean(hasPurchased),
    },
    include: { user: { select: { name: true } } },
  });

  const agg = await prisma.review.aggregate({
    where: { productId: product.id, isApproved: true },
    _avg: { rating: true },
    _count: { id: true },
  });

  await prisma.product.update({
    where: { id: product.id },
    data: {
      ratingAvg: Number((agg._avg.rating || 0).toFixed(1)),
      reviewCount: agg._count.id,
    },
  });

  return NextResponse.json({ review }, { status: 201 });
}
