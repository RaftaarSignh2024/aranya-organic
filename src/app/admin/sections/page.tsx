"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Layers,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";
import {
  BUILTIN_SECTION_KEYS,
  DEFAULT_HOMEPAGE_SECTIONS,
  type SectionConfig,
} from "@/lib/sections";
import { DEFAULT_RETURN_POLICY, type ReturnPolicyData } from "@/lib/policy";
import { formatCurrency } from "@/lib/format";

interface ProductOption {
  id: string;
  name: string;
  category?: { name: string };
  images?: { url: string }[];
  variants: { sellingPrice: number }[];
}

const SECTION_META: Record<string, { badge: string; desc: string }> = {
  categories: { badge: "Category Grid", desc: "Displays your organic product categories" },
  bestsellers: { badge: "4-Col Grid", desc: "Highlights top-converting customer favorites" },
  newArrivals: { badge: "4-Col Grid", desc: "Showcases fresh seasonal harvests" },
  featured: { badge: "4-Col Grid", desc: "Curated flagship organic products" },
};

export default function AdminSectionsPage() {
  const { showToast } = useStore();
  const [activeTab, setActiveTab] = useState<"sections" | "policy">("sections");
  const [activeKey, setActiveKey] = useState<string>("bestsellers");

  const [sections, setSections] = useState<SectionConfig[]>(DEFAULT_HOMEPAGE_SECTIONS);
  const [policy, setPolicy] = useState<ReturnPolicyData>(DEFAULT_RETURN_POLICY);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [prodSearch, setProdSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/sections", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ sections?: SectionConfig[] }>(raw);
        if (d.sections?.length) setSections(d.sections);
      });

    fetch("/api/admin/return-policy", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ policy?: ReturnPolicyData }>(raw);
        if (d.policy) setPolicy(d.policy);
      });

    fetch("/api/admin/products?status=PUBLISHED", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ products?: ProductOption[] }>(raw);
        setProducts(d.products || []);
      });
  }, []);

  const updateSection = (key: SectionConfig["key"], patch: Partial<SectionConfig>) => {
    setSections((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const toggleProduct = (key: SectionConfig["key"], productId: string) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.key !== key) return s;
        const exists = s.productIds.includes(productId);
        return {
          ...s,
          productIds: exists
            ? s.productIds.filter((id) => id !== productId)
            : [...s.productIds, productId],
        };
      })
    );
  };

  const saveAll = async () => {
    setSaving(true);
    const { ok, message } = await apiJson("/api/admin/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sections }),
    });
    setSaving(false);
    showToast(ok ? message || "Homepage sections saved!" : message || "Failed to save");
  };

  const savePolicy = async () => {
    setSavingPolicy(true);
    const { ok, message } = await apiJson("/api/admin/return-policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policy }),
    });
    setSavingPolicy(false);
    showToast(ok ? message || "Return Policy saved!" : message || "Failed to save policy");
  };

  const addCustomSection = () => {
    const newKey = `custom-${Date.now().toString(36)}`;
    const newSec: SectionConfig = {
      key: newKey,
      eyebrow: "Curated Collection",
      title: "New Organic Showcase",
      visible: true,
      productIds: [],
    };
    setSections((prev) => [...prev, newSec]);
    setActiveKey(newKey);
    showToast("New section added — pick products & click Publish Sections");
  };

  const removeCustomSection = (key: string) => {
    const remaining = sections.filter((s) => s.key !== key);
    setSections(remaining);
    if (activeKey === key && remaining[0]) setActiveKey(remaining[0].key);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSections(copy);
  };

  const activeSec = sections.find((s) => s.key === activeKey) || sections[0];
  const filteredProducts = products.filter(
    (p) =>
      !prodSearch ||
      p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
      (p.category?.name || "").toLowerCase().includes(prodSearch.toLowerCase())
  );

  const storefrontUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <AdminShell
      title="Storefront CMS"
      subtitle="Manage homepage section titles, curated products, and storefront policies"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={activeTab === "sections" ? storefrontUrl : `${storefrontUrl}/return-policy`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold text-[#26352B] hover:bg-[#F8F7F1]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Preview Live
          </a>
          {activeTab === "sections" ? (
            <button
              onClick={saveAll}
              disabled={saving}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Publish Sections"}
            </button>
          ) : (
            <button
              onClick={savePolicy}
              disabled={savingPolicy}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Save className="h-4 w-4" /> {savingPolicy ? "Saving..." : "Publish Policy"}
            </button>
          )}
        </div>
      }
    >
      {/* Mode Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-2xl border border-[#E9DDC5] bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("sections")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "sections"
                ? "bg-[#285943] text-white shadow-xs"
                : "text-[#26352B]/75 hover:text-[#26352B]"
            }`}
          >
            <LayoutTemplate className="h-4 w-4" /> Homepage Sections ({sections.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("policy")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "policy"
                ? "bg-[#285943] text-white shadow-xs"
                : "text-[#26352B]/75 hover:text-[#26352B]"
            }`}
          >
            <FileText className="h-4 w-4" /> Return &amp; Refund Policy
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#26352B]/65">
          <Sparkles className="h-3.5 w-3.5 text-[#6B9B65]" />
          Changes reflect immediately on your live storefront after publishing
        </div>
      </div>

      {activeTab === "sections" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Section Selector Rail */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#26352B]/55">
                Homepage Sections ({sections.length})
              </p>
              <button
                type="button"
                onClick={addCustomSection}
                className="inline-flex items-center gap-1 rounded-lg bg-[#285943] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1f4735]"
              >
                <Plus className="h-3 w-3" /> Add Section
              </button>
            </div>
            {sections.map((sec, idx) => {
              const selected = sec.key === activeKey;
              const meta = SECTION_META[sec.key] || {
                badge: "Custom Grid",
                desc: "Admin-created product showcase",
              };
              const isCustom = !BUILTIN_SECTION_KEYS.includes(
                sec.key as (typeof BUILTIN_SECTION_KEYS)[number]
              );
              return (
                <div
                  key={sec.key}
                  onClick={() => setActiveKey(sec.key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setActiveKey(sec.key)}
                  className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-[#285943] bg-white shadow-sm ring-1 ring-[#285943]"
                      : "border-[#E9DDC5] bg-white/75 hover:border-[#6B9B65] hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F8F7F1] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#285943]">
                      {meta.badge}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(idx, -1);
                        }}
                        disabled={idx === 0}
                        className="rounded p-1 text-[#26352B]/50 hover:bg-[#F8F7F1] disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(idx, 1);
                        }}
                        disabled={idx === sections.length - 1}
                        className="rounded p-1 text-[#26352B]/50 hover:bg-[#F8F7F1] disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeCustomSection(sec.key);
                          }}
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                          title="Delete Custom Section"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                      <span
                        className={`ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sec.visible
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-700"
                        }`}
                      >
                        {sec.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {sec.visible ? "Live" : "Hidden"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm font-bold text-[#26352B]">{sec.title}</p>
                  <p className="mt-0.5 text-xs text-[#6B9B65]">{sec.eyebrow}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E9DDC5]/60 pt-2 text-[11px] text-[#26352B]/65">
                    <span>{meta.desc}</span>
                    {sec.key !== "categories" && (
                      <span className="shrink-0 font-semibold text-[#285943]">
                        {sec.productIds.length > 0 ? `${sec.productIds.length} pinned` : isCustom ? "0 selected" : "Auto"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Active Section Workspace */}
          {activeSec && (
            <div className="space-y-5 lg:col-span-8">
              {/* Live Storefront Heading Preview */}
              <div className="rounded-2xl border border-[#E9DDC5] bg-[#F8F7F1] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#26352B]/45">
                    Live Storefront Heading Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSection(activeSec.key, { visible: !activeSec.visible })}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      activeSec.visible
                        ? "bg-[#285943] text-white"
                        : "bg-stone-300 text-stone-800"
                    }`}
                  >
                    {activeSec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {activeSec.visible ? "Section Visible" : "Section Hidden"}
                  </button>
                </div>
                <div className="mt-3 rounded-xl border border-[#E9DDC5] bg-white p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6B9B65]">
                    {activeSec.eyebrow || "Eyebrow"}
                  </p>
                  <h3 className="mt-1 text-2xl font-bold text-[#26352B]">
                    {activeSec.title || "Section Title"}
                  </h3>
                </div>
              </div>

              {/* Section Metadata Form */}
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#26352B]">
                  <Layers className="h-4 w-4 text-[#285943]" /> Section Copy &amp; Display
                </h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#26352B]/80">Eyebrow Label</label>
                    <input
                      value={activeSec.eyebrow}
                      onChange={(e) => updateSection(activeSec.key, { eyebrow: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#26352B]/80">Section Title</label>
                    <input
                      value={activeSec.title}
                      onChange={(e) => updateSection(activeSec.key, { title: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#285943]"
                    />
                  </div>
                </div>
              </div>

              {/* Product Picker */}
              {activeSec.key !== "categories" && (
                <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#26352B]">
                        Curated Products (
                        {activeSec.productIds.length > 0
                          ? `${activeSec.productIds.length} pinned`
                          : "Auto-filled from product flags"}
                        )
                      </h3>
                      <p className="text-xs text-[#26352B]/60">
                        Click products below to pin them to this section in exact order.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeSec.productIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => updateSection(activeSec.key, { productIds: [] })}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <RotateCcw className="h-3 w-3" /> Reset to Auto
                        </button>
                      )}
                      <div className="relative w-48">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#26352B]/45" />
                        <input
                          value={prodSearch}
                          onChange={(e) => setProdSearch(e.target.value)}
                          placeholder="Filter products..."
                          className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#285943]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {filteredProducts.map((p) => {
                      const orderIndex = activeSec.productIds.indexOf(p.id);
                      const checked = orderIndex >= 0;
                      return (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => toggleProduct(activeSec.key, p.id)}
                          className={`flex items-center gap-3 rounded-xl border p-3 text-left text-xs transition ${
                            checked
                              ? "border-[#285943] bg-[#285943]/8 ring-1 ring-[#285943]"
                              : "border-[#E9DDC5] bg-[#F8F7F1]/60 hover:border-[#6B9B65] hover:bg-white"
                          }`}
                        >
                          <img
                            src={p.images?.[0]?.url || "/images/categories/organic-ghee.jpg"}
                            alt={p.name}
                            className="h-12 w-12 shrink-0 rounded-xl border border-[#E9DDC5] object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#26352B]">{p.name}</p>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#26352B]/60">
                              <span>{p.category?.name || "Organic"}</span>
                              <span>·</span>
                              <span className="font-bold text-[#285943]">
                                {formatCurrency(p.variants?.[0]?.sellingPrice || 0)}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold ${
                              checked
                                ? "border-[#285943] bg-[#285943] text-white"
                                : "border-[#E9DDC5] bg-white text-transparent"
                            }`}
                          >
                            {checked ? orderIndex + 1 : <Check className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Return & Refund Policy Split-Pane Studio */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E9DDC5] bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-bold text-[#26352B]">Edit Policy Content</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Page Title</label>
                <input
                  value={policy.title}
                  onChange={(e) => setPolicy({ ...policy, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2 text-sm font-semibold outline-none focus:border-[#285943]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Last Updated Label</label>
                <input
                  value={policy.lastUpdated}
                  onChange={(e) => setPolicy({ ...policy, lastUpdated: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2 text-sm outline-none focus:border-[#285943]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Summary Banner</label>
                <textarea
                  rows={2}
                  value={policy.summary}
                  onChange={(e) => setPolicy({ ...policy, summary: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3 text-xs outline-none focus:border-[#285943]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#26352B]/65">
                Policy Clauses ({policy.sections.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setPolicy({
                    ...policy,
                    sections: [
                      ...policy.sections,
                      { heading: `${policy.sections.length + 1}. New Clause`, body: "" },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[#285943]/30 px-3 py-1.5 text-xs font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Clause
              </button>
            </div>

            <div className="space-y-3">
              {policy.sections.map((sec, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-4">
                  <div className="flex items-center gap-2">
                    <input
                      value={sec.heading}
                      onChange={(e) => {
                        const copy = [...policy.sections];
                        copy[idx] = { ...copy[idx], heading: e.target.value };
                        setPolicy({ ...policy, sections: copy });
                      }}
                      className="flex-1 rounded-lg border border-[#E9DDC5] bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-[#285943]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPolicy({
                          ...policy,
                          sections: policy.sections.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Remove Clause"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={sec.body}
                    onChange={(e) => {
                      const copy = [...policy.sections];
                      copy[idx] = { ...copy[idx], body: e.target.value };
                      setPolicy({ ...policy, sections: copy });
                    }}
                    className="w-full rounded-lg border border-[#E9DDC5] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#285943]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Policy Preview */}
          <div className="rounded-2xl border border-[#E9DDC5] bg-[#F8F7F1] p-5 lg:col-span-5 h-fit">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#26352B]/45">
              Live Storefront Preview (/return-policy)
            </span>
            <div className="mt-3 rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <h3 className="text-xl font-bold text-[#26352B]">{policy.title}</h3>
              <p className="mt-0.5 text-[11px] text-[#26352B]/55">
                Last updated: {policy.lastUpdated}
              </p>
              <div className="mt-3 rounded-xl bg-[#F8F7F1] p-3 text-xs leading-relaxed text-[#26352B]/80">
                {policy.summary}
              </div>
              <div className="mt-4 space-y-3">
                {policy.sections.map((s, idx) => (
                  <div key={idx} className="border-b border-[#E9DDC5]/60 pb-2.5 last:border-b-0">
                    <p className="text-xs font-bold text-[#285943]">{s.heading}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#26352B]/75">{s.body}</p>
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
