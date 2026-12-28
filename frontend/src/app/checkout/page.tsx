"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  Minus,
  Plus,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { useStore } from "@/components/providers/StoreProvider";
import { calculateGstBreakdown, formatCurrency } from "@/lib/format";
import { apiJson, unwrapApi } from "@/lib/api";

interface ConfirmedOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  paymentMethod: string;
  shippingCity: string;
  shippingPincode: string;
}

export default function CheckoutPage() {
  const { cart, cartSubtotal, updateQty, removeFromCart, clearCart, user, showToast } =
    useStore();

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [shippingLine1, setShippingLine1] = useState("");
  const [shippingLine2, setShippingLine2] = useState("");
  const [shippingCity, setShippingCity] = useState("Mumbai");
  const [shippingState, setShippingState] = useState("Maharashtra");
  const [shippingPincode, setShippingPincode] = useState("400001");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE" | "UPI" | "CARD">("UPI");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [pinShipping, setPinShipping] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);

  useEffect(() => {
    if (user) {
      setShippingName(user.name);
      setShippingPhone(user.phone || "");
      setGuestEmail(user.email);
      fetch("/api/account/addresses")
        .then((r) => (r.ok ? r.json() : { addresses: [] }))
        .then((raw) => {
          const d = unwrapApi<{
            addresses?: {
              fullName: string;
              phone: string;
              line1: string;
              line2?: string;
              city: string;
              state: string;
              pincode: string;
            }[];
          }>(raw);
          const def = d.addresses?.[0];
          if (def) {
            setShippingName(def.fullName);
            setShippingPhone(def.phone);
            setShippingLine1(def.line1);
            setShippingLine2(def.line2 || "");
            setShippingCity(def.city);
            setShippingState(def.state);
            setShippingPincode(def.pincode);
          }
        });
    }
  }, [user]);

  useEffect(() => {
    if (/^\d{6}$/.test(shippingPincode)) {
      fetch(`/api/pincode/check?pincode=${shippingPincode}`)
        .then((r) => r.json())
        .then((raw) => {
          const d = unwrapApi<{ serviceable?: boolean; shippingCharge?: number; city?: string; state?: string }>(raw);
          if (d.serviceable) {
            setPinShipping(d.shippingCharge ?? 0);
            if (d.city && d.city !== "Pan-India Express") setShippingCity(d.city);
            if (d.state && d.state !== "India") setShippingState(d.state);
          }
        });
    }
  }, [shippingPincode]);

  const applyCoupon = async () => {
    const { ok, message, data } = await apiJson<{ coupon: { code: string; discountAmount: number } }>("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput, subtotal: cartSubtotal }),
    });
    if (ok) {
      setAppliedCoupon(data.coupon);
      showToast(`Coupon ${data.coupon.code} applied!`);
    } else {
      showToast(message || "Invalid coupon");
    }
  };

  const discount = appliedCoupon?.discountAmount || 0;
  const afterDiscount = Math.max(0, cartSubtotal - discount);
  const shippingCharge = afterDiscount >= 799 || cart.length === 0 ? 0 : pinShipping;
  const grandTotal = afterDiscount + shippingCharge;
  const gstInfo = calculateGstBreakdown(grandTotal, 5, shippingState);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const { ok, message, data } = await apiJson<{ order: ConfirmedOrder }>("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((i) => ({ variantId: i.variantId, sku: i.sku, quantity: i.quantity })),
          shippingName,
          shippingPhone,
          guestEmail: guestEmail.trim() || undefined,
          shippingLine1,
          shippingLine2: shippingLine2.trim() || undefined,
          shippingCity,
          shippingState,
          shippingPincode,
          paymentMethod,
          couponCode: appliedCoupon?.code,
        }),
      });
      if (!ok) {
        setError(message || "Failed to place order");
      } else {
        setConfirmedOrder(data.order);
        clearCart();
      }
    } catch {
      setError("Network error while placing order");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <StoreShell>
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <div className="rounded-3xl border border-[#E9DDC5] bg-white p-10 shadow-sm">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#285943]" />
            <h1 className="mt-4 font-serif text-3xl font-bold text-[#26352B]">
              Order Confirmed!
            </h1>
            <p className="mt-2 text-sm text-[#26352B]/75">
              Thank you for choosing Aranya Organics. Your order{" "}
              <strong className="text-[#285943]">{confirmedOrder.orderNumber}</strong> is now being prepared.
            </p>
            <div className="mt-6 rounded-2xl bg-[#F8F7F1] p-4 text-sm">
              <div className="flex justify-between py-1">
                <span>Amount</span>
                <strong>{formatCurrency(confirmedOrder.totalAmount)}</strong>
              </div>
              <div className="flex justify-between py-1">
                <span>Payment</span>
                <strong>{confirmedOrder.paymentMethod}</strong>
              </div>
              <div className="flex justify-between py-1">
                <span>Destination</span>
                <strong>
                  {confirmedOrder.shippingCity} - {confirmedOrder.shippingPincode}
                </strong>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a
                href={`/api/orders/${confirmedOrder.id}/invoice`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#285943] px-5 py-2.5 text-sm font-semibold text-[#285943] hover:bg-[#F8F7F1]"
              >
                <FileText className="h-4 w-4" /> Download GST Invoice
              </a>
              <Link
                href={user ? "/account" : "/shop"}
                className="btn-primary rounded-xl px-6 py-2.5 text-sm font-semibold"
              >
                {user ? "Track Order in Account" : "Continue Shopping"}
              </Link>
            </div>
          </div>
        </div>
      </StoreShell>
    );
  }

  return (
    <StoreShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold text-[#26352B]">
            Checkout {user ? "" : "(Guest & Express)"}
          </h1>
          {!user && (
            <Link
              href="/login?next=/checkout"
              className="text-xs font-semibold text-[#285943] hover:underline"
            >
              Already have an account? Sign in for saved addresses →
            </Link>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#E9DDC5] bg-white p-12 text-center">
            <p className="font-serif text-xl font-semibold">Your cart is empty</p>
            <Link href="/shop" className="btn-primary mt-4 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
              Shop Organic Harvest
            </Link>
          </div>
        ) : (
          <form onSubmit={placeOrder} className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Left: Delivery & Payment */}
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#26352B]">
                  <Truck className="h-5 w-5 text-[#285943]" /> Delivery Address
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold">Full Name *</label>
                    <input
                      required
                      value={shippingName}
                      onChange={(e) => setShippingName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Phone *</label>
                    <input
                      required
                      type="tel"
                      minLength={8}
                      placeholder="+91 98765 43210"
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold">Email (for GST invoice & tracking)</label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold">Address Line 1 *</label>
                    <input
                      required
                      value={shippingLine1}
                      onChange={(e) => setShippingLine1(e.target.value)}
                      placeholder="House / Flat, Building, Street"
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">PIN Code *</label>
                    <input
                      required
                      maxLength={6}
                      value={shippingPincode}
                      onChange={(e) => setShippingPincode(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">City *</label>
                    <input
                      required
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">State *</label>
                    <input
                      required
                      value={shippingState}
                      onChange={(e) => setShippingState(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#26352B]">
                  <CreditCard className="h-5 w-5 text-[#285943]" /> Payment Method
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    { id: "UPI", label: "UPI / QR Instant Pay", desc: "GPay, PhonePe, Paytm" },
                    { id: "ONLINE", label: "NetBanking / Gateway", desc: "Encrypted online checkout" },
                    { id: "CARD", label: "Credit / Debit Card", desc: "Visa, Mastercard, RuPay" },
                    { id: "COD", label: "Cash on Delivery", desc: "Pay at your doorstep" },
                  ].map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setPaymentMethod(m.id as "COD" | "ONLINE" | "UPI" | "CARD")}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        paymentMethod === m.id
                          ? "border-[#285943] bg-[#285943]/5 ring-1 ring-[#285943]"
                          : "border-[#E9DDC5] bg-[#F8F7F1]"
                      }`}
                    >
                      <p className="text-sm font-bold text-[#26352B]">{m.label}</p>
                      <p className="text-xs text-[#26352B]/65">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Order Summary */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                <h2 className="font-serif text-xl font-bold text-[#26352B]">Order Summary</h2>
                <div className="mt-4 divide-y divide-[#E9DDC5]">
                  {cart.map((item) => (
                    <div key={item.variantId} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#26352B]">{item.name}</p>
                        <p className="text-xs text-[#26352B]/60">
                          {item.variantName} · {formatCurrency(item.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(item.variantId, item.quantity - 1)}
                          className="rounded border border-[#E9DDC5] p-1"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.variantId, item.quantity + 1)}
                          className="rounded border border-[#E9DDC5] p-1"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          className="ml-1 text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon */}
                <div className="mt-4 flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B9B65]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon code (ORGANIC10)"
                      className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-2 pl-9 pr-3 text-xs uppercase outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyCoupon}
                    className="rounded-xl border border-[#285943] px-4 py-2 text-xs font-bold text-[#285943] hover:bg-[#285943] hover:text-white"
                  >
                    Apply
                  </button>
                </div>

                <div className="mt-5 space-y-2 border-t border-[#E9DDC5] pt-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#26352B]/70">Subtotal</span>
                    <span>{formatCurrency(cartSubtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#285943]">
                      <span>Discount ({appliedCoupon?.code})</span>
                      <span>-{formatCurrency(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#26352B]/70">Shipping</span>
                    <span>{shippingCharge === 0 ? "FREE" : formatCurrency(shippingCharge)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#26352B]/60">
                    <span>
                      Included GST ({gstInfo.igstAmount > 0 ? "IGST" : "CGST + SGST"})
                    </span>
                    <span>{formatCurrency(gstInfo.gstAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E9DDC5] pt-3 text-lg font-bold text-[#285943]">
                    <span>Total Payable</span>
                    <span>{formatCurrency(grandTotal)}</span>
                  </div>
                </div>

                {error && (
                  <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  {submitting ? "Placing Order..." : `Place Order · ${formatCurrency(grandTotal)}`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </StoreShell>
  );
}
