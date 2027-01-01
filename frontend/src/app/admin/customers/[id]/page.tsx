"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  Mail,
  MapPin,
  Phone,
  Power,
  Save,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
} from "@/lib/format";

interface CustomerAddress {
  _id?: string;
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

interface CustomerDetailResponse {
  customer: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    segment: string;
    notes?: string;
    isActive: boolean;
    createdAt: string;
    addresses?: CustomerAddress[];
  };
  stats: {
    orderCount: number;
    lifetimeValue: number;
    avgOrderValue: number;
    lastOrderDate: string | null;
    returnsCount: number;
  };
  orders: {
    id: string;
    orderNumber: string;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    totalAmount: number;
    createdAt: string;
    items: { id: string; productName: string; variantName: string; quantity: number }[];
  }[];
  returns: {
    id: string;
    orderNumber: string;
    reason: string;
    status: string;
    refundAmount: number;
    createdAt: string;
  }[];
}

export default function AdminCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useStore();
  const [data, setData] = useState<CustomerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [segment, setSegment] = useState("NEW");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const { ok, data: res } = await apiJson<CustomerDetailResponse>(
      `/api/admin/customers/${id}`
    );
    setLoading(false);
    if (ok && res?.customer) {
      setData(res);
      setSegment(res.customer.segment || "NEW");
      setNotes(res.customer.notes || "");
      setIsActive(res.customer.isActive !== false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { ok, message } = await apiJson(`/api/admin/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segment, notes, isActive }),
    });
    setSaving(false);
    if (ok) {
      showToast("Customer CRM details updated");
      load();
    } else {
      showToast(message || "Failed to update customer");
    }
  };

  const toggleAccountStatus = async () => {
    if (!data) return;
    const nextActive = !data.customer.isActive;
    setSaving(true);
    const { ok, message } = await apiJson(`/api/admin/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    setSaving(false);
    if (ok) {
      showToast(
        nextActive ? "Customer account activated" : "Customer account deactivated"
      );
      load();
    } else {
      showToast(message || "Failed to update account status");
    }
  };

  return (
    <AdminShell
      title={data?.customer?.name || "Customer Details"}
      subtitle={data?.customer ? `${data.customer.email} · Joined ${formatDate(data.customer.createdAt)}` : "Loading customer profile..."}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <button
              type="button"
              disabled={saving}
              onClick={toggleAccountStatus}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold ${
                data.customer.isActive
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              }`}
            >
              <Power className="h-4 w-4" />
              {data.customer.isActive ? "Deactivate Account" : "Activate Account"}
            </button>
          )}
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-4 py-2 text-xs font-semibold text-[#26352B] hover:bg-[#F8F7F1]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Customers
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-10 text-center text-sm text-[#26352B]/65">
          Loading customer profile...
        </div>
      ) : !data ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center text-sm text-rose-700">
          Customer not found.
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
              <p className="text-xs text-[#26352B]/65">Total Orders</p>
              <p className="mt-1 text-2xl font-bold">{data.stats.orderCount}</p>
              <p className="mt-1 text-[11px] text-[#26352B]/55">
                Last order: {data.stats.lastOrderDate ? formatDate(data.stats.lastOrderDate) : "Never"}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
              <p className="text-xs text-[#26352B]/65">Lifetime Value (LTV)</p>
              <p className="mt-1 text-2xl font-bold text-[#285943]">
                {formatCurrency(data.stats.lifetimeValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
              <p className="text-xs text-[#26352B]/65">Average Order Value</p>
              <p className="mt-1 text-2xl font-bold">
                {formatCurrency(data.stats.avgOrderValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
              <p className="text-xs text-[#26352B]/65">Return Requests</p>
              <p className="mt-1 text-2xl font-bold">{data.stats.returnsCount}</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Profile & CRM Notes */}
            <div className="space-y-6 lg:col-span-4">
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-base font-bold">Contact &amp; Account</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      data.customer.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {data.customer.isActive ? "Active" : "Blocked"}
                  </span>
                </div>
                <div className="mt-4 space-y-2.5 text-xs">
                  <p className="flex items-center gap-2 text-[#26352B]/80">
                    <Mail className="h-3.5 w-3.5 text-[#285943]" />
                    {data.customer.email}
                  </p>
                  <p className="flex items-center gap-2 text-[#26352B]/80">
                    <Phone className="h-3.5 w-3.5 text-[#285943]" />
                    {data.customer.phone || "No phone provided"}
                  </p>
                  <p className="flex items-center gap-2 text-[#26352B]/80">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#285943]" />
                    Segment: <strong>{data.customer.segment}</strong>
                  </p>
                </div>

                <form onSubmit={saveProfile} className="mt-5 space-y-3 border-t border-[#E9DDC5] pt-4">
                  <div>
                    <label className="text-[11px] font-semibold text-[#26352B]/70">
                      Customer Segment
                    </label>
                    <select
                      value={segment}
                      onChange={(e) => setSegment(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs font-semibold outline-none"
                    >
                      <option value="NEW">NEW</option>
                      <option value="REGULAR">REGULAR</option>
                      <option value="VIP">VIP</option>
                      <option value="WHOLESALE">WHOLESALE</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#26352B]/70">
                      Internal CRM Notes
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="VIP preferences, wholesale terms, delivery notes..."
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-2.5 text-xs outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    Account Active (uncheck to suspend login)
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Saving..." : "Save CRM Details"}
                  </button>
                </form>
              </div>

              {/* Saved Addresses */}
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
                <h2 className="flex items-center gap-1.5 font-serif text-base font-bold">
                  <MapPin className="h-4 w-4 text-[#285943]" /> Saved Addresses
                </h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  {!data.customer.addresses?.length ? (
                    <p className="text-[#26352B]/60">No saved addresses.</p>
                  ) : (
                    data.customer.addresses.map((a, idx) => (
                      <div key={a._id || idx} className="rounded-xl bg-[#F8F7F1] p-3">
                        <p className="font-semibold text-[#26352B]">
                          {a.fullName} {a.label ? `(${a.label})` : ""}
                        </p>
                        <p className="mt-0.5 text-[#26352B]/75">
                          {a.line1}
                          {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} - {a.pincode}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#26352B]/60">Phone: {a.phone}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right: Orders & Returns */}
            <div className="space-y-6 lg:col-span-8">
              <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
                <div className="flex items-center justify-between border-b border-[#E9DDC5] px-5 py-3.5">
                  <h2 className="flex items-center gap-1.5 font-serif text-base font-bold">
                    <ShoppingBag className="h-4 w-4 text-[#285943]" /> Order History ({data.orders.length})
                  </h2>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F7F1] text-[#26352B]/70">
                    <tr>
                      <th className="px-4 py-3">Order #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Items</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DDC5]/70">
                    {data.orders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-[#26352B]/60">
                          No orders placed yet.
                        </td>
                      </tr>
                    ) : (
                      data.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-3 font-semibold text-[#285943]">
                            {o.orderNumber}
                          </td>
                          <td className="px-4 py-3 text-[#26352B]/65">
                            {formatDateTime(o.createdAt)}
                          </td>
                          <td className="px-4 py-3">
                            {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(", ")}
                          </td>
                          <td className="px-4 py-3">
                            {o.paymentMethod} ({o.paymentStatus})
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                                ORDER_STATUS_COLORS[o.status] || ""
                              }`}
                            >
                              {ORDER_STATUS_LABELS[o.status] || o.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-bold">
                            {formatCurrency(o.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <a
                              href={`/api/orders/${o.id}/invoice`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E9DDC5] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F8F7F1]"
                            >
                              <FileText className="h-3 w-3" /> GST
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {data.returns.length > 0 && (
                <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
                  <h2 className="font-serif text-base font-bold">
                    Return Requests ({data.returns.length})
                  </h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {data.returns.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F7F1] px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-semibold text-[#285943]">{r.orderNumber}</span>
                          <span className="ml-2 text-[#26352B]/80">{r.reason}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#E9DDC5] px-2.5 py-0.5 text-[10px] font-semibold">
                            {r.status}
                          </span>
                          <span className="font-bold">{formatCurrency(r.refundAmount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
