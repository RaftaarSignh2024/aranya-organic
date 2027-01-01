"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { unwrapApi } from "@/lib/api";
import {
  formatCurrency,
  formatDate,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
} from "@/lib/format";

interface DashboardData {
  kpis: {
    totalRevenue: number;
    todaysSales: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  salesTrend: { date: string; revenue: number; orders: number }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  topCategories: { name: string; qty: number; revenue: number }[];
  revenueByPayment: { method: string; revenue: number; count: number }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    shippingName: string;
    status: string;
    paymentMethod: string;
    totalAmount: number;
    createdAt: string;
  }[];
  recentCustomers: {
    id: string;
    name: string;
    email: string;
    segment: string;
    createdAt: string;
  }[];
  inventoryAlerts: {
    id: string;
    name: string;
    sku: string;
    stock: number;
    minStockLevel: number;
    product: { name: string };
  }[];
  pendingTasks: { label: string; count: number; href: string }[];
}

const PAYMENT_COLORS = ["#285943", "#6B9B65", "#C99A49", "#4A6B5D"];

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [period, setPeriod] = useState("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [chartMetric, setChartMetric] = useState<"revenue" | "orders">("revenue");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ period });
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    fetch(`/api/admin/dashboard?${params.toString()}`, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Please sign in as an Administrator to view the ERP.");
        return unwrapApi<DashboardData>(await r.json());
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [period, from, to]);

  if (error) {
    return (
      <AdminShell title="Admin Dashboard">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-10 text-center">
          <p className="font-serif text-xl font-bold text-[#26352B]">{error}</p>
          <Link href="/login" className="btn-primary mt-4 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
            Go to Admin Sign In
          </Link>
        </div>
      </AdminShell>
    );
  }

  if (!data) {
    return (
      <AdminShell title="Executive Dashboard" subtitle="Loading live database metrics...">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </AdminShell>
    );
  }

  const trend = data.salesTrend || [];
  const maxRev = Math.max(100, ...trend.map((d) => d.revenue));
  const maxOrd = Math.max(5, ...trend.map((d) => d.orders));
  const totalPayRev = Math.max(
    1,
    (data.revenueByPayment || []).reduce((s, p) => s + p.revenue, 0)
  );
  const totalProdRev = Math.max(
    1,
    (data.topProducts || []).reduce((s, p) => s + p.revenue, 0)
  );

  // Build SVG Donut arcs
  let cumulativePct = 0;
  const donutSegments = (data.revenueByPayment || []).map((p, idx) => {
    const pct = (p.revenue / totalPayRev) * 100;
    const start = cumulativePct;
    cumulativePct += pct;
    return { ...p, pct, start, color: PAYMENT_COLORS[idx % PAYMENT_COLORS.length] };
  });

  const kpiCards = [
    { label: "Total Revenue", value: formatCurrency(data.kpis.totalRevenue), icon: IndianRupee, tone: "text-[#285943]", bg: "bg-[#285943]/10", href: "/admin/sales" },
    { label: "Today's Sales", value: formatCurrency(data.kpis.todaysSales), icon: ArrowUpRight, tone: "text-[#285943]", bg: "bg-[#6B9B65]/15", href: "/admin/sales" },
    { label: "Total Orders", value: data.kpis.totalOrders, icon: ShoppingBag, tone: "text-[#26352B]", bg: "bg-[#E9DDC5]/60", href: "/admin/orders" },
    { label: "Pending Orders", value: data.kpis.pendingOrders, icon: Clock, tone: "text-amber-700", bg: "bg-amber-100/70", href: "/admin/orders?status=NEW_ORDER" },
    { label: "Completed", value: data.kpis.completedOrders, icon: CheckCircle2, tone: "text-emerald-700", bg: "bg-emerald-100/70", href: "/admin/orders?status=DELIVERED" },
    { label: "Cancelled", value: data.kpis.cancelledOrders, icon: XCircle, tone: "text-rose-600", bg: "bg-rose-100/70", href: "/admin/orders?status=CANCELLED" },
    { label: "Customers", value: data.kpis.totalCustomers, icon: Users, tone: "text-[#285943]", bg: "bg-[#285943]/10", href: "/admin/customers" },
    { label: "Products", value: data.kpis.totalProducts, icon: Package, tone: "text-[#26352B]", bg: "bg-[#E9DDC5]/60", href: "/admin/products" },
    { label: "Low Stock", value: data.kpis.lowStockCount, icon: AlertTriangle, tone: "text-amber-700", bg: "bg-amber-100/70", href: "/admin/inventory" },
    { label: "Out of Stock", value: data.kpis.outOfStockCount, icon: AlertTriangle, tone: "text-rose-600", bg: "bg-rose-100/70", href: "/admin/inventory" },
  ];

  const activePoint = hoveredIdx !== null ? trend[hoveredIdx] : trend[trend.length - 1];

  return (
    <AdminShell
      title="Executive Dashboard"
      subtitle="Real-time business metrics, revenue analytics & operational alerts"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#285943]"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="365d">Last 1 Year</option>
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs outline-none"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs outline-none"
          />
        </div>
      }
    >
      {/* Quick Operations Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E9DDC5] bg-white px-4 py-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#26352B]/55">
          Quick Actions
        </span>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link href="/admin/products" className="rounded-xl bg-[#285943] px-3 py-1.5 text-white hover:bg-[#1e4634]">
            + Manage Products
          </Link>
          <Link href="/admin/orders" className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-[#26352B] hover:border-[#285943]">
            Orders Queue
          </Link>
          <Link href="/admin/returns" className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-[#26352B] hover:border-[#285943]">
            Returns &amp; Refunds
          </Link>
          <Link href="/admin/gst" className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-[#26352B] hover:border-[#285943]">
            Tax / GST Reports
          </Link>
          <Link href="/admin/settings" className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-[#26352B] hover:border-[#285943]">
            Store Settings
          </Link>
        </div>
      </div>

      {/* 10 Clickable KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((k) => (
          <Link
            key={k.label}
            href={k.href}
            className="group rounded-2xl border border-[#E9DDC5] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#6B9B65] hover:shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#26352B]/65">{k.label}</span>
              <span className={`rounded-lg p-1.5 ${k.bg}`}>
                <k.icon className={`h-3.5 w-3.5 ${k.tone}`} />
              </span>
            </div>
            <p className={`mt-2.5 text-xl font-bold ${k.tone}`}>{k.value}</p>
          </Link>
        ))}
      </div>

      {/* Analytics Row: Revenue Trend Chart + Payment Donut */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#26352B]">
                <TrendingUp className="h-5 w-5 text-[#285943]" /> Sales Revenue &amp; Orders Trend
              </h2>
              <p className="text-xs text-[#26352B]/60">Hover bars to inspect daily revenue and order volume</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setChartMetric("revenue")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    chartMetric === "revenue" ? "bg-[#285943] text-white" : "text-[#26352B]/70"
                  }`}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("orders")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    chartMetric === "orders" ? "bg-[#285943] text-white" : "text-[#26352B]/70"
                  }`}
                >
                  Orders
                </button>
              </div>
              {activePoint && (
                <div className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-right text-xs">
                  <span className="font-semibold text-[#26352B]">{activePoint.date}</span>
                  <span className="mx-2 text-[#26352B]/30">|</span>
                  <span className="font-bold text-[#285943]">{formatCurrency(activePoint.revenue)}</span>
                  <span className="ml-1.5 text-[#26352B]/65">({activePoint.orders} orders)</span>
                </div>
              )}
            </div>
          </div>

          <div className="relative mt-6">
            {trend.length === 0 ? (
              <div className="flex h-52 items-center justify-center rounded-xl bg-[#F8F7F1] text-xs text-[#26352B]/50">
                No sales recorded in the selected date range
              </div>
            ) : (
              <div className="relative h-56 pl-14">
                {/* Y-Axis Gridlines */}
                {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
                  <div
                    key={ratio}
                    className="absolute inset-x-0 flex items-center"
                    style={{ bottom: `${ratio * 180 + 24}px` }}
                  >
                    <span className="w-12 pr-2 text-right text-[10px] text-[#26352B]/50">
                      {chartMetric === "revenue"
                        ? `₹${Math.round((maxRev * ratio) / 100) * 100}`
                        : Math.round(maxOrd * ratio)}
                    </span>
                    <div className="h-px flex-1 border-b border-dashed border-[#E9DDC5]" />
                  </div>
                ))}

                {/* Bars */}
                <div className="relative z-10 flex h-full items-end gap-2 pb-6 pt-4">
                  {trend.map((d, idx) => {
                    const heightPx =
                      chartMetric === "revenue"
                        ? Math.max(8, (d.revenue / maxRev) * 180)
                        : Math.max(8, (d.orders / maxOrd) * 180);
                    return (
                      <div
                        key={d.date}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="group flex flex-1 flex-col items-center justify-end"
                      >
                        <div
                          className={`w-full max-w-[38px] rounded-t-lg transition-all duration-200 ${
                            hoveredIdx === idx ? "bg-[#6B9B65]" : "bg-[#285943]"
                          }`}
                          style={{ height: `${heightPx}px` }}
                        />
                        <span className="mt-1.5 text-[10px] font-medium text-[#26352B]/60">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Payment Method Donut + Pending Tasks */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Revenue by Payment</h2>
            <div className="mt-4 flex items-center gap-5">
              <svg viewBox="0 0 36 36" className="h-28 w-28 shrink-0 -rotate-90">
                <circle cx="18" cy="18" r="15.915" fill="none" stroke="#F8F7F1" strokeWidth="4" />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.method}
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="4.2"
                    strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
                    strokeDashoffset={-seg.start}
                  />
                ))}
              </svg>
              <div className="flex-1 space-y-2 text-xs">
                {donutSegments.map((s) => (
                  <div key={s.method} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.method} ({s.count})
                    </span>
                    <span className="font-bold text-[#285943]">{Math.round(s.pct)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Operational Queue</h2>
            <div className="mt-3 space-y-2">
              {(data.pendingTasks || []).map((t) => (
                <Link
                  key={t.label}
                  href={t.href || "/admin"}
                  className="flex items-center justify-between rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-xs font-medium transition hover:border-[#285943]"
                >
                  <span>{t.label}</span>
                  <span className="rounded-full bg-[#285943] px-2.5 py-0.5 font-bold text-white">
                    {t.count}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Products Share + Top Categories + Inventory Alerts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
          <h2 className="font-serif text-lg font-bold text-[#26352B]">Top-Selling Products</h2>
          <div className="mt-4 space-y-3">
            {(data.topProducts || []).map((p) => {
              const pct = Math.round((p.revenue / totalProdRev) * 100);
              return (
                <div key={p.name} className="text-xs">
                  <div className="flex justify-between font-medium">
                    <span className="truncate pr-2">{p.name} ({p.qty})</span>
                    <span className="font-bold text-[#285943]">{formatCurrency(p.revenue)}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F8F7F1]">
                    <div className="h-full rounded-full bg-[#285943]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
          <h2 className="font-serif text-lg font-bold text-[#26352B]">Active Categories</h2>
          <div className="mt-4 space-y-2.5">
            {(data.topCategories || []).map((c) => (
              <div key={c.name} className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-[#26352B]">{c.name}</span>
                <span className="text-[#285943] font-bold">
                  {c.revenue > 0 ? formatCurrency(c.revenue) : "Active"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Stock Alerts</h2>
            <Link href="/admin/inventory" className="text-xs font-semibold text-[#285943] hover:underline">
              Manage →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {(data.inventoryAlerts || []).length === 0 ? (
              <p className="text-xs text-[#26352B]/60">All SKUs are well stocked.</p>
            ) : (
              (data.inventoryAlerts || []).map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3 py-2 text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-semibold">{v.product?.name}</p>
                    <p className="text-[11px] text-[#26352B]/60">{v.name} · {v.sku}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${v.stock <= 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                    {v.stock <= 0 ? "Out of Stock" : `${v.stock} left`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Recent Customers */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-[#285943] hover:underline">
              View All Orders →
            </Link>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]/70">
                <tr>
                  <th className="p-2.5">Order #</th>
                  <th className="p-2.5">Customer</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Payment</th>
                  <th className="p-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DDC5]/60">
                {(data.recentOrders || []).map((o) => (
                  <tr key={o.id} className="hover:bg-[#F8F7F1]/50">
                    <td className="p-2.5 font-bold text-[#285943]">{o.orderNumber}</td>
                    <td className="p-2.5 font-medium">{o.shippingName}</td>
                    <td className="p-2.5">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ORDER_STATUS_COLORS[o.status] || ""}`}>
                        {ORDER_STATUS_LABELS[o.status] || o.status}
                      </span>
                    </td>
                    <td className="p-2.5">{o.paymentMethod}</td>
                    <td className="p-2.5 text-right font-bold text-[#285943]">{formatCurrency(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Recent Customers</h2>
            <Link href="/admin/customers" className="text-xs font-semibold text-[#285943] hover:underline">
              CRM →
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {(data.recentCustomers || []).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#F8F7F1] p-2.5 text-xs">
                <div className="min-w-0 pr-2">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-[11px] text-[#26352B]/60">{c.email}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#E9DDC5] px-2 py-0.5 text-[10px] font-semibold">
                  {formatDate(c.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
