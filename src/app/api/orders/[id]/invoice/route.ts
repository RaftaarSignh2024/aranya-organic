import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isAdminRole } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/format";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!order) {
    return new NextResponse("Order not found", { status: 404 });
  }

  if (
    order.userId &&
    (!session || (session.userId !== order.userId && !isAdminRole(session.role)))
  ) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const rows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${item.productName}</strong><br/><small>${item.variantName} · SKU: ${item.sku}</small></td>
        <td style="text-align:center">${item.quantity}</td>
        <td style="text-align:right">${formatCurrency(item.unitPrice)}</td>
        <td style="text-align:right">${item.gstRate}% (${formatCurrency(item.gstAmount)})</td>
        <td style="text-align:right"><strong>${formatCurrency(item.totalPrice)}</strong></td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Tax Invoice ${order.orderNumber}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #26352B; max-width: 820px; margin: 32px auto; padding: 24px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #285943; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { color: #285943; margin: 0; font-size: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border-bottom: 1px solid #E9DDC5; padding: 10px 8px; font-size: 13px; text-align: left; }
    th { background: #F8F7F1; color: #285943; font-weight: 600; }
    .totals { margin-top: 20px; margin-left: auto; width: 320px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { border-top: 2px solid #285943; font-weight: 700; font-size: 16px; padding-top: 8px; color: #285943; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px;">
    <button onclick="window.print()" style="background:#285943;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;">Print / Save PDF</button>
  </div>
  <div class="header">
    <div>
      <h1>Aranya Organics</h1>
      <p style="margin:4px 0;font-size:12px;">Certified Organic Foods & Botanicals<br/>GSTIN: 27AABCA1234D1Z9 · Maharashtra, India</p>
    </div>
    <div style="text-align:right;font-size:13px;">
      <strong>TAX INVOICE</strong><br/>
      Invoice #: INV-${order.orderNumber}<br/>
      Order #: ${order.orderNumber}<br/>
      Date: ${formatDate(order.createdAt)}
    </div>
  </div>
  <div style="display:flex;justify-content:space-between;font-size:13px;">
    <div>
      <strong>Billed & Shipped To:</strong><br/>
      ${order.shippingName}<br/>
      ${order.shippingLine1}${order.shippingLine2 ? ", " + order.shippingLine2 : ""}<br/>
      ${order.shippingCity}, ${order.shippingState} - ${order.shippingPincode}<br/>
      Phone: ${order.shippingPhone}
    </div>
    <div style="text-align:right;">
      <strong>Payment Method:</strong> ${order.paymentMethod}<br/>
      <strong>Payment Status:</strong> ${order.paymentStatus}<br/>
      <strong>Order Status:</strong> ${order.status}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Item & SKU</th>
        <th style="text-align:center">Qty</th>
        <th style="text-align:right">Unit Price</th>
        <th style="text-align:right">GST (Incl.)</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal (Incl. GST):</span><span>${formatCurrency(order.subtotal)}</span></div>
    <div><span>Discount ${order.couponCode ? `(${order.couponCode})` : ""}:</span><span>-${formatCurrency(order.discountAmount)}</span></div>
    <div><span>Shipping:</span><span>${formatCurrency(order.shippingCharge)}</span></div>
    <div><span>CGST:</span><span>${formatCurrency(order.cgstAmount)}</span></div>
    <div><span>SGST:</span><span>${formatCurrency(order.sgstAmount)}</span></div>
    <div><span>IGST:</span><span>${formatCurrency(order.igstAmount)}</span></div>
    <div class="grand"><span>Grand Total:</span><span>${formatCurrency(order.totalAmount)}</span></div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
