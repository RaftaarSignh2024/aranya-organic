"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowDownUp, Boxes, Download, PlusCircle, Search } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";

interface VariantStock {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  stock: number;
  minStockLevel: number;
  costPrice: number;
  sellingPrice: number;
  productName?: string;
  product?: { name: string; category?: { name: string } };
}

interface MovementRow {
  id: string;
  type: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  sku?: string;
  createdAt: string;
  variant: { sku: string; name: string; product: { name: string } };
}

interface BatchRow {
  id: string;
  batchNumber: string;
  remainingQty: number;
  expiresAt?: string | null;
  sku?: string;
  variant: { sku: string; name: string; product: { name: string } };
}

export default function AdminInventoryPage() {
  const { showToast } = useStore();
  const [variants, setVariants] = useState<VariantStock[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [summary, setSummary] = useState({
    totalSkus: 0,
    totalUnits: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalValuation: 0,
  });

  const [q, setQ] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [moveTypeFilter, setMoveTypeFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveForm, setMoveForm] = useState({
    variantId: "",
    sku: "",
    type: "INWARD",
    quantity: 20,
    batchNumber: "",
    expiresAt: "",
    reason: "",
    authorizeNegative: false,
  });

  const load = () => {
    fetch("/api/admin/inventory", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{
          variants?: VariantStock[];
          movements?: MovementRow[];
          batches?: BatchRow[];
          summary?: typeof summary;
        }>(raw);
        const list: VariantStock[] = d.variants || [];
        setVariants(list);
        setMovements(d.movements || []);
        setBatches(d.batches || []);
        if (d.summary) setSummary(d.summary);
        if (!moveForm.variantId && list[0]) {
          setMoveForm((f) => ({ ...f, variantId: list[0].id, sku: list[0].sku }));
        }
      });
  };

  useEffect(() => {
    load();
  }, []);

  const filteredVariants = variants.filter((v) => {
    const name = v.product?.name || v.productName || "";
    if (q && !`${name} ${v.sku} ${v.name}`.toLowerCase().includes(q.toLowerCase())) {
      return false;
    }
    if (stockFilter === "OUT" && v.stock > 0) return false;
    if (stockFilter === "LOW" && !(v.stock > 0 && v.stock <= v.minStockLevel)) return false;
    if (stockFilter === "HEALTHY" && v.stock <= v.minStockLevel) return false;
    return true;
  });

  const filteredMovements = moveTypeFilter
    ? movements.filter((m) => m.type === moveTypeFilter)
    : movements;

  const filteredBatches = batches.filter((b) => {
    if (!batchFilter) return true;
    if (!b.expiresAt) return false;
    const daysLeft = (new Date(b.expiresAt).getTime() - Date.now()) / 86400000;
    if (batchFilter === "EXPIRED") return daysLeft < 0;
    if (batchFilter === "SOON") return daysLeft >= 0 && daysLeft <= 90;
    return true;
  });

  const exportCsv = () => {
    const rows = [
      ["Product", "Variant", "SKU", "Stock", "MinLevel", "CostPrice", "Valuation"],
      ...filteredVariants.map((v) => [
        `"${v.product?.name || v.productName || ""}"`,
        `"${v.name}"`,
        v.sku,
        v.stock,
        v.minStockLevel,
        v.costPrice,
        Math.max(0, v.stock) * v.costPrice,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-inventory-valuation.csv";
    a.click();
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message, data } = await apiJson<{ previousStock: number; newStock: number }>(
      "/api/admin/inventory/movements",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(moveForm),
      }
    );
    if (!ok) {
      showToast(message || "Stock movement rejected");
    } else {
      showToast(`Stock updated: ${data.previousStock} → ${data.newStock}`);
      setShowMoveModal(false);
      load();
    }
  };

  return (
    <AdminShell
      title="Inventory & Batch Management"
      subtitle="Real-time variant stock, batch expiry tracking, stock valuation, and audit trail"
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
          >
            <Download className="h-4 w-4" /> Export Valuation CSV
          </button>
          <button
            onClick={() => setShowMoveModal(true)}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <PlusCircle className="h-4 w-4" /> Record Stock Movement
          </button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Active SKUs</p>
          <p className="mt-1 text-xl font-bold text-[#26352B]">{summary.totalSkus}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Total Units in Stock</p>
          <p className="mt-1 text-xl font-bold text-[#285943]">{summary.totalUnits}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Stock Valuation (Cost)</p>
          <p className="mt-1 text-xl font-bold text-[#285943]">{formatCurrency(summary.totalValuation)}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Low Stock Alerts</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{summary.lowStockCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Out of Stock</p>
          <p className="mt-1 text-xl font-bold text-rose-600">{summary.outOfStockCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search SKU, product, or variant..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-sm outline-none"
          />
        </div>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Stock Status</option>
          <option value="HEALTHY">Healthy</option>
          <option value="LOW">Low Stock</option>
          <option value="OUT">Out of Stock</option>
        </select>
      </div>

      {/* Variant Stock Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <div className="border-b border-[#E9DDC5] px-5 py-3.5">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
            <Boxes className="h-5 w-5 text-[#285943]" /> Variant-Wise Stock Levels
          </h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="p-3.5">Product &amp; Variant</th>
              <th className="p-3.5">SKU / Barcode</th>
              <th className="p-3.5">Current Stock</th>
              <th className="p-3.5">Min Level</th>
              <th className="p-3.5">Valuation</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/60">
            {filteredVariants.map((v) => (
              <tr key={v.id} className="hover:bg-[#F8F7F1]/50">
                <td className="p-3.5">
                  <p className="font-semibold">{v.product?.name || v.productName}</p>
                  <p className="text-[11px] text-[#26352B]/60">{v.name}</p>
                </td>
                <td className="p-3.5 font-mono text-[11px]">
                  {v.sku}
                  <div className="text-[#26352B]/50">{v.barcode}</div>
                </td>
                <td className="p-3.5 text-sm font-bold">{v.stock}</td>
                <td className="p-3.5">{v.minStockLevel}</td>
                <td className="p-3.5">{formatCurrency(Math.max(0, v.stock) * v.costPrice)}</td>
                <td className="p-3.5">
                  {v.stock <= 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                      <AlertTriangle className="h-3 w-3" /> Out of Stock
                    </span>
                  ) : v.stock <= v.minStockLevel ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      Low Stock
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      Healthy
                    </span>
                  )}
                </td>
                <td className="p-3.5 text-right">
                  <button
                    onClick={() => {
                      setMoveForm((f) => ({ ...f, variantId: v.id, sku: v.sku }));
                      setShowMoveModal(true);
                    }}
                    className="rounded-lg border border-[#285943]/30 px-2.5 py-1 text-[11px] font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
                  >
                    Adjust
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Trail & Batches */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9DDC5] px-5 py-3.5">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
              <ArrowDownUp className="h-5 w-5 text-[#285943]" /> Movement Audit Trail
            </h2>
            <select
              value={moveTypeFilter}
              onChange={(e) => setMoveTypeFilter(e.target.value)}
              className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1 text-xs font-semibold"
            >
              <option value="">All Types</option>
              <option value="INWARD">INWARD</option>
              <option value="OUTWARD">OUTWARD</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
              <option value="DAMAGED">DAMAGED</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="RETURN">RETURN</option>
            </select>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F1] text-[#26352B]/70">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">SKU</th>
                <th className="p-3">Type</th>
                <th className="p-3">Change</th>
                <th className="p-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DDC5]/60">
              {filteredMovements.slice(0, 20).map((m) => (
                <tr key={m.id}>
                  <td className="p-3 text-[11px] text-[#26352B]/65">{formatDateTime(m.createdAt)}</td>
                  <td className="p-3 font-mono text-[11px]">{m.sku || m.variant?.sku}</td>
                  <td className="p-3 font-semibold">{m.type}</td>
                  <td className="p-3">
                    <span className={m.quantity >= 0 ? "font-bold text-emerald-700" : "font-bold text-rose-600"}>
                      {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                    </span>{" "}
                    <span className="text-[#26352B]/55">({m.previousStock}→{m.newStock})</span>
                  </td>
                  <td className="p-3 text-[#26352B]/75">{m.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E9DDC5] px-5 py-3.5">
            <h2 className="font-serif text-lg font-bold">Active Batches &amp; Expiry</h2>
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1 text-xs font-semibold"
            >
              <option value="">All Batches</option>
              <option value="SOON">Expiring ≤ 90d</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
          <div className="divide-y divide-[#E9DDC5]/60 p-4">
            {filteredBatches.slice(0, 12).map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-mono font-bold text-[#285943]">{b.batchNumber}</p>
                  <p className="text-[11px] text-[#26352B]/70">{b.sku || b.variant?.sku}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{b.remainingQty} units</p>
                  <p className="text-[11px] text-[#26352B]/60">
                    Exp: {b.expiresAt ? formatDate(b.expiresAt) : "N/A"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showMoveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={submitMovement} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold">Record Stock Movement</h2>
            <select
              value={moveForm.sku}
              onChange={(e) => {
                const v = variants.find((x) => x.sku === e.target.value);
                setMoveForm({ ...moveForm, sku: e.target.value, variantId: v?.id || "" });
              }}
              className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.sku}>
                  {v.product?.name || v.productName} ({v.name}) — Stock: {v.stock}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={moveForm.type}
                onChange={(e) => setMoveForm({ ...moveForm, type: e.target.value })}
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
              >
                <option value="INWARD">Stock Inward (+)</option>
                <option value="OUTWARD">Stock Outward (-)</option>
                <option value="ADJUSTMENT">Adjustment (+/-)</option>
                <option value="DAMAGED">Damaged (-)</option>
                <option value="EXPIRED">Expired (-)</option>
              </select>
              <input
                type="number"
                required
                value={moveForm.quantity}
                onChange={(e) => setMoveForm({ ...moveForm, quantity: Number(e.target.value) })}
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Batch # (optional)"
                value={moveForm.batchNumber}
                onChange={(e) => setMoveForm({ ...moveForm, batchNumber: e.target.value })}
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={moveForm.expiresAt}
                onChange={(e) => setMoveForm({ ...moveForm, expiresAt: e.target.value })}
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              placeholder="Audit reason (e.g. Harvest batch received)"
              value={moveForm.reason}
              onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })}
              className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-amber-800">
              <input
                type="checkbox"
                checked={moveForm.authorizeNegative}
                onChange={(e) => setMoveForm({ ...moveForm, authorizeNegative: e.target.checked })}
              />
              Explicitly authorize negative inventory (if applicable)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowMoveModal(false)} className="rounded-xl border border-[#E9DDC5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold">Save Movement</button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
