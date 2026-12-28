import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { formatCurrency } from "@/lib/format";

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { prompt, mode } = await req.json();

  // Gather live business context from DB
  const [orders, variants, customers] = await Promise.all([
    prisma.order.findMany({ where: { status: { not: "CANCELLED" } } }),
    prisma.productVariant.findMany({ include: { product: { select: { name: true } } } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
  ]);

  const revenue = orders.reduce((s, o) => s + o.totalAmount, 0);
  const lowStock = variants.filter((v) => v.stock <= v.minStockLevel);
  const outOfStock = variants.filter((v) => v.stock <= 0);

  // If OPENAI_API_KEY is configured, use live LLM with grounded business context
  if (process.env.OPENAI_API_KEY) {
    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: `You are Aranya AI, an expert organic eCommerce business analyst. Live store stats: Total Revenue=${formatCurrency(revenue)}, Orders=${orders.length}, Customers=${customers}, Low/Out-of-stock SKUs=${lowStock.map((v) => `${v.product.name} (${v.name}: ${v.stock})`).join(", ")}. Be concise, actionable, and accurate.`,
            },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const reply = data.choices?.[0]?.message?.content;
        if (reply) return NextResponse.json({ reply, source: "openai" });
      }
    } catch {
      // Fall through to deterministic local intelligence
    }
  }

  // Grounded local AI business intelligence engine
  const q = String(prompt || "").toLowerCase();
  let reply = "";

  if (mode === "PRODUCT_COPY" || q.includes("description") || q.includes("seo")) {
    reply = `Here is a conversion-optimized organic product template:\n\n**Short Hook:** Single-origin, lab-tested certified organic harvest — cold-processed to lock in natural phytonutrients.\n\n**SEO Title:** Buy Certified Organic ${prompt.replace(/write|description|for/gi, "").trim() || "Product"} Online | Aranya Organics\n**Suggested Tags:** certified-organic, chemical-free, farm-direct, clean-eating, sustainable`;
  } else if (q.includes("stock") || q.includes("reorder") || q.includes("inventory")) {
    const list = lowStock
      .slice(0, 8)
      .map((v) => `• **${v.product.name} (${v.name})** — SKU \`${v.sku}\`: **${v.stock} left** (Min: ${v.minStockLevel}) → Suggested PO qty: **${Math.max(25, v.minStockLevel * 3)} units**`)
      .join("\n");
    reply = `### Inventory & Reorder Brief\nCurrently **${outOfStock.length} SKUs are out of stock** and **${lowStock.length - outOfStock.length} SKUs are below minimum threshold**.\n\n${list || "All SKUs are comfortably stocked!"}`;
  } else {
    const aov = orders.length ? revenue / orders.length : 0;
    reply = `### Live Business Snapshot\n• **Active Revenue:** ${formatCurrency(revenue)} across **${orders.length} orders**\n• **Average Order Value:** ${formatCurrency(aov)}\n• **Registered Customers:** ${customers}\n• **Stock Alerts:** ${outOfStock.length} out-of-stock, ${lowStock.length - outOfStock.length} low-stock SKUs\n\n**Recommended Actions:**\n1. Raise Purchase Orders for ${lowStock[0] ? `${lowStock[0].product.name} (${lowStock[0].name})` : "low-stock items"} immediately.\n2. Promote bundle subscriptions on A2 Gir Cow Ghee + Raw Honey to lift AOV above ₹1,800.`;
  }

  return NextResponse.json({ reply, source: "aranya-local-engine" });
}
