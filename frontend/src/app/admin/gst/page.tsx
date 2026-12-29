"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Receipt,
  Save,
  Search,
  Settings2,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";

interface GstConfig {
  legalName: string;
  gstin: string;
  originState: string;
  invoicePrefix: string;
  priceInclusive: boolean;
  shippingSacCode: string;
  shippingGstRate: number;
}

interface HsnRow {
  hsnCode: string;
  gstRate: number;
  description: string;
  qty: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

interface SlabRow {
  gstRate: number;
  itemsCount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

interface StateRow {
  state: string;
  supplyType: "Intra-State" | "Inter-State";
  ordersCount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

interface TaxInvoiceRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  shippingState: string;
  supplyType: "Intra-State" | "Inter-State";
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  totalAmount: number;
  paymentStatus: string;
  status: string;
}

interface ProductGstRow {
  id: string;
  name: string;
  categoryName: string;
  gstRate: number;
  hsnCode: string;
  status: string;
}

interface GstReportResponse {
  config: GstConfig;
  summary: {
    orderCount: number;
    taxableValue: number;
    totalGst: number;
    cgst: number;
    sgst: number;
    igst: number;
    grossInvoiceValue: number;
    zeroRatedValue: number;
  };
  hsnSummary: HsnRow[];
  slabSummary: SlabRow[];
  stateSummary: StateRow[];
  invoices: TaxInvoiceRow[];
  products: ProductGstRow[];
}

export default function AdminGstPage() {
  const { showToast } = useStore();
  const [data, setData] = useState<GstReportResponse | null>(null);
  const [tab, setTab] = useState<"hsn" | "invoices" | "products" | "settings">("hsn");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [slab, setSlab] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [invoiceQ, setInvoiceQ] = useState("");
  const [productQ, setProductQ] = useState("");

  const [configForm, setConfigForm] = useState<GstConfig>({
    legalName: "Aranya Organics Pvt. Ltd.",
    gstin: "27AABCA1234F1Z5",
    originState: "Maharashtra",
    invoicePrefix: "ARN-INV",
    priceInclusive: true,
    shippingSacCode: "996812",
    shippingGstRate: 18,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const [productEdits, setProductEdits] = useState<
    Record<string, { gstRate: number; hsnCode: string }>
  >({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (slab !== "") params.set("slab", slab);
    if (stateFilter) params.set("state", stateFilter);

    const { ok, data: resData } = await apiJson<GstReportResponse>(
      `/api/admin/gst?${params.toString()}`
    );
    if (!ok || !resData?.summary) return;
    setData(resData);
    if (resData.config) setConfigForm(resData.config);
    const edits: Record<string, { gstRate: number; hsnCode: string }> = {};
    for (const p of resData.products || []) {
      edits[p.id] = { gstRate: p.gstRate, hsnCode: p.hsnCode };
    }
    setProductEdits(edits);
  }, [from, to, slab, stateFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const exportHsnCsv = () => {
    if (!data) return;
    const rows = [
      ["HSN Code", "Description", "GST Rate (%)", "Qty", "Taxable Value", "CGST", "SGST", "IGST", "Total Tax"],
      ...data.hsnSummary.map((r) => [
        r.hsnCode,
        `"${r.description.replace(/"/g, '""')}"`,
        r.gstRate,
        r.qty,
        r.taxableValue,
        r.cgst,
        r.sgst,
        r.igst,
        r.totalTax,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-gstr1-hsn-summary.csv";
    a.click();
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    const { ok, message } = await apiJson("/api/admin/gst/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(configForm),
    });
    setSavingConfig(false);
    if (ok) {
      showToast("GST configuration saved");
      load();
    } else {
      showToast(message || "Failed to save GST configuration");
    }
  };

  const saveProductGst = async (productId: string) => {
    const edit = productEdits[productId];
    if (!edit) return;
    setSavingProductId(productId);
    const { ok, message } = await apiJson(`/api/admin/gst/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gstRate: Number(edit.gstRate),
        hsnCode: edit.hsnCode,
      }),
    });
    setSavingProductId(null);
    if (ok) {
      showToast("Product HSN & GST rate updated");
      load();
    } else {
      showToast(message || "Failed to update product GST");
    }
  };

  const filteredInvoices = (data?.invoices || []).filter((inv) => {
    if (!invoiceQ) return true;
    return `${inv.orderNumber} ${inv.customerName} ${inv.shippingState}`
      .toLowerCase()
      .includes(invoiceQ.toLowerCase());
  });

  const filteredProducts = (data?.products || []).filter((p) => {
    if (!productQ) return true;
    return `${p.name} ${p.categoryName} ${p.hsnCode}`
      .toLowerCase()
      .includes(productQ.toLowerCase());
  });

  return (
    <AdminShell
      title="Tax & GST Compliance"
      subtitle="GSTR-1 HSN summaries, CGST/SGST/IGST splits, product tax slabs & GSTIN settings"
      actions={
        <button
          onClick={exportHsnCsv}
          className="flex items-center gap-1.5 rounded-xl border border-[#285943] px-4 py-2 text-xs font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
        >
          <Download className="h-4 w-4" /> Export HSN CSV
        </button>
      }
    >
      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E9DDC5] bg-white p-4">
        <div className="flex items-center gap-2 text-xs text-[#26352B]/70">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs outline-none"
          />
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs outline-none"
          />
        </div>

        <select
          value={slab}
          onChange={(e) => setSlab(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs outline-none"
        >
          <option value="">All GST Slabs</option>
          <option value="0">0% (Exempt)</option>
          <option value="5">5% GST</option>
          <option value="12">12% GST</option>
          <option value="18">18% GST</option>
        </select>

        <input
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          placeholder="Filter by state (e.g. Maharashtra)"
          className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs outline-none"
        />

        {(from || to || slab || stateFilter) && (
          <button
            onClick={() => {
              setFrom("");
              setTo("");
              setSlab("");
              setStateFilter("");
            }}
            className="text-xs font-semibold text-[#285943] underline"
          >
            Reset
          </button>
        )}

        <div className="ml-auto flex items-center gap-2 rounded-xl bg-[#F8F7F1] px-3 py-1.5 text-xs text-[#26352B]/80">
          <Receipt className="h-3.5 w-3.5 text-[#285943]" />
          <span>
            GSTIN: <strong>{configForm.gstin}</strong> · Origin:{" "}
            <strong>{configForm.originState}</strong>
          </span>
        </div>
      </div>

      {/* KPIs */}
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
            <p className="text-xs text-[#26352B]/65">Taxable Value ({data.summary.orderCount} orders)</p>
            <p className="mt-1 text-2xl font-bold text-[#26352B]">
              {formatCurrency(data.summary.taxableValue)}
            </p>
            <p className="mt-1 text-[11px] text-[#26352B]/55">
              Gross Invoices: {formatCurrency(data.summary.grossInvoiceValue)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
            <p className="text-xs text-[#26352B]/65">Total GST Collected</p>
            <p className="mt-1 text-2xl font-bold text-[#285943]">
              {formatCurrency(data.summary.totalGst)}
            </p>
            <p className="mt-1 text-[11px] text-[#26352B]/55">
              0% Exempt Sales: {formatCurrency(data.summary.zeroRatedValue)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
            <p className="text-xs text-[#26352B]/65">CGST + SGST (Intra-State)</p>
            <p className="mt-1 text-2xl font-bold text-[#26352B]">
              {formatCurrency(data.summary.cgst + data.summary.sgst)}
            </p>
            <p className="mt-1 text-[11px] text-[#26352B]/55">
              CGST {formatCurrency(data.summary.cgst)} · SGST{" "}
              {formatCurrency(data.summary.sgst)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
            <p className="text-xs text-[#26352B]/65">IGST (Inter-State)</p>
            <p className="mt-1 text-2xl font-bold text-[#26352B]">
              {formatCurrency(data.summary.igst)}
            </p>
            <p className="mt-1 text-[11px] text-[#26352B]/55">
              Supplies outside {configForm.originState}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#E9DDC5] pb-3">
        {[
          { key: "hsn", label: "HSN & Slab Summary", icon: FileSpreadsheet },
          { key: "invoices", label: "Tax Invoices", icon: Receipt },
          { key: "products", label: "Product HSN & Rates", icon: CheckCircle2 },
          { key: "settings", label: "GST Settings", icon: Settings2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as typeof tab)}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#285943] text-white"
                  : "border border-[#E9DDC5] bg-white text-[#26352B] hover:bg-[#E9DDC5]/40"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: HSN & Slab Summary */}
      {tab === "hsn" && data && (
        <div className="mt-6 space-y-6">
          <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
            <div className="border-b border-[#E9DDC5] px-5 py-3.5">
              <h2 className="font-serif text-base font-bold">
                HSN-Wise Summary (GSTR-1 Table 12)
              </h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F1] text-[#26352B]/70">
                <tr>
                  <th className="px-4 py-3">HSN Code</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Rate</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Taxable Value</th>
                  <th className="px-4 py-3">CGST</th>
                  <th className="px-4 py-3">SGST</th>
                  <th className="px-4 py-3">IGST</th>
                  <th className="px-4 py-3">Total Tax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DDC5]/70">
                {data.hsnSummary.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center text-[#26352B]/60">
                      No taxable transactions in this filter range.
                    </td>
                  </tr>
                ) : (
                  data.hsnSummary.map((r) => (
                    <tr key={`${r.hsnCode}-${r.gstRate}`}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#285943]">
                        {r.hsnCode}
                      </td>
                      <td className="px-4 py-3 font-medium">{r.description}</td>
                      <td className="px-4 py-3">{r.gstRate}%</td>
                      <td className="px-4 py-3">{r.qty}</td>
                      <td className="px-4 py-3">{formatCurrency(r.taxableValue)}</td>
                      <td className="px-4 py-3">{formatCurrency(r.cgst)}</td>
                      <td className="px-4 py-3">{formatCurrency(r.sgst)}</td>
                      <td className="px-4 py-3">{formatCurrency(r.igst)}</td>
                      <td className="px-4 py-3 font-semibold text-[#285943]">
                        {formatCurrency(r.totalTax)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Rate Slab Breakdown */}
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <h3 className="font-serif text-base font-bold">GST Rate Slab Breakdown</h3>
              <div className="mt-4 space-y-2.5 text-xs">
                {data.slabSummary.length === 0 ? (
                  <p className="text-[#26352B]/60">No slab data available.</p>
                ) : (
                  data.slabSummary.map((s) => (
                    <div
                      key={s.gstRate}
                      className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-bold text-[#285943]">{s.gstRate}% GST</span>
                        <span className="ml-2 text-[#26352B]/60">
                          ({s.itemsCount} units · Taxable {formatCurrency(s.taxableValue)})
                        </span>
                      </div>
                      <span className="font-semibold">{formatCurrency(s.totalTax)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Place of Supply */}
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <h3 className="font-serif text-base font-bold">Place of Supply (State-Wise)</h3>
              <div className="mt-4 space-y-2.5 text-xs">
                {data.stateSummary.length === 0 ? (
                  <p className="text-[#26352B]/60">No state supply data available.</p>
                ) : (
                  data.stateSummary.map((st) => (
                    <div
                      key={st.state}
                      className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-semibold">{st.state}</span>
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            st.supplyType === "Intra-State"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {st.supplyType}
                        </span>
                        <span className="ml-2 text-[#26352B]/60">
                          ({st.ordersCount} orders)
                        </span>
                      </div>
                      <span className="font-semibold text-[#285943]">
                        {formatCurrency(st.totalTax)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Tax Invoices */}
      {tab === "invoices" && data && (
        <div className="mt-6 rounded-2xl border border-[#E9DDC5] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DDC5] px-5 py-3.5">
            <h2 className="font-serif text-base font-bold">Order Tax Invoices</h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#26352B]/45" />
              <input
                value={invoiceQ}
                onChange={(e) => setInvoiceQ(e.target.value)}
                placeholder="Search order #, customer, state..."
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-1.5 pl-8 pr-3 text-xs outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F1] text-[#26352B]/70">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">State / Supply</th>
                  <th className="px-4 py-3">Taxable</th>
                  <th className="px-4 py-3">CGST</th>
                  <th className="px-4 py-3">SGST</th>
                  <th className="px-4 py-3">IGST</th>
                  <th className="px-4 py-3">Total GST</th>
                  <th className="px-4 py-3">Invoice Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DDC5]/70">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-6 text-center text-[#26352B]/60">
                      No matching invoices found.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 font-semibold text-[#285943]">
                        {inv.orderNumber}
                      </td>
                      <td className="px-4 py-3 text-[#26352B]/70">
                        {formatDate(inv.createdAt)}
                      </td>
                      <td className="px-4 py-3">{inv.customerName}</td>
                      <td className="px-4 py-3">
                        {inv.shippingState}{" "}
                        <span className="text-[10px] text-[#26352B]/55">
                          ({inv.supplyType})
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatCurrency(inv.taxableValue)}</td>
                      <td className="px-4 py-3">{formatCurrency(inv.cgst)}</td>
                      <td className="px-4 py-3">{formatCurrency(inv.sgst)}</td>
                      <td className="px-4 py-3">{formatCurrency(inv.igst)}</td>
                      <td className="px-4 py-3 font-semibold text-[#285943]">
                        {formatCurrency(inv.totalGst)}
                      </td>
                      <td className="px-4 py-3 font-bold">
                        {formatCurrency(inv.totalAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Product HSN & GST Rates */}
      {tab === "products" && data && (
        <div className="mt-6 rounded-2xl border border-[#E9DDC5] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DDC5] px-5 py-3.5">
            <div>
              <h2 className="font-serif text-base font-bold">
                Product HSN Codes & GST Slabs
              </h2>
              <p className="text-xs text-[#26352B]/65">
                Update HSN codes and GST % directly for each catalog item
              </p>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#26352B]/45" />
              <input
                value={productQ}
                onChange={(e) => setProductQ(e.target.value)}
                placeholder="Search product or HSN..."
                className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-1.5 pl-8 pr-3 text-xs outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F1] text-[#26352B]/70">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">HSN Code</th>
                  <th className="px-4 py-3">GST Rate (%)</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DDC5]/70">
                {filteredProducts.map((p) => {
                  const edit = productEdits[p.id] || {
                    gstRate: p.gstRate,
                    hsnCode: p.hsnCode,
                  };
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-medium">{p.name}</td>
                      <td className="px-4 py-3 text-[#26352B]/70">{p.categoryName}</td>
                      <td className="px-4 py-3">
                        <input
                          value={edit.hsnCode}
                          onChange={(e) =>
                            setProductEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, hsnCode: e.target.value },
                            }))
                          }
                          className="w-28 rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 font-mono text-xs outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={edit.gstRate}
                          onChange={(e) =>
                            setProductEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, gstRate: Number(e.target.value) },
                            }))
                          }
                          className="rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-2.5 py-1.5 text-xs outline-none"
                        >
                          <option value={0}>0% (Exempt)</option>
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                          <option value={28}>28%</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          disabled={savingProductId === p.id}
                          onClick={() => saveProductGst(p.id)}
                          className="flex items-center gap-1 rounded-lg bg-[#285943] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e4634] disabled:opacity-60"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {savingProductId === p.id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: GST Settings */}
      {tab === "settings" && (
        <form
          onSubmit={saveConfig}
          className="mt-6 max-w-3xl rounded-2xl border border-[#E9DDC5] bg-white p-6"
        >
          <h2 className="font-serif text-lg font-bold">
            Business Tax & GST Configuration
          </h2>
          <p className="mt-1 text-xs text-[#26352B]/65">
            Controls GSTIN metadata, Intra-State vs Inter-State tax split, and invoice numbering.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Registered Legal Name</label>
              <input
                value={configForm.legalName}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, legalName: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium">GSTIN (15-character)</label>
              <input
                value={configForm.gstin}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, gstin: e.target.value.toUpperCase() }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium">Origin State (Place of Business)</label>
              <input
                value={configForm.originState}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, originState: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium">Tax Invoice Prefix</label>
              <input
                value={configForm.invoicePrefix}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, invoicePrefix: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium">Shipping SAC Code</label>
              <input
                value={configForm.shippingSacCode}
                onChange={(e) =>
                  setConfigForm((c) => ({ ...c, shippingSacCode: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium">Shipping GST Rate (%)</label>
              <select
                value={configForm.shippingGstRate}
                onChange={(e) =>
                  setConfigForm((c) => ({
                    ...c,
                    shippingGstRate: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
              >
                <option value={0}>0%</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
              </select>
            </div>
          </div>

          <label className="mt-4 flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={configForm.priceInclusive}
              onChange={(e) =>
                setConfigForm((c) => ({ ...c, priceInclusive: e.target.checked }))
              }
            />
            Product selling prices are GST-inclusive (back-calculate CGST/SGST/IGST from MRP/selling price)
          </label>

          <button
            type="submit"
            disabled={savingConfig}
            className="btn-primary mt-5 flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingConfig ? "Saving..." : "Save GST Settings"}
          </button>
        </form>
      )}
    </AdminShell>
  );
}
