import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const pincode = searchParams.get("pincode")?.trim() || "";

  if (!/^\d{6}$/.test(pincode)) {
    return NextResponse.json({ serviceable: false, error: "Please enter a valid 6-digit PIN code" }, { status: 400 });
  }

  const found = await prisma.serviceablePincode.findUnique({
    where: { pincode },
  });

  if (found && found.isActive) {
    return NextResponse.json({
      serviceable: true,
      pincode: found.pincode,
      city: found.city,
      state: found.state,
      deliveryDays: found.deliveryDays,
      codAvailable: found.codAvailable,
      shippingCharge: found.shippingCharge,
    });
  }

  // Standard Pan-India fallback for other valid 6-digit pincodes
  return NextResponse.json({
    serviceable: true,
    pincode,
    city: "Pan-India Express",
    state: "India",
    deliveryDays: 5,
    codAvailable: true,
    shippingCharge: 69,
  });
}
