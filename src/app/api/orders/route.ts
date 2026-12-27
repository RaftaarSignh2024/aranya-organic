import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { calculateGstBreakdown } from "@/lib/format";
import { recordStockMovement } from "@/lib/inventory";

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
  shippingName: z.string().min(2),
  shippingPhone: z.string().min(8),
  guestEmail: z.string().email().optional().or(z.literal("")),
  shippingLine1: z.string().min(3),
  shippingLine2: z.string().optional(),
  shippingCity: z.string().min(2),
  shippingState: z.string().min(2),
  shippingPincode: z.string().regex(/^\d{6}$/, "Valid 6-digit PIN code required"),
  paymentMethod: z.enum(["COD", "ONLINE", "UPI", "CARD"]),
  couponCode: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout details" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const order = await prisma.$transaction(async (tx) => {
      let subtotal = 0;
      let totalGst = 0;

      const orderItemsData: {
        productId: string;
        variantId: string;
        productName: string;
        variantName: string;
        sku: string;
        quantity: number;
        mrp: number;
        unitPrice: number;
        gstRate: number;
        gstAmount: number;
        totalPrice: number;
      }[] = [];

      for (const item of data.items) {
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          include: { product: true },
        });
        if (!variant || !variant.isActive || variant.product.status !== "PUBLISHED") {
          throw new Error("One or more selected products are unavailable.");
        }

        const lineTotal = variant.sellingPrice * item.quantity;
        const gstBreakdown = calculateGstBreakdown(
          lineTotal,
          variant.product.gstRate,
          data.shippingState
        );

        subtotal += lineTotal;
        totalGst += gstBreakdown.gstAmount;

        orderItemsData.push({
          productId: variant.productId,
          variantId: variant.id,
          productName: variant.product.name,
          variantName: variant.name,
          sku: variant.sku,
          quantity: item.quantity,
          mrp: variant.mrp,
          unitPrice: variant.sellingPrice,
          gstRate: variant.product.gstRate,
          gstAmount: gstBreakdown.gstAmount,
          totalPrice: lineTotal,
        });
      }

      // Apply coupon if present
      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (data.couponCode) {
        const coupon = await tx.coupon.findUnique({
          where: { code: data.couponCode.trim().toUpperCase() },
        });
        if (coupon && coupon.isActive && subtotal >= coupon.minOrderAmount) {
          discountAmount =
            coupon.discountType === "PERCENTAGE"
              ? (subtotal * coupon.discountValue) / 100
              : coupon.discountValue;
          if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
            discountAmount = coupon.maxDiscount;
          }
          discountAmount = Number(Math.min(discountAmount, subtotal).toFixed(2));
          appliedCoupon = coupon.code;
          await tx.coupon.update({
            where: { id: coupon.id },
            data: { usedCount: { increment: 1 } },
          });
        }
      }

      const pinRecord = await tx.serviceablePincode.findUnique({
        where: { pincode: data.shippingPincode },
      });
      const freeThreshold = 799;
      const shippingCharge =
        subtotal - discountAmount >= freeThreshold
          ? 0
          : pinRecord
          ? pinRecord.shippingCharge
          : 69;

      const totalAmount = Number(
        (subtotal - discountAmount + shippingCharge).toFixed(2)
      );
      const gstSplit = calculateGstBreakdown(totalAmount, 5, data.shippingState);
      const isIntra =
        data.shippingState.trim().toLowerCase() === "maharashtra";

      const orderNumber = `ARN-${new Date().getFullYear()}-${Math.floor(
        100000 + Math.random() * 900000
      )}`;

      const created = await tx.order.create({
        data: {
          orderNumber,
          userId: session?.userId ?? null,
          guestEmail: data.guestEmail || session?.email || null,
          guestPhone: data.shippingPhone,
          shippingName: data.shippingName,
          shippingPhone: data.shippingPhone,
          shippingLine1: data.shippingLine1,
          shippingLine2: data.shippingLine2 || null,
          shippingCity: data.shippingCity,
          shippingState: data.shippingState,
          shippingPincode: data.shippingPincode,
          status: "NEW_ORDER",
          paymentMethod: data.paymentMethod,
          paymentStatus: data.paymentMethod === "COD" ? "PENDING" : "PAID",
          paymentGatewayRef:
            data.paymentMethod === "COD"
              ? null
              : `PAY-${Date.now().toString(36).toUpperCase()}`,
          subtotal,
          discountAmount,
          couponCode: appliedCoupon,
          gstAmount: Number(totalGst.toFixed(2)) || gstSplit.gstAmount,
          cgstAmount: isIntra ? Number((totalGst / 2).toFixed(2)) : 0,
          sgstAmount: isIntra ? Number((totalGst / 2).toFixed(2)) : 0,
          igstAmount: isIntra ? 0 : Number(totalGst.toFixed(2)),
          shippingCharge,
          totalAmount,
          estimatedDelivery: new Date(
            Date.now() + (pinRecord?.deliveryDays || 4) * 86400000
          ),
          items: { create: orderItemsData },
          timeline: {
            create: [
              {
                status: "NEW_ORDER",
                note: `Order placed via ${data.paymentMethod}`,
                notifiedCustomer: true,
              },
            ],
          },
        },
        include: { items: true, timeline: true },
      });

      // Deduct inventory atomically with audit trail
      for (const item of data.items) {
        await recordStockMovement(
          {
            variantId: item.variantId,
            type: "OUTWARD",
            quantityDelta: -item.quantity,
            referenceType: "ORDER",
            referenceId: created.id,
            reason: `Customer Order ${orderNumber}`,
            performedById: session?.userId,
          },
          tx
        );
      }

      return created;
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to place order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
