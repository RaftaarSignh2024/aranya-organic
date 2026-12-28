import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { orderId, reason } = await req.json();
  if (!orderId || !reason) {
    return NextResponse.json({ error: "Order ID and reason are required" }, { status: 400 });
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: session.userId },
  });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const ret = await prisma.$transaction(async (tx) => {
    const reqCreated = await tx.returnRequest.create({
      data: {
        orderId: order.id,
        userId: session.userId,
        reason,
        refundAmount: order.totalAmount,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: "RETURN_REQUESTED" },
    });
    await tx.orderTimeline.create({
      data: {
        orderId: order.id,
        status: "RETURN_REQUESTED",
        note: `Customer requested return: ${reason}`,
      },
    });
    return reqCreated;
  });

  return NextResponse.json({ returnRequest: ret }, { status: 201 });
}
