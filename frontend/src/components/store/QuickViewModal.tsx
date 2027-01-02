"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X, ShoppingBag, CheckCircle2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatCurrency } from "@/lib/format";
import { unwrapApi } from "@/lib/api";

interface QuickProduct {
  id: string;
  name: string;
  slug: string;
  category?: { slug?: string; name?: string };
  shortDescription: string;
  origin: string;
  certifications: string;
  gstRate: number;
  images: { url: string }[];
  variants: {
    id: string;
    name: string;
    sku: string;
    mrp: number;
    sellingPrice: number;
    stock: number;
    isDefault: boolean;
  }[];
}

export function QuickViewModal() {
  const { quickViewSlug, setQuickViewSlug, addToCart } = useStore();
  const [product, setProduct] = useState<QuickProduct | null>(null);
  const [selectedVarId, setSelectedVarId] = useState<string>("");

  useEffect(() => {
    if (!quickViewSlug) {
      setProduct(null);
      return;
    }
    fetch(`/api/products/${quickViewSlug}`)
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ product?: QuickProduct }>(raw);
        if (d.product) {
          setProduct(d.product);
          const def =
            d.product.variants.find((v: { isDefault: boolean }) => v.isDefault) ||
            d.product.variants[0];
          setSelectedVarId(def?.id || "");
        }
      });
  }, [quickViewSlug]);

  if (!quickViewSlug || !product) return null;

  const variant =
    product.variants.find((v) => v.id === selectedVarId) || product.variants[0];
  const imgUrl = product.images[0]?.url || "/images/categories/organic-grocery.svg";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative grid w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl md:grid-cols-2">
        <button
          onClick={() => setQuickViewSlug(null)}
          className="absolute right-3 top-3 z-10 rounded-full bg-white p-1.5 text-[#26352B] shadow"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-[#F8F7F1] p-6 flex items-center justify-center">
          <img src={imgUrl} alt={product.name} className="max-h-64 rounded-xl object-contain" />
        </div>

        <div className="flex flex-col justify-between p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B9B65]">
              {product.origin}
            </p>
            <h3 className="mt-1 font-serif text-xl font-bold text-[#26352B]">
              {product.name}
            </h3>
            <p className="mt-2 text-sm text-[#26352B]/70">{product.shortDescription}</p>

            <div className="mt-4">
              <p className="text-xs font-semibold text-[#26352B]">Select Pack Size:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVarId(v.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      v.id === variant?.id
                        ? "border-[#285943] bg-[#285943] text-white"
                        : "border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]"
                    }`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>

            {variant && (
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#285943]">
                  {formatCurrency(variant.sellingPrice)}
                </span>
                {variant.mrp > variant.sellingPrice && (
                  <span className="text-sm text-[#26352B]/45 line-through">
                    {formatCurrency(variant.mrp)}
                  </span>
                )}
                <span className="text-xs text-[#6B9B65]">
                  {variant.stock > 0 ? `${variant.stock} in stock` : "Out of stock"}
                </span>
              </div>
            )}

            <div className="mt-3 flex items-center gap-1.5 text-xs text-[#26352B]/70">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#6B9B65]" />
              {product.certifications}
            </div>
          </div>

          <div className="mt-6 flex gap-2.5">
            <button
              disabled={!variant || variant.stock <= 0}
              onClick={() => {
                if (!variant) return;
                addToCart({
                  productId: product.id,
                  variantId: variant.id,
                  slug: product.slug,
                  name: product.name,
                  variantName: variant.name,
                  sku: variant.sku,
                  image: imgUrl,
                  price: variant.sellingPrice,
                  mrp: variant.mrp,
                  gstRate: product.gstRate,
                  maxStock: variant.stock,
                });
                setQuickViewSlug(null);
              }}
              className="btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4" /> Add to Cart
            </button>
            <Link
              href={`/${product.category?.slug || "organic"}/${product.slug}`}
              onClick={() => setQuickViewSlug(null)}
              className="rounded-xl border border-[#E9DDC5] px-4 py-2.5 text-sm font-semibold text-[#26352B] hover:bg-[#F8F7F1]"
            >
              Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
