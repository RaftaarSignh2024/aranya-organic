"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatCurrency } from "@/lib/format";

export function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateQty,
    removeFromCart,
  } = useStore();

  if (!isCartOpen) return null;

  const freeShippingThreshold = 799;
  const remaining = Math.max(0, freeShippingThreshold - cartSubtotal);
  const progress = Math.min(100, (cartSubtotal / freeShippingThreshold) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-[#F8F7F1] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E9DDC5] bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#285943]" />
            <h2 className="font-serif text-lg font-bold text-[#26352B]">Your Organic Cart</h2>
          </div>
          <button
            onClick={() => setIsCartOpen(false)}
            className="rounded-lg p-1.5 text-[#26352B] hover:bg-[#F8F7F1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#E9DDC5] bg-[#E9DDC5]/35 px-5 py-3">
          <p className="text-xs font-medium text-[#26352B]">
            {remaining === 0
              ? "You unlocked FREE Organic Express Shipping!"
              : `Add ${formatCurrency(remaining)} more for FREE shipping`}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-[#285943] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-12 w-12 text-[#6B9B65]/50" />
              <p className="mt-3 font-serif text-lg font-semibold text-[#26352B]">
                Your cart is empty
              </p>
              <p className="mt-1 text-sm text-[#26352B]/65">
                Explore farm-fresh ghee, raw honey, and organic pantry staples.
              </p>
              <Link
                href="/shop"
                onClick={() => setIsCartOpen(false)}
                className="btn-primary mt-5 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {cart.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-3.5 rounded-2xl border border-[#E9DDC5] bg-white p-3"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-20 rounded-xl bg-[#F8F7F1] object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/product/${item.slug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-sm font-semibold text-[#26352B] hover:text-[#285943]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-[#26352B]/60">{item.variantName}</p>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.variantId)}
                        className="text-[#26352B]/40 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-[#E9DDC5]">
                        <button
                          onClick={() => updateQty(item.variantId, item.quantity - 1)}
                          className="p-1.5 hover:bg-[#F8F7F1]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.variantId, item.quantity + 1)}
                          className="p-1.5 hover:bg-[#F8F7F1]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#285943]">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E9DDC5] bg-white p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#26352B]/70">Subtotal (incl. GST)</span>
              <span className="text-lg font-bold text-[#285943]">
                {formatCurrency(cartSubtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                router.push("/checkout");
              }}
              className="btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                router.push("/cart");
              }}
              className="mt-2 w-full rounded-xl border border-[#E9DDC5] py-2.5 text-xs font-semibold text-[#26352B] hover:bg-[#F8F7F1]"
            >
              View Full Cart
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
