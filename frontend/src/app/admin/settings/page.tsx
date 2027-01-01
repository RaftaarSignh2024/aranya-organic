"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  CreditCard,
  Globe,
  Save,
  Settings,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";

interface StoreSettings {
  storeName: string;
  tagline: string;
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
}

const DEFAULTS: StoreSettings = {
  storeName: "Aranya Organics",
  tagline: "Pure · Traceable · Organic",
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
};

export default function AdminSettingsPage() {
  const { showToast } = useStore();
  const [tab, setTab] = useState<"general" | "shipping" | "payment" | "operations" | "seo">("general");
  const [form, setForm] = useState<StoreSettings>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { ok, data } = await apiJson<{ settings?: StoreSettings }>("/api/admin/settings");
    if (ok && data?.settings) {
      setForm({ ...DEFAULTS, ...data.settings });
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
              <Settings className="h-4 w-4 text-[#285943]" /> Brand &amp; Support Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium">Store Name</label>
                <input
                  value={form.storeName}
                  onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Brand Tagline</label>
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
              <div>
                <label className="text-xs font-medium">Announcement Bar Text</label>
                <input
                  value={form.announcementBarText}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, announcementBarText: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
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
