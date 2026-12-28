import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_HOMEPAGE_SECTIONS } from "@/lib/sections";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const setting = await prisma.storeSetting.findUnique({
    where: { key: "homepage_sections" },
  });
  if (setting?.value) {
    try {
      return NextResponse.json({ sections: JSON.parse(setting.value) });
    } catch {
      // ignore
    }
  }
  return NextResponse.json({ sections: DEFAULT_HOMEPAGE_SECTIONS });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sections } = await req.json();
  await prisma.storeSetting.upsert({
    where: { key: "homepage_sections" },
    update: { value: JSON.stringify(sections || []) },
    create: { key: "homepage_sections", value: JSON.stringify(sections || []) },
  });
  return NextResponse.json({ sections });
}
