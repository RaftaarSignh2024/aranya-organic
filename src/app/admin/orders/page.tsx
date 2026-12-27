"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Printer, Search, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  formatCurrency,
  formatDateTime,
  ORDER_STATUSES,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
} from "@/lib/format";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";

interface AdminOrder {
  id: string;
  orderNumber: string;
  shippingName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  shippingCharge: number;
  totalAmount: number;
  refundAmount: number;
  trackingNumber?: string;
  courierName?: string;
  internalNotes?: string;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  timeline: { id: string; status: string; note?: string; notifiedCustomer: boolean; createdAt: string }[];
}

export default function AdminOrdersPage() {
  const { showToast } = useStore();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  const [editStatus, setEditStatus] = useState("");
  const [editPaymentStatus, setEditPaymentStatus] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierName, setCourierName] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [refundAmount, setRefundAmount] = useState(0);
  const [notifyCustomer, setNotifyCustomer] = useState(true);

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    if (paymentFilter) params.set("paymentStatus", paymentFilter);
    fetch(`/api/admin/orders?${params.toString()}`, { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => setOrders(unwrapApi<{ orders?: AdminOrder[] }>(raw).orders || []));
  };

  useEffect(() => {
    load();
  }, [q, statusFilter, paymentFilter]);

  const filteredOrders = orders.filter((o) => {
    const d = o.createdAt.slice(0, 10);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    if (methodFilter && o.paymentMethod !== methodFilter) return false;
    if (minAmount && o.totalAmount < Number(minAmount)) return false;
    return true;
  });

  const exportCsv = () => {
    const rows = [
      ["OrderNumber", "Date", "Customer", "Phone", "City", "Status", "PaymentMethod", "PaymentStatus", "Total"],
      ...filteredOrders.map((o) => [
        o.orderNumber,
        o.createdAt.slice(0, 10),
        `"${o.shippingName}"`,
        o.shippingPhone,
        `"${o.shippingCity}"`,
        o.status,
        o.paymentMethod,
        o.paymentStatus,
        o.totalAmount,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-orders.csv";
    a.click();
  };

  const openDetail = (o: AdminOrder) => {
    setSelected(o);
    setEditStatus(o.status);
    setEditPaymentStatus(o.paymentStatus);
    setTrackingNumber(o.trackingNumber || "");
    setCourierName(o.courierName || "");
    setInternalNotes(o.internalNotes || "");
    setRefundAmount(o.refundAmount || 0);
  };

  const updateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const { ok, message, data } = await apiJson<{ order?: AdminOrder }>(`/api/admin/orders/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: selected.id,
        status: editStatus,
        paymentStatus: editPaymentStatus,
        trackingNumber,
        courierName,
        internalNotes,
        refundAmount,
        notifyCustomer,
      }),
    });
    if (ok) {
      showToast(notifyCustomer ? "Order updated & customer notified" : "Order updated");
      if (data.order) setSelected(data.order);
      load();
    } else {
      showToast(message || "Update failed");
    }
  };

  const printSlip = (o: AdminOrder, type: "PACKING" | "LABEL") => {
    const win = window.open("", "_blank", "width=700,height=600");
    if (!win) return;
    win.document.write(`<html><body style="font-family:sans-serif;padding:24px;">
      <h2>Aranya Organics — ${type === "PACKING" ? "Packing Slip" : "Shipping Label"}</h2>
      <p><strong>Order #:</strong> ${o.orderNumber}</p>
      <p><strong>Ship To:</strong> ${o.shippingName}<br/>${o.shippingLine1}, ${o.shippingCity}, ${o.shippingState} - ${o.shippingPincode}<br/>Phone: ${o.shippingPhone}</p>
      ${type === "PACKING" ? `<ul>${o.items.map((i) => `<li>${i.productName} (${i.variantName}) × ${i.quantity} — SKU: ${i.sku}</li>`).join("")}</ul>` : `<p><strong>Payment:</strong> ${o.paymentMethod} (${o.paymentMethod === "COD" ? formatCurrency(o.totalAmount) : "PREPAID"})</p>`}
      <script>window.print();</script>
    </body></html>`);
    win.document.close();
  };

  const pendingCount = orders.filter((o) =>
    ["NEW_ORDER", "CONFIRMED", "PROCESSING", "PACKED"].includes(o.status)
  ).length;
  const deliveredCount = orders.filter((o) => o.status === "DELIVERED").length;
  const totalValue = filteredOrders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((s, o) => s + o.totalAmount, 0);

  return (
    <AdminShell
      title="Order Management & Fulfillment"
      subtitle="11-stage order lifecycle, GST invoices, packing slips, refunds & notifications"
      actions={
        <button
          onClick={exportCsv}
          className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <Download className="h-4 w-4" /> Export Orders CSV
        </button>
      }
    >
      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Filtered Orders</p>
          <p className="mt-1 text-xl font-bold text-[#26352B]">{filteredOrders.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Pending Fulfillment</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Delivered</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">{deliveredCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Active Order Value</p>
          <p className="mt-1 text-xl font-bold text-[#285943]">{formatCurrency(totalValue)}</p>
        </div>
      </div>

      {/* Quick Status Tabs */}
      <div className="mt-5 flex flex-wrap gap-2">
        {[
          { label: "All Orders", val: "" },
          { label: "New Order", val: "NEW_ORDER" },
          { label: "Packed", val: "PACKED" },
          { label: "Shipped", val: "SHIPPED" },
          { label: "Delivered", val: "DELIVERED" },
          { label: "Return Requested", val: "RETURN_REQUESTED" },
          { label: "Cancelled", val: "CANCELLED" },
        ].map((tab) => (
          <button
            key={tab.label}
            onClick={() => setStatusFilter(tab.val)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.val
                ? "bg-[#285943] text-white"
                : "border border-[#E9DDC5] bg-white text-[#26352B] hover:bg-[#F8F7F1]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search order #, customer, phone..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#285943]"
          />
        </div>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs" />
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Payment Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PAID">Paid</option>
          <option value="REFUNDED">Refunded</option>
          <option value="FAILED">Failed</option>
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Payment Methods</option>
          <option value="UPI">UPI</option>
          <option value="ONLINE">Online Gateway</option>
          <option value="CARD">Card</option>
          <option value="COD">Cash on Delivery</option>
        </select>
        <input
          type="number"
          placeholder="Min ₹"
          value={minAmount}
          onChange={(e) => setMinAmount(e.target.value)}
          className="w-24 rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs"
        />
        {(q || statusFilter || paymentFilter || methodFilter || minAmount || fromDate || toDate) && (
          <button
            onClick={() => {
              setQ("");
              setStatusFilter("");
              setPaymentFilter("");
              setMethodFilter("");
              setMinAmount("");
              setFromDate("");
              setToDate("");
            }}
            className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold text-[#285943] hover:bg-[#F8F7F1]"
          >
            Reset ({filteredOrders.length})
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="p-3.5">Order #</th>
              <th className="p-3.5">Date</th>
              <th className="p-3.5">Customer &amp; Destination</th>
              <th className="p-3.5">Items</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5 text-right">Total</th>
              <th className="p-3.5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/60">
            {filteredOrders.map((o) => (
              <tr key={o.id} className="hover:bg-[#F8F7F1]/50">
                <td className="p-3.5 font-bold text-[#285943]">{o.orderNumber}</td>
                <td className="p-3.5 text-[#26352B]/65">{formatDateTime(o.createdAt)}</td>
                <td className="p-3.5">
                  <p className="font-semibold">{o.shippingName}</p>
                  <p className="text-[11px] text-[#26352B]/60">{o.shippingCity} - {o.shippingPincode}</p>
                </td>
                <td className="p-3.5 text-[11px] text-[#26352B]/75">
                  {o.items?.length || 0} item(s)
                </td>
                <td className="p-3.5">
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ORDER_STATUS_COLORS[o.status] || ""}`}>
                    {ORDER_STATUS_LABELS[o.status] || o.status}
                  </span>
                </td>
                <td className="p-3.5">
                  {o.paymentMethod} · <span className="font-semibold">{o.paymentStatus}</span>
                </td>
                <td className="p-3.5 text-right font-bold">{formatCurrency(o.totalAmount)}</td>
                <td className="p-3.5 text-right">
                  <button
                    onClick={() => openDetail(o)}
                    className="rounded-lg bg-[#285943] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1f4735]"
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="h-full w-full max-w-xl overflow-y-auto bg-[#F8F7F1] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E9DDC5] pb-4">
              <div>
                <h2 className="font-serif text-xl font-bold">{selected.orderNumber}</h2>
                <p className="text-xs text-[#26352B]/65">{formatDateTime(selected.createdAt)}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 hover:bg-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`/api/orders/${selected.id}/invoice`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#285943] bg-white px-3 py-1.5 text-xs font-semibold text-[#285943]"
              >
                <FileText className="h-3.5 w-3.5" /> Tax Invoice
              </a>
              <button
                onClick={() => printSlip(selected, "PACKING")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <Printer className="h-3.5 w-3.5" /> Packing Slip
              </button>
              <button
                onClick={() => printSlip(selected, "LABEL")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <Printer className="h-3.5 w-3.5" /> Shipping Label
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
              <p className="font-bold text-[#285943]">Customer &amp; Shipping</p>
              <p className="mt-1 font-semibold">{selected.shippingName} · {selected.shippingPhone}</p>
              <p className="text-[#26352B]/75">{selected.shippingLine1}, {selected.shippingCity}, {selected.shippingState} - {selected.shippingPincode}</p>
            </div>

            <div className="mt-4 rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
              <p className="font-bold text-[#285943]">Items &amp; GST Breakdown</p>
              <div className="mt-2 space-y-1.5">
                {selected.items.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span>{i.productName} ({i.variantName}) × {i.quantity}</span>
                    <span className="font-semibold">{formatCurrency(i.totalPrice)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 border-t border-[#E9DDC5] pt-2 text-[11px] text-[#26352B]/70">
                CGST: {formatCurrency(selected.cgstAmount)} · SGST: {formatCurrency(selected.sgstAmount)} · IGST: {formatCurrency(selected.igstAmount)}
              </div>
            </div>

            <form onSubmit={updateOrder} className="mt-4 space-y-3 rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
              <p className="font-bold text-[#285943]">Update Fulfillment &amp; Refunds</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold">Order Status</label>
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-2">
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-semibold">Payment Status</label>
                  <select value={editPaymentStatus} onChange={(e) => setEditPaymentStatus(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-2">
                    <option value="PENDING">PENDING</option>
                    <option value="PAID">PAID</option>
                    <option value="PARTIALLY_REFUNDED">PARTIALLY_REFUNDED</option>
                    <option value="REFUNDED">REFUNDED</option>
                    <option value="FAILED">FAILED</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Courier (BlueDart/Delhivery)" value={courierName} onChange={(e) => setCourierName(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2" />
                <input placeholder="Tracking Number" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold">Refund Amount (₹)</label>
                <input type="number" value={refundAmount} onChange={(e) => setRefundAmount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2" />
              </div>
              <textarea rows={2} placeholder="Internal admin notes..." value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2" />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={notifyCustomer} onChange={(e) => setNotifyCustomer(e.target.checked)} />
                Send status notification to customer
              </label>
              <button type="submit" className="btn-primary w-full rounded-xl py-2.5 font-semibold">Save Order Update</button>
            </form>

            <div className="mt-4 rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
              <p className="font-bold text-[#285943]">Activity Timeline</p>
              <div className="mt-2 space-y-2">
                {selected.timeline.map((t) => (
                  <div key={t.id} className="border-l-2 border-[#6B9B65] pl-3">
                    <p className="font-semibold">{ORDER_STATUS_LABELS[t.status] || t.status}</p>
                    <p className="text-[#26352B]/70">{t.note} · {formatDateTime(t.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
