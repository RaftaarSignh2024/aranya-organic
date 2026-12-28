"use client";

import React, { useEffect, useState } from "react";
import { Download, TrendingUp } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency } from "@/lib/format";
import { unwrapApi } from "@/lib/api";

interface SalesData {
  summary: {
    totalSales: number;
    grossSales: number;
    netSales: number;
    totalDiscounts: number;
    gstCollected: number;
    shippingRevenue: number;
    refundAmount: number;
    averageOrderValue: number;
    salesReturnsCount: number;
    orderCount: number;
  };
  timeline: { period: string; gross: number; net: number; orders: number; gst: number }[];
  byProduct: { name: string; qty: number; revenue: number }[];
  byCategory: { name: string; qty: number; revenue: number }[];
  byCustomer: { name: string; orders: number; revenue: number }[];
  byPayment: { method: string; orders: number; revenue: number }[];
}

export default function AdminSalesPage() {
  const [data, setData] = useState<SalesData | null>(null);
  const [granularity, setGranularity] = useState("daily");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [prodQ, setProdQ] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ granularity });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/admin/sales?${params.toString()}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        if (!raw) return;
        const unwrapped = unwrapApi<SalesData>(raw);
        if (unwrapped?.summary) setData(unwrapped);
      });
  }, [granularity, from, to]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Period", "Orders", "Gross Sales", "Net Sales", "GST Collected"],
      ...(data.timeline || []).map((t) => [t.period, t.orders, t.gross, t.net, t.gst]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aranya-sales-${granularity}.csv`;
    a.click();
  };

  const maxGross = Math.max(100, ...(data?.timeline || []).map((t) => t.gross));

  return (
    <AdminShell
      title="Sales & GST Analytics"
      subtitle="Gross vs Net sales, GST collected, discounts, AOV, and downloadable period reports"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value)}
            className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs font-semibold"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs" />
          <button
            onClick={exportCsv}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      }
    >
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Gross Sales", val: formatCurrency(data.summary.grossSales) },
              { label: "Net Sales", val: formatCurrency(data.summary.netSales) },
              { label: "GST Collected", val: formatCurrency(data.summary.gstCollected) },
              { label: "Average Order Value", val: formatCurrency(data.summary.averageOrderValue) },
              { label: "Total Discounts", val: formatCurrency(data.summary.totalDiscounts) },
              { label: "Shipping Revenue", val: formatCurrency(data.summary.shippingRevenue) },
              { label: "Refund Amount", val: formatCurrency(data.summary.refundAmount) },
              { label: "Sales Returns", val: data.summary.salesReturnsCount },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
                <p className="text-xs text-[#26352B]/65">{m.label}</p>
                <p className="mt-1 text-xl font-bold text-[#285943]">{m.val}</p>
              </div>
            ))}
          </div>

          {/* Period Sales Chart */}
          <div className="mt-6 rounded-2xl border border-[#E9DDC5] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
                <TrendingUp className="h-5 w-5 text-[#285943]" /> Gross vs Net Sales ({granularity})
              </h2>
              <div className="flex gap-4 text-xs">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-[#285943]" /> Gross</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-[#6B9B65]" /> Net</span>
              </div>
            </div>
            <div className="mt-5 flex h-48 items-end gap-3 border-b border-[#E9DDC5] pb-2">
              {(data.timeline || []).length === 0 ? (
                <p className="m-auto text-xs text-[#26352B]/50">No sales in selected period</p>
              ) : (
                (data.timeline || []).map((t) => (
                  <div key={t.period} className="flex flex-1 flex-col items-center">
                    <div className="flex w-full max-w-[52px] items-end justify-center gap-1">
                      <div
                        className="w-1/2 rounded-t bg-[#285943]"
                        style={{ height: `${Math.max(8, (t.gross / maxGross) * 150)}px` }}
                        title={`Gross: ${formatCurrency(t.gross)}`}
                      />
                      <div
                        className="w-1/2 rounded-t bg-[#6B9B65]"
                        style={{ height: `${Math.max(8, (t.net / maxGross) * 150)}px` }}
                        title={`Net: ${formatCurrency(t.net)}`}
                      />
                    </div>
                    <span className="mt-1.5 text-[10px] text-[#26352B]/65">{t.period}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold">Sales by Product</h2>
                <input
                  value={prodQ}
                  onChange={(e) => setProdQ(e.target.value)}
                  placeholder="Filter product..."
                  className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1 text-xs outline-none"
                />
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {(data.byProduct || [])
                  .filter((p) => !prodQ || p.name.toLowerCase().includes(prodQ.toLowerCase()))
                  .map((p) => (
                  <div key={p.name} className="flex justify-between border-b border-[#E9DDC5]/50 py-1.5">
                    <span>{p.name} ({p.qty} sold)</span>
                    <span className="font-bold text-[#285943]">{formatCurrency(p.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <h2 className="font-serif text-lg font-bold">Payment Methods &amp; Top Customers</h2>
              <div className="mt-3 space-y-2 text-xs">
                {(data.byPayment || []).map((pm) => (
                  <div key={pm.method} className="flex justify-between border-b border-[#E9DDC5]/50 py-1.5">
                    <span>{pm.method} ({pm.orders} orders)</span>
                    <span className="font-bold text-[#285943]">{formatCurrency(pm.revenue)}</span>
                  </div>
                ))}
              </div>
              <h3 className="mt-5 text-xs font-bold uppercase text-[#26352B]/60">Top Customers</h3>
              <div className="mt-2 space-y-1.5 text-xs">
                {(data.byCustomer || []).slice(0, 6).map((cu) => (
                  <div key={cu.name} className="flex justify-between">
                    <span>{cu.name} ({cu.orders} orders)</span>
                    <span className="font-bold">{formatCurrency(cu.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminShell>
  );
}
