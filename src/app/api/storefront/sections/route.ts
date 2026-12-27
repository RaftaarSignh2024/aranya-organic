import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_HOMEPAGE_SECTIONS } from "@/lib/sections";

export async function GET() {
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
