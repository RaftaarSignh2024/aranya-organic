import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_RETURN_POLICY } from "@/lib/policy";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { policy } = await req.json();
  await prisma.storeSetting.upsert({
    where: { key: "return_policy" },
    update: { value: JSON.stringify(policy) },
    create: { key: "return_policy", value: JSON.stringify(policy) },
  });
  return NextResponse.json({ policy });
}
