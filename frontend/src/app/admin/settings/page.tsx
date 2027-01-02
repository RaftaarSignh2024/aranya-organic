"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  CreditCard,
  Globe,
  Palette,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";

interface StoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  address: string;
  announcementBarEnabled: boolean;
  announcementBarText: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  codEnabled: boolean;
  codFee: number;
  onlinePaymentEnabled: boolean;
  paymentProvider: string;
  paymentMode: string;
  paymentKeyId: string;
  paymentKeySecret: string;
  paymentWebhookSecret: string;
  upiVpa: string;
  autoCapturePayments: boolean;
  hasPaymentKeySecret?: boolean;
  hasPaymentWebhookSecret?: boolean;
  allowGuestCheckout: boolean;
  estimatedDeliveryDays: number;
  orderNumberPrefix: string;
  minOrderAmount: number;
  autoConfirmPaidOrders: boolean;
  lowStockThreshold: number;
  expiryAlertDays: number;
  allowNegativeStock: boolean;
  metaTitle: string;
  metaDescription: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  themePrimary: string;
  themeSecondary: string;
  themeBackground: string;
  themeSurface: string;
  themeAccent: string;
  themeText: string;
}

const THEME_PRESETS = [
  {
    name: "Aranya Forest (Default)",
    themePrimary: "#285943",
    themeSecondary: "#6B9B65",
    themeBackground: "#F8F7F1",
    themeSurface: "#FFFFFF",
    themeAccent: "#E9DDC5",
    themeText: "#26352B",
  },
  {
    name: "Saffron & Turmeric",
    themePrimary: "#8C4A1F",
    themeSecondary: "#C68B2C",
    themeBackground: "#FCF8F0",
    themeSurface: "#FFFFFF",
    themeAccent: "#EFE0C6",
    themeText: "#2E2118",
  },
  {
    name: "Himalayan Sage",
    themePrimary: "#234E52",
    themeSecondary: "#5B8E7D",
    themeBackground: "#F4F8F6",
    themeSurface: "#FFFFFF",
    themeAccent: "#D8E5DF",
    themeText: "#1E2F30",
  },
  {
    name: "Terracotta Earth",
    themePrimary: "#7A3B2E",
    themeSecondary: "#7A8B5C",
    themeBackground: "#FAF6F1",
    themeSurface: "#FFFFFF",
    themeAccent: "#EAD8C9",
    themeText: "#2D2420",
  },
];

const DEFAULTS: StoreSettings = {
  storeName: "Aranya Organics",
  tagline: "Pure · Traceable · Organic",
  logoUrl: "",
  supportEmail: "care@aranyaorganics.in",
  supportPhone: "+91 98200 11223",
  whatsappNumber: "+91 98200 11223",
  address: "Kala Ghoda, Fort, Mumbai, Maharashtra 400001",
  announcementBarEnabled: true,
  announcementBarText:
    "Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off",
  freeShippingThreshold: 799,
  standardShippingFee: 60,
  codEnabled: true,
  codFee: 0,
  onlinePaymentEnabled: true,
  paymentProvider: "razorpay",
  paymentMode: "test",
  paymentKeyId: "",
  paymentKeySecret: "",
  paymentWebhookSecret: "",
  upiVpa: "",
  autoCapturePayments: true,
  allowGuestCheckout: true,
  estimatedDeliveryDays: 4,
  orderNumberPrefix: "ARN",
  minOrderAmount: 199,
  autoConfirmPaidOrders: true,
  lowStockThreshold: 10,
  expiryAlertDays: 45,
  allowNegativeStock: false,
  metaTitle: "Aranya Organics — Certified Organic Ghee, Teas & Raw Honey",
  metaDescription:
    "Farm-direct, lab-tested certified organic Normal A2 Bilona ghee, Turmeric ghee, single-estate Himalayan teas, and raw forest honey.",
  instagramUrl: "https://instagram.com/aranyaorganics",
  facebookUrl: "https://facebook.com/aranyaorganics",
  youtubeUrl: "",
  themePrimary: "#285943",
  themeSecondary: "#6B9B65",
  themeBackground: "#F8F7F1",
  themeSurface: "#FFFFFF",
  themeAccent: "#E9DDC5",
  themeText: "#26352B",
};

interface CouponOption {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  description?: string;
}

export default function AdminSettingsPage() {
  const { showToast } = useStore();
  const [tab, setTab] = useState<"general" | "theme" | "shipping" | "payment" | "operations" | "seo">("general");
  const [form, setForm] = useState<StoreSettings>(DEFAULTS);
  const [coupons, setCoupons] = useState<CouponOption[]>([]);
  const [selectedCoupon, setSelectedCoupon] = useState<string>("ORGANIC10");
  const [saving, setSaving] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setForm((f) => ({
            ...f,
            logoUrl: canvas.toDataURL("image/png"),
          }));
          showToast("Logo ready — click Save Settings to publish");
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const buildAnnouncementStatement = (
    price: number,
    code: string,
    couponList: CouponOption[]
  ) => {
    const cleanPrice = Math.max(0, Number(price) || 0);
    const base = `Free organic shipping on orders above ₹${cleanPrice}`;
    if (!code) return base;
    const match = couponList.find((c) => c.code === code);
    if (!match) return `${base} · Use code ${code}`;
    const discountLabel =
      match.discountType === "PERCENTAGE"
        ? `${match.discountValue}% off`
        : `₹${match.discountValue} off`;
    return `${base} · Use code ${match.code} for ${discountLabel}`;
  };

  const load = useCallback(async () => {
    const [settingsRes, marketingRes] = await Promise.all([
      apiJson<{ settings?: StoreSettings }>("/api/admin/settings"),
      apiJson<{ coupons?: CouponOption[] }>("/api/admin/marketing"),
    ]);
    const loadedCoupons = marketingRes.ok ? marketingRes.data?.coupons || [] : [];
    setCoupons(loadedCoupons);

    if (settingsRes.ok && settingsRes.data?.settings) {
      const merged = { ...DEFAULTS, ...settingsRes.data.settings };
      setForm(merged);
      const matched = loadedCoupons.find((c) =>
        (merged.announcementBarText || "").includes(c.code)
      );
      if (matched) setSelectedCoupon(matched.code);
      else if (loadedCoupons[0]) setSelectedCoupon("");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    const { ok, message } = await apiJson("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: form }),
    });
    setSaving(false);
    if (ok) {
      window.dispatchEvent(new Event("aranya-theme-updated"));
    }
    showToast(ok ? message || "Settings saved!" : message || "Failed to save settings");
  };

  return (
    <AdminShell
      title="Settings"
      subtitle="Configure store branding, shipping rules, checkout, inventory alerts & SEO"
      actions={
        <button
          type="button"
          onClick={() => save()}
          disabled={saving}
          className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
        >
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings"}
        </button>
      }
    >
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-[#E9DDC5] pb-3">
        {[
          { key: "general", label: "General & Brand", icon: Store },
          { key: "theme", label: "Theme & Colors", icon: Palette },
          { key: "shipping", label: "Shipping & Checkout", icon: Truck },
          { key: "payment", label: "Payment Gateway", icon: CreditCard },
          { key: "operations", label: "Orders & Inventory", icon: Boxes },
          { key: "seo", label: "SEO & Social", icon: Globe },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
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

      <form onSubmit={save} className="max-w-4xl space-y-6">
        {tab === "general" && (
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
              <Settings className="h-4 w-4 text-[#285943]" /> Website Logo &amp; Brand Details
            </h2>

            {/* Logo Image Upload & Preview */}
            <div className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E9DDC5] bg-white">
                  {form.logoUrl ? (
                    <img
                      src={form.logoUrl}
                      alt={form.storeName}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-lg font-bold text-[#285943]">
                      {form.storeName.charAt(0) || "A"}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#285943] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e4634]">
                      <Upload className="h-3.5 w-3.5" /> Upload Logo Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, logoUrl: "" }))}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Reset to Icon
                      </button>
                    )}
                  </div>
                  <input
                    value={form.logoUrl}
                    onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                    placeholder="Or paste logo image URL (leave blank for default leaf icon)"
                    className="w-full rounded-lg border border-[#E9DDC5] bg-white px-3 py-1.5 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Website Logo Text (Store Name)</label>
                <input
                  value={form.storeName}
                  onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Logo Subtitle / Tagline</label>
                <input
                  value={form.tagline}
                  onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Support Email</label>
                <input
                  type="email"
                  value={form.supportEmail}
                  onChange={(e) => setForm((f) => ({ ...f, supportEmail: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Support Phone</label>
                <input
                  value={form.supportPhone}
                  onChange={(e) => setForm((f) => ({ ...f, supportPhone: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">WhatsApp Business Number</label>
                <input
                  value={form.whatsappNumber}
                  onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Business Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div className="border-t border-[#E9DDC5] pt-4 space-y-3">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.announcementBarEnabled}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, announcementBarEnabled: e.target.checked }))
                  }
                />
                Show Top Announcement Bar on Storefront
              </label>

              <div className="grid gap-3 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3.5 sm:grid-cols-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#26352B]/75">
                    Free Shipping Above (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.freeShippingThreshold}
                    onChange={(e) => {
                      const nextPrice = Number(e.target.value);
                      setForm((f) => ({
                        ...f,
                        freeShippingThreshold: nextPrice,
                        announcementBarText: buildAnnouncementStatement(
                          nextPrice,
                          selectedCoupon,
                          coupons
                        ),
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#285943]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#26352B]/75">
                    Existing Coupon Code
                  </label>
                  <select
                    value={selectedCoupon}
                    onChange={(e) => {
                      const code = e.target.value;
                      setSelectedCoupon(code);
                      setForm((f) => ({
                        ...f,
                        announcementBarText: buildAnnouncementStatement(
                          f.freeShippingThreshold,
                          code,
                          coupons
                        ),
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#285943]"
                  >
                    <option value="">No Coupon</option>
                    {coupons.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.code} (
                        {c.discountType === "PERCENTAGE"
                          ? `${c.discountValue}% off`
                          : `₹${c.discountValue} off`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        announcementBarText: buildAnnouncementStatement(
                          f.freeShippingThreshold,
                          selectedCoupon,
                          coupons
                        ),
                      }))
                    }
                    className="w-full rounded-xl border border-[#285943] bg-white px-3 py-2 text-xs font-semibold text-[#285943] hover:bg-[#285943] hover:text-white"
                  >
                    Generate Statement
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Generated Announcement Statement</label>
                <input
                  value={form.announcementBarText}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, announcementBarText: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Brand & Announcement"}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "theme" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
                    <Palette className="h-4 w-4 text-[#285943]" /> Storefront Theme &amp; Colors
                  </h2>
                  <p className="text-xs text-[#26352B]/65">
                    Customize the live storefront palette. Changes apply across buttons, badges, backgrounds, and typography.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      themePrimary: DEFAULTS.themePrimary,
                      themeSecondary: DEFAULTS.themeSecondary,
                      themeBackground: DEFAULTS.themeBackground,
                      themeSurface: DEFAULTS.themeSurface,
                      themeAccent: DEFAULTS.themeAccent,
                      themeText: DEFAULTS.themeText,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs font-semibold text-[#26352B] hover:border-[#285943]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset to Default
                </button>
              </div>

              {/* Presets */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#26352B]/55">
                  Organic Presets
                </p>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          themePrimary: preset.themePrimary,
                          themeSecondary: preset.themeSecondary,
                          themeBackground: preset.themeBackground,
                          themeSurface: preset.themeSurface,
                          themeAccent: preset.themeAccent,
                          themeText: preset.themeText,
                        }))
                      }
                      className="flex flex-col gap-2 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3 text-left transition hover:border-[#285943]"
                    >
                      <span className="text-xs font-semibold text-[#26352B]">{preset.name}</span>
                      <div className="flex gap-1.5">
                        {[
                          preset.themePrimary,
                          preset.themeSecondary,
                          preset.themeBackground,
                          preset.themeAccent,
                          preset.themeText,
                        ].map((hex, i) => (
                          <span
                            key={i}
                            className="h-5 w-5 rounded-full border border-black/10"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Pickers */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { key: "themePrimary", label: "Primary Brand Color", desc: "Buttons, links, announcement bar" },
                  { key: "themeSecondary", label: "Secondary Organic Color", desc: "Badges, highlights, eyebrows" },
                  { key: "themeBackground", label: "Page Background", desc: "Main storefront canvas" },
                  { key: "themeSurface", label: "Card Surface", desc: "Product cards & modals" },
                  { key: "themeAccent", label: "Warm Accent / Borders", desc: "Borders, pills, dividers" },
                  { key: "themeText", label: "Primary Ink / Text", desc: "Headings & body copy" },
                ].map((item) => {
                  const val = form[item.key as keyof StoreSettings] as string;
                  return (
                    <div
                      key={item.key}
                      className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3"
                    >
                      <label className="text-xs font-semibold text-[#26352B]">{item.label}</label>
                      <p className="text-[11px] text-[#26352B]/60">{item.desc}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="color"
                          value={val}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, [item.key]: e.target.value }))
                          }
                          className="h-9 w-11 cursor-pointer rounded-lg border border-[#E9DDC5] bg-white p-0.5"
                        />
                        <input
                          value={val}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, [item.key]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#E9DDC5] bg-white px-2.5 py-1.5 font-mono text-xs uppercase outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Storefront Preview */}
              <div
                className="rounded-2xl border p-5 transition-colors"
                style={{
                  backgroundColor: form.themeBackground,
                  borderColor: form.themeAccent,
                  color: form.themeText,
                }}
              >
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                  Live Storefront Preview
                </p>
                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
                  style={{
                    backgroundColor: form.themeSurface,
                    borderColor: form.themeAccent,
                  }}
                >
                  <div>
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: form.themeSecondary }}
                    >
                      100% Certified Organic
                    </span>
                    <h3 className="mt-2 text-lg font-bold" style={{ color: form.themeText }}>
                      Normal A2 Gir Cow Bilona Ghee
                    </h3>
                    <p className="text-xs opacity-75">
                      Small-batch cultured curd ghee · ₹1,299
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-xl px-3 py-2 text-xs font-semibold"
                      style={{ backgroundColor: form.themeAccent, color: form.themeText }}
                    >
                      500ml
                    </span>
                    <span
                      className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: form.themePrimary }}
                    >
                      Add to Cart
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E9DDC5] pt-4">
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-4 py-2 text-xs font-semibold text-[#26352B] hover:border-[#285943]"
                >
                  View Storefront
                </a>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save & Apply Theme"}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "shipping" && (
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-4">
            <h2 className="font-serif text-lg font-bold">Shipping, Checkout &amp; Payments</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Free Shipping Threshold (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.freeShippingThreshold}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      freeShippingThreshold: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Standard Shipping Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.standardShippingFee}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      standardShippingFee: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Cash on Delivery (COD) Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.codFee}
                  onChange={(e) => setForm((f) => ({ ...f, codFee: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Estimated Delivery (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={form.estimatedDeliveryDays}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      estimatedDeliveryDays: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E9DDC5] pt-4 text-xs font-medium">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.allowGuestCheckout}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, allowGuestCheckout: e.target.checked }))
                  }
                />
                Allow Guest Checkout (without creating an account)
              </label>
            </div>
          </div>
        )}

        {tab === "payment" && (
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
                  <CreditCard className="h-4 w-4 text-[#285943]" /> Payment Gateway Setup
                </h2>
                <p className="text-xs text-[#26352B]/65">
                  Configure Razorpay, Stripe, Cashfree, PhonePe, or UPI credentials and COD rules.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                  form.paymentMode === "live"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {form.paymentMode === "live" ? "Live Mode" : "Test / Sandbox Mode"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Payment Gateway Provider</label>
                <select
                  value={form.paymentProvider}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paymentProvider: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                >
                  <option value="razorpay">Razorpay (UPI, Cards, NetBanking)</option>
                  <option value="stripe">Stripe</option>
                  <option value="cashfree">Cashfree Payments</option>
                  <option value="phonepe">PhonePe PG</option>
                  <option value="manual">Manual UPI / Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium">Environment Mode</label>
                <select
                  value={form.paymentMode}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paymentMode: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                >
                  <option value="test">Test / Sandbox</option>
                  <option value="live">Live Production</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium">Public Key / Key ID</label>
                <input
                  value={form.paymentKeyId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paymentKeyId: e.target.value }))
                  }
                  placeholder="rzp_live_... or pk_live_..."
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium">
                  Secret Key{" "}
                  {form.hasPaymentKeySecret && (
                    <span className="text-[11px] font-normal text-[#285943]">(Configured)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={form.paymentKeySecret}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paymentKeySecret: e.target.value }))
                  }
                  placeholder="Enter API Key Secret"
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium">
                  Webhook Signing Secret{" "}
                  {form.hasPaymentWebhookSecret && (
                    <span className="text-[11px] font-normal text-[#285943]">(Configured)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={form.paymentWebhookSecret}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paymentWebhookSecret: e.target.value }))
                  }
                  placeholder="whsec_..."
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium">Merchant UPI ID / VPA (Fallback)</label>
                <input
                  value={form.upiVpa}
                  onChange={(e) => setForm((f) => ({ ...f, upiVpa: e.target.value }))}
                  placeholder="aranyaorganics@icici"
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E9DDC5] pt-4 text-xs font-medium">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.onlinePaymentEnabled}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, onlinePaymentEnabled: e.target.checked }))
                  }
                />
                Enable Online Payments (UPI / Cards / NetBanking)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.codEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, codEnabled: e.target.checked }))}
                />
                Enable Cash on Delivery (COD)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.autoCapturePayments}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, autoCapturePayments: e.target.checked }))
                  }
                />
                Auto-capture authorized payments immediately
              </label>
            </div>
          </div>
        )}

        {tab === "operations" && (
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-4">
            <h2 className="font-serif text-lg font-bold">Order &amp; Inventory Rules</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Order Number Prefix</label>
                <input
                  value={form.orderNumberPrefix}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      orderNumberPrefix: e.target.value.toUpperCase(),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Minimum Order Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.minOrderAmount}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, minOrderAmount: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Default Low-Stock Alert Threshold</label>
                <input
                  type="number"
                  min={1}
                  value={form.lowStockThreshold}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, lowStockThreshold: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Batch Expiry Warning Window (Days)</label>
                <input
                  type="number"
                  min={1}
                  value={form.expiryAlertDays}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, expiryAlertDays: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E9DDC5] pt-4 text-xs font-medium">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.autoConfirmPaidOrders}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, autoConfirmPaidOrders: e.target.checked }))
                  }
                />
                Automatically mark prepaid orders as Confirmed
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.allowNegativeStock}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, allowNegativeStock: e.target.checked }))
                  }
                />
                Allow negative stock during manual inventory adjustments
              </label>
            </div>
          </div>
        )}

        {tab === "seo" && (
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 space-y-4">
            <h2 className="font-serif text-lg font-bold">SEO &amp; Social Profiles</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium">Default Storefront Meta Title</label>
                <input
                  value={form.metaTitle}
                  onChange={(e) => setForm((f) => ({ ...f, metaTitle: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Default Meta Description</label>
                <textarea
                  rows={3}
                  value={form.metaDescription}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, metaDescription: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3 text-sm outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-medium">Instagram URL</label>
                  <input
                    value={form.instagramUrl}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, instagramUrl: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Facebook URL</label>
                  <input
                    value={form.facebookUrl}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, facebookUrl: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">YouTube URL</label>
                  <input
                    value={form.youtubeUrl}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, youtubeUrl: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </form>
    </AdminShell>
  );
}
