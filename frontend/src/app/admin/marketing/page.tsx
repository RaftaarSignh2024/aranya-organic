"use client";

import React, { useEffect, useState } from "react";
import { Bot, Sparkles, Tag, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";

export default function AdminMarketingAiPage() {
  const { showToast } = useStore();
  const [coupons, setCoupons] = useState<{ id: string; code: string; description: string; discountType: string; discountValue: number; usedCount: number }[]>([]);
  const [pincodes, setPincodes] = useState<{ id: string; pincode: string; city: string; state: string; deliveryDays: number; shippingCharge: number }[]>([]);
  const [subscribers, setSubscribers] = useState(0);

  const [couponCode, setCouponCode] = useState("");
  const [couponVal, setCouponVal] = useState(10);
  const [couponMin, setCouponMin] = useState(499);

  const [pinCode, setPinCode] = useState("");
  const [pinCity, setPinCity] = useState("");
  const [pinState, setPinState] = useState("");
  const [pinDays, setPinDays] = useState(3);

  const [aiPrompt, setAiPrompt] = useState("Analyze inventory reorder needs and suggest promotions");
  const [aiReply, setAiReply] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const load = () => {
    fetch("/api/admin/marketing")
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{
          coupons?: typeof coupons;
          pincodes?: typeof pincodes;
          subscribers?: number;
        }>(raw);
        setCoupons(d.coupons || []);
        setPincodes(d.pincodes || []);
        setSubscribers(d.subscribers || 0);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message } = await apiJson("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponCode.trim().toUpperCase(),
        discountType: "PERCENTAGE",
        discountValue: couponVal,
        minOrderAmount: couponMin,
        description: `${couponVal}% off above ₹${couponMin}`,
        isActive: true,
      }),
    });
    if (ok) {
      setCouponCode("");
      showToast("Coupon created");
      load();
    } else {
      showToast(message || "Failed to create coupon");
    }
  };

  const deleteCoupon = async (id: string) => {
    const { ok } = await apiJson(`/api/admin/coupons/${id}`, { method: "DELETE" });
    if (ok) {
      showToast("Coupon deleted");
      load();
    }
  };

  const createPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message } = await apiJson("/api/admin/pincodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pincode: pinCode.trim(),
        city: pinCity.trim(),
        state: pinState.trim(),
        deliveryDays: pinDays,
      }),
    });
    if (ok) {
      setPinCode("");
      setPinCity("");
      setPinState("");
      showToast("Serviceable PIN code saved");
      load();
    } else {
      showToast(message || "Failed to save PIN code");
    }
  };

  const deletePincode = async (id: string) => {
    const { ok } = await apiJson(`/api/admin/pincodes/${id}`, { method: "DELETE" });
    if (ok) {
      showToast("PIN code removed");
      load();
    }
  };

  const askAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    const { data } = await apiJson<{ reply?: string }>("/api/admin/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: aiPrompt }),
    });
    setAiReply(data.reply || "No response");
    setAiLoading(false);
  };

  return (
    <AdminShell
      title="Marketing, SEO & Aranya AI Assistant"
      subtitle={`Promotional coupons, serviceable PIN codes, and AI business intelligence · ${subscribers} newsletter subscribers`}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* AI Assistant */}
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#285943]">
            <Bot className="h-5 w-5" /> Aranya AI Business Assistant
          </h2>
          <p className="mt-1 text-xs text-[#26352B]/65">
            Ask for live revenue diagnostics, inventory reorder recommendations, or SEO product copy.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              "Analyze inventory reorder needs",
              "Summarize live store performance",
              "Write SEO description for Organic Moringa Powder",
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAiPrompt(preset)}
                className="rounded-full border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1 text-[11px] font-medium hover:border-[#285943]"
              >
                {preset}
              </button>
            ))}
          </div>
          <form onSubmit={askAI} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3 text-xs outline-none focus:border-[#285943]"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
            >
              <Sparkles className="h-4 w-4" /> {aiLoading ? "Analyzing..." : "Ask Aranya AI"}
            </button>
          </form>
          {aiReply && (
            <div className="mt-4 whitespace-pre-wrap rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-4 text-xs leading-relaxed text-[#26352B]">
              {aiReply}
            </div>
          )}
        </div>

        {/* Coupons & Pincodes */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
              <Tag className="h-4 w-4 text-[#285943]" /> Promotional Coupons
            </h2>
            <form onSubmit={createCoupon} className="mt-3 flex flex-wrap gap-2">
              <input required placeholder="CODE (e.g. HARVEST20)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="flex-1 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs uppercase" />
              <input type="number" placeholder="% Off" value={couponVal} onChange={(e) => setCouponVal(Number(e.target.value))} className="w-20 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <input type="number" placeholder="Min ₹" value={couponMin} onChange={(e) => setCouponMin(Number(e.target.value))} className="w-24 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Add</button>
            </form>
            <div className="mt-4 space-y-2 text-xs">
              {coupons.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3.5 py-2.5">
                  <div>
                    <span className="font-mono font-bold text-[#285943]">{c.code}</span>
                    <span className="ml-2 text-[#26352B]/70">{c.description} · Used {c.usedCount}×</span>
                  </div>
                  <button onClick={() => deleteCoupon(c.id)} className="text-rose-500">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
            <h2 className="font-serif text-lg font-bold">Serviceable PIN Codes ({pincodes.length})</h2>
            <form onSubmit={createPincode} className="mt-3 flex flex-wrap gap-2">
              <input required pattern="\d{6}" maxLength={6} placeholder="PIN (6 digits)" value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="w-28 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 font-mono text-xs" />
              <input required placeholder="City" value={pinCity} onChange={(e) => setPinCity(e.target.value)} className="flex-1 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <input required placeholder="State" value={pinState} onChange={(e) => setPinState(e.target.value)} className="flex-1 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <input type="number" min={1} max={15} placeholder="Days" value={pinDays} onChange={(e) => setPinDays(Number(e.target.value))} className="w-16 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
              <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Add</button>
            </form>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {pincodes.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-[#F8F7F1] px-3 py-2">
                  <div>
                    <span className="font-mono font-bold text-[#285943]">{p.pincode}</span> · {p.city} ({p.deliveryDays}d)
                  </div>
                  <button type="button" onClick={() => deletePincode(p.id)} className="text-rose-500">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
