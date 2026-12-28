"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle, Plus, Search, Truck } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency, formatDate } from "@/lib/format";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";

interface Supplier {
  id: string;
  name: string;
  contactName?: string;
  phone: string;
  gstin?: string;
  city?: string;
  state?: string;
  paymentTerms?: string;
}

interface PO {
  id: string;
  poNumber: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  supplier: { name: string };
  items: {
    quantityOrdered: number;
    productName?: string;
    variantName?: string;
    variant?: { sku: string; name: string; product: { name: string } };
  }[];
}

export default function AdminSuppliersPage() {
  const { showToast } = useStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pos, setPos] = useState<PO[]>([]);
  const [variants, setVariants] = useState<{ id: string; name: string; sku: string; costPrice: number; product: { name: string } }[]>([]);
  const [supQ, setSupQ] = useState("");
  const [poQ, setPoQ] = useState("");
  const [poStatus, setPoStatus] = useState("");
  const [showSupModal, setShowSupModal] = useState(false);
  const [showPoModal, setShowPoModal] = useState(false);

  const [supForm, setSupForm] = useState({ name: "", contactName: "", phone: "", gstin: "", city: "", state: "" });
  const [poForm, setPoForm] = useState({ supplierId: "", variantId: "", quantityOrdered: 30, unitCost: 300, notes: "" });

  const load = () => {
    apiJson<{
      suppliers?: Supplier[];
      purchaseOrders?: PO[];
      variants?: { id: string; name: string; sku: string; costPrice: number; product: { name: string } }[];
    }>("/api/admin/suppliers").then(({ ok, data }) => {
      if (!ok) return;
      setSuppliers(data.suppliers || []);
      setPos(data.purchaseOrders || []);
      setVariants(data.variants || []);
      const firstSup = data.suppliers?.[0];
      const firstVar = data.variants?.[0];
      if (firstSup && !poForm.supplierId)
        setPoForm((f) => ({ ...f, supplierId: firstSup.id }));
      if (firstVar && !poForm.variantId)
        setPoForm((f) => ({ ...f, variantId: firstVar.id }));
    });
  };

  useEffect(() => {
    load();
  }, []);

  const createSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message } = await apiJson("/api/admin/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "SUPPLIER", ...supForm }),
    });
    if (ok) {
      showToast("Supplier added");
      setShowSupModal(false);
      load();
    } else showToast(message);
  };

  const createPO = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedVar = variants.find((v) => v.id === poForm.variantId);
    const { ok, message } = await apiJson("/api/admin/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: poForm.supplierId,
        notes: poForm.notes,
        items: [
          {
            variantId: poForm.variantId,
            sku: selectedVar?.sku,
            quantityOrdered: poForm.quantityOrdered,
            unitCost: poForm.unitCost,
          },
        ],
      }),
    });
    if (ok) {
      showToast("Purchase Order created");
      setShowPoModal(false);
      load();
    } else showToast(message);
  };

  const receivePO = async (id: string) => {
    const { ok, message } = await apiJson(`/api/admin/purchase-orders/${id}/receive`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchaseOrderId: id, action: "RECEIVE_ALL" }),
    });
    if (ok) {
      showToast("PO received into inventory batches!");
      load();
    } else showToast(message);
  };

  const filteredSuppliers = suppliers.filter((s) =>
    !supQ || `${s.name} ${s.contactName || ""} ${s.gstin || ""} ${s.city || ""}`.toLowerCase().includes(supQ.toLowerCase())
  );
  const filteredPos = pos.filter((po) => {
    if (poStatus && po.status !== poStatus) return false;
    if (poQ && !`${po.poNumber} ${po.supplier?.name || ""}`.toLowerCase().includes(poQ.toLowerCase())) return false;
    return true;
  });

  return (
    <AdminShell
      title="Purchase & Supplier Management"
      subtitle="Manage organic farm cooperatives, GSTINs, Purchase Orders, and Goods Receipt (GRN)"
      actions={
        <div className="flex gap-2">
          <button onClick={() => setShowSupModal(true)} className="rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold">
            + Add Supplier
          </button>
          <button onClick={() => setShowPoModal(true)} className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold">
            <Plus className="h-4 w-4" /> Create Purchase Order
          </button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
            <Truck className="h-5 w-5 text-[#285943]" /> Organic Suppliers ({filteredSuppliers.length})
          </h2>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#26352B]/45" />
            <input
              value={supQ}
              onChange={(e) => setSupQ(e.target.value)}
              placeholder="Search supplier, GSTIN, city..."
              className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-1.5 pl-8 pr-3 text-xs outline-none"
            />
          </div>
          <div className="mt-4 space-y-3">
            {filteredSuppliers.map((s) => (
              <div key={s.id} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3.5 text-xs">
                <p className="font-bold text-[#26352B]">{s.name}</p>
                <p className="text-[#26352B]/70">{s.contactName} · {s.phone}</p>
                <p className="mt-1 text-[11px] text-[#285943]">GSTIN: {s.gstin || "N/A"} · {s.city}, {s.state} · {s.paymentTerms}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-bold">Purchase Orders ({filteredPos.length})</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={poQ}
                onChange={(e) => setPoQ(e.target.value)}
                placeholder="Search PO # or supplier..."
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs outline-none"
              />
              <select
                value={poStatus}
                onChange={(e) => setPoStatus(e.target.value)}
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="">All PO Status</option>
                <option value="ORDERED">ORDERED</option>
                <option value="RECEIVED">RECEIVED</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {filteredPos.map((po) => (
              <div key={po.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9DDC5] p-4 text-xs">
                <div>
                  <p className="font-bold text-[#285943]">{po.poNumber} · {po.supplier.name}</p>
                  <p className="text-[#26352B]/70">
                    {formatDate(po.createdAt)} ·{" "}
                    {(po.items || [])
                      .map(
                        (i) =>
                          `${i.variant?.product?.name || i.productName || "Item"} (${i.quantityOrdered})`
                      )
                      .join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">{formatCurrency(po.totalAmount)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${po.status === "RECEIVED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                    {po.status}
                  </span>
                  {po.status !== "RECEIVED" && (
                    <button
                      onClick={() => receivePO(po.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#285943] px-3 py-1.5 font-semibold text-white"
                    >
                      <CheckCircle className="h-3.5 w-3.5" /> Receive Stock
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showSupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={createSupplier} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6">
            <h3 className="font-serif text-lg font-bold">Add Supplier</h3>
            <input required placeholder="Supplier / Cooperative Name" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            <input placeholder="Contact Person" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            <input required placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            <input placeholder="GSTIN" value={supForm.gstin} onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="City" value={supForm.city} onChange={(e) => setSupForm({ ...supForm, city: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <input placeholder="State" value={supForm.state} onChange={(e) => setSupForm({ ...supForm, state: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowSupModal(false)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {showPoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={createPO} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6">
            <h3 className="font-serif text-lg font-bold">Create Purchase Order</h3>
            <select value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={poForm.variantId} onChange={(e) => setPoForm({ ...poForm, variantId: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs">
              {variants.map((v) => <option key={v.id} value={v.id}>{v.product.name} ({v.name})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" placeholder="Qty" value={poForm.quantityOrdered} onChange={(e) => setPoForm({ ...poForm, quantityOrdered: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <input type="number" placeholder="Unit Cost" value={poForm.unitCost} onChange={(e) => setPoForm({ ...poForm, unitCost: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            </div>
            <input placeholder="Notes" value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPoModal(false)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Create PO</button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
