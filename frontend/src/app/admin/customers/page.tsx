"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Eye, Power, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency, formatDate } from "@/lib/format";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone?: string;
  segment: string;
  notes?: string;
  isActive: boolean;
  orderCount: number;
  lifetimeValue: number;
  createdAt: string;
}

export default function AdminCustomersPage() {
  const { showToast } = useStore();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("");
  const [ltvFilter, setLtvFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = () => {
    fetch("/api/admin/customers", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => setCustomers(unwrapApi<{ customers?: CustomerRow[] }>(raw).customers || []));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = customers.filter((c) => {
    if (q && !`${c.name} ${c.email} ${c.phone || ""}`.toLowerCase().includes(q.toLowerCase())) {
      return false;
    }
    if (segmentFilter && c.segment !== segmentFilter) return false;
    if (ltvFilter === "ORDERS" && c.orderCount <= 0) return false;
    if (ltvFilter === "HIGH_LTV" && c.lifetimeValue < 1000) return false;
    if (statusFilter === "ACTIVE" && !c.isActive) return false;
    if (statusFilter === "INACTIVE" && c.isActive) return false;
    return true;
  });

  const exportCsv = () => {
    const rows = [
      ["Name", "Email", "Phone", "Segment", "Orders", "LifetimeValue"],
      ...filtered.map((c) => [`"${c.name}"`, c.email, c.phone || "", c.segment, c.orderCount, c.lifetimeValue]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-customers.csv";
    a.click();
  };

  const updateSegment = async (userId: string, segment: string) => {
    const { ok } = await apiJson(`/api/admin/customers/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segment }),
    });
    if (ok) {
      showToast("Customer segment updated");
      load();
    }
  };

  const toggleActive = async (c: CustomerRow) => {
    const nextActive = !c.isActive;
    const { ok, message } = await apiJson(`/api/admin/customers/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    if (ok) {
      showToast(
        nextActive
          ? `${c.name}'s account activated`
          : `${c.name}'s account deactivated`
      );
      load();
    } else {
      showToast(message || "Failed to update account status");
    }
  };

  return (
    <AdminShell
      title="Customer Relationship Management (CRM)"
      subtitle="Customer directory, lifetime value (LTV), segmentation, and engagement"
      actions={
        <button
          onClick={exportCsv}
          className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <Download className="h-4 w-4" /> Export Customers CSV
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer name, email, or phone..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-sm outline-none"
          />
        </div>
        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Segments</option>
          <option value="NEW">NEW</option>
          <option value="REGULAR">REGULAR</option>
          <option value="VIP">VIP</option>
          <option value="WHOLESALE">WHOLESALE</option>
        </select>
        <select
          value={ltvFilter}
          onChange={(e) => setLtvFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Spend Tiers</option>
          <option value="ORDERS">Repeat / Active Buyers (&gt;0 orders)</option>
          <option value="HIGH_LTV">High LTV (≥ ₹1,000)</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Deactivated</option>
        </select>
        {(q || segmentFilter || ltvFilter || statusFilter) && (
          <button
            onClick={() => {
              setQ("");
              setSegmentFilter("");
              setLtvFilter("");
              setStatusFilter("");
            }}
            className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold text-[#285943]"
          >
            Reset ({filtered.length})
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Phone</th>
              <th className="p-3.5">Segment</th>
              <th className="p-3.5">Orders</th>
              <th className="p-3.5">Lifetime Value</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Joined</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/60">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-[#F8F7F1]/50">
                <td className="p-3.5">
                  <Link
                    href={`/admin/customers/${c.id}`}
                    className="font-semibold text-[#285943] hover:underline"
                  >
                    {c.name}
                  </Link>
                  <p className="text-[11px] text-[#26352B]/60">{c.email}</p>
                </td>
                <td className="p-3.5">{c.phone || "—"}</td>
                <td className="p-3.5">
                  <select
                    value={c.segment}
                    onChange={(e) => updateSegment(c.id, e.target.value)}
                    className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="NEW">NEW</option>
                    <option value="REGULAR">REGULAR</option>
                    <option value="VIP">VIP</option>
                    <option value="WHOLESALE">WHOLESALE</option>
                  </select>
                </td>
                <td className="p-3.5 font-semibold">{c.orderCount}</td>
                <td className="p-3.5 font-bold text-[#285943]">{formatCurrency(c.lifetimeValue)}</td>
                <td className="p-3.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      c.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {c.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="p-3.5 text-[#26352B]/65">{formatDate(c.createdAt)}</td>
                <td className="p-3.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        c.isActive
                          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {c.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E9DDC5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
