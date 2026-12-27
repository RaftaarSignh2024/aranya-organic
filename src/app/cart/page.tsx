"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { useStore } from "@/components/providers/StoreProvider";
import { formatCurrency } from "@/lib/format";

export default function CartPage() {
  const { cart, cartSubtotal, updateQty, removeFromCart } = useStore();

  return (
    <StoreShell>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="font-serif text-3xl font-bold text-[#26352B]">Shopping Cart</h1>

        {cart.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#E9DDC5] bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-[#6B9B65]/60" />
            <p className="mt-3 font-serif text-xl font-semibold text-[#26352B]">
              Your organic cart is empty
            </p>
            <Link
              href="/shop"
              className="btn-primary mt-5 inline-block rounded-xl px-6 py-3 text-sm font-semibold"
            >
              Browse Organic Products
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {cart.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center gap-4 rounded-2xl border border-[#E9DDC5] bg-white p-4"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-20 rounded-xl bg-[#F8F7F1] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${item.slug}`}
                      className="font-serif text-base font-bold text-[#26352B] hover:text-[#285943]"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#26352B]/65">
                      {item.variantName} · {formatCurrency(item.price)}
                    </p>
                  </div>
                  <div className="flex items-center rounded-lg border border-[#E9DDC5]">
                    <button
                      onClick={() => updateQty(item.variantId, item.quantity - 1)}
                      className="p-2 hover:bg-[#F8F7F1]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 text-xs font-bold">{item.quantity}</span>
                    <button
                      onClick={() => updateQty(item.variantId, item.quantity + 1)}
                      className="p-2 hover:bg-[#F8F7F1]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="w-24 text-right text-sm font-bold text-[#285943]">
                    {formatCurrency(item.price * item.quantity)}
                  </div>
                  <button
                    onClick={() => removeFromCart(item.variantId)}
                    className="text-rose-500 hover:text-rose-700"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-6 lg:col-span-4 h-fit">
              <h2 className="font-serif text-xl font-bold text-[#26352B]">Summary</h2>
              <div className="mt-4 flex justify-between text-sm">
                <span className="text-[#26352B]/70">Subtotal (incl. GST)</span>
                <span className="font-bold text-[#285943]">{formatCurrency(cartSubtotal)}</span>
              </div>
              <Link
                href="/checkout"
                className="btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold"
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </StoreShell>
  );
}
