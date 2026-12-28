import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_RETURN_POLICY } from "@/lib/policy";

export async function GET() {
  const setting = await prisma.storeSetting.findUnique({
    where: { key: "return_policy" },
  });
  if (setting?.value) {
    try {
      return NextResponse.json({ policy: JSON.parse(setting.value) });
    } catch {
      // ignore
    }
  }
  return NextResponse.json({ policy: DEFAULT_RETURN_POLICY });
}
