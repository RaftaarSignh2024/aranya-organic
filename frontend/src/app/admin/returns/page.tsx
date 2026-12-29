"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, Search, XCircle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";

interface ReturnRow {
  id: string;
  orderId: string;
  orderNumber: string;
  orderTotal: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  reason: string;
  status: string;
  refundAmount: number;
  adminNotes: string;
  createdAt: string;
}

const STATUS_BADGES: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-sky-100 text-sky-800",
  PICKED_UP: "bg-indigo-100 text-indigo-800",
  RECEIVED: "bg-emerald-100 text-emerald-800",
  REFUNDED: "bg-[#285943] text-white",
  REJECTED: "bg-rose-100 text-rose-800",
};

export default function AdminReturnsPage() {
  const { showToast } = useStore();
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<ReturnRow | null>(null);
  const [refundAmount, setRefundAmount] = useState(0);
  const [adminNotes, setAdminNotes] = useState("");
  const [nextStatus, setNextStatus] = useState("APPROVED");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const { ok, data } = await apiJson<{ returns?: ReturnRow[] }>(
      `/api/admin/returns?${params.toString()}`
    );
    if (ok) setReturns(data.returns || []);
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openManage = (r: ReturnRow) => {
    setSelected(r);
    setRefundAmount(r.refundAmount || r.orderTotal);
    setAdminNotes(r.adminNotes || "");
    setNextStatus(r.status === "REQUESTED" ? "APPROVED" : r.status);
  };

  const submitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const { ok, message } = await apiJson(`/api/admin/returns/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        refundAmount: Number(refundAmount),
        adminNotes,
      }),
    });
    setSaving(false);
    if (ok) {
      showToast("Return request updated");
      setSelected(null);
      load();
    } else {
      showToast(message || "Failed to update return request");
    }
  };

  const filtered = returns.filter((r) => {
    if (!q) return true;
    return `${r.orderNumber} ${r.customerName} ${r.reason}`
      .toLowerCase()
      .includes(q.toLowerCase());
  });

  const pendingCount = returns.filter((r) => r.status === "REQUESTED").length;
  const refundedTotal = returns
    .filter((r) => r.status === "REFUNDED")
    .reduce((s, r) => s + r.refundAmount, 0);

  return (
    <AdminShell
      title="Returns & Refunds"
      subtitle="Review customer return requests, approve pickups, and issue refunds"
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Total Return Requests</p>
          <p className="mt-1 text-2xl font-bold">{returns.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Pending Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Total Refunded</p>
          <p className="mt-1 text-2xl font-bold text-[#285943]">
            {formatCurrency(refundedTotal)}
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search order #, customer, or reason..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-xs outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs outline-none"
        >
          <option value="">All Statuses</option>
          <option value="REQUESTED">Requested</option>
          <option value="APPROVED">Approved</option>
          <option value="PICKED_UP">Picked Up</option>
          <option value="RECEIVED">Received</option>
          <option value="REFUNDED">Refunded</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Order Total</th>
              <th className="px-4 py-3">Refund</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Requested</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/70">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[#26352B]/60">
                  No return requests found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold text-[#285943]">
                    {r.orderNumber}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.customerName}</p>
                    <p className="text-[11px] text-[#26352B]/60">{r.customerPhone || r.customerEmail}</p>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-[#26352B]/80">{r.reason}</td>
                  <td className="px-4 py-3">{formatCurrency(r.orderTotal)}</td>
                  <td className="px-4 py-3 font-semibold">
                    {formatCurrency(r.refundAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        STATUS_BADGES[r.status] || "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#26352B]/65">
                    {formatDateTime(r.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openManage(r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#285943] px-3 py-1.5 text-xs font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={submitUpdate}
            className="w-full max-w-md rounded-2xl border border-[#E9DDC5] bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">
                Manage Return · {selected.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-[#26352B]/60 hover:text-[#26352B]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 rounded-xl bg-[#F8F7F1] p-3 text-xs text-[#26352B]/80">
              <strong>Customer Reason:</strong> {selected.reason}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium">Resolution Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
                >
                  <option value="APPROVED">Approved (Schedule Pickup)</option>
                  <option value="PICKED_UP">Picked Up</option>
                  <option value="RECEIVED">Received at Warehouse</option>
                  <option value="REFUNDED">Refunded (Marks Order Refunded)</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium">Refund Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={selected.orderTotal}
                  step="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium">Admin Notes</label>
                <textarea
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Inspection notes or refund transaction ID..."
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-2.5 text-xs outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-[#E9DDC5] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" />
                {saving ? "Updating..." : "Update Return"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
