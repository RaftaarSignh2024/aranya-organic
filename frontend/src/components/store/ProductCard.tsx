"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Eye, ShieldCheck, ShoppingBag, Star } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { calculateDiscountPct, formatCurrency, productHref } from "@/lib/format";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string | null;
  isBestseller: boolean;
  isNewArrival: boolean;
  isFeatured?: boolean;
  isOrganicCertified: boolean;
  gstRate: number;
  ratingAvg: number;
  reviewCount: number;
  category?: { name: string; slug: string };
  images: { url: string; alt?: string | null }[];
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

export function ProductCard({
  product,
  layout = "grid",
}: {
  product: ProductCardData;
  layout?: "grid" | "list";
}) {
  const { addToCart, wishlistIds, toggleWishlist, setQuickViewSlug } = useStore();
  const defaultVar = product.variants.find((v) => v.isDefault) || product.variants[0];
  const [selectedVarId, setSelectedVarId] = useState<string>(defaultVar?.id || "");
  const variant =
    product.variants.find((v) => v.id === selectedVarId) || defaultVar;
  if (!variant) return null;

  const discount = calculateDiscountPct(variant.mrp, variant.sellingPrice);
  const inStock = product.variants.some((v) => v.stock > 0);
  const wishlisted = wishlistIds.includes(product.id);
  const imgUrl = product.images[0]?.url || "/images/categories/organic-grocery.svg";

  const handleAdd = () => {
    const activeVar = variant.stock > 0 ? variant : product.variants.find((v) => v.stock > 0) || variant;
    if (activeVar.stock <= 0) return;
    addToCart({
      productId: product.id,
      variantId: activeVar.id,
      slug: product.slug,
      name: product.name,
      variantName: activeVar.name,
      sku: activeVar.sku,
      image: imgUrl,
      price: activeVar.sellingPrice,
      mrp: activeVar.mrp,
      gstRate: product.gstRate,
      maxStock: activeVar.stock,
    });
  };

  const url = productHref(product.slug, product.category?.slug);

  if (layout === "list") {
    return (
      <div className="card-organic flex flex-col gap-5 p-4 sm:flex-row sm:items-center">
        <Link href={url} className="relative h-44 w-full shrink-0 overflow-hidden rounded-xl bg-[#F8F7F1] sm:w-44">
          <img src={imgUrl} alt={product.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        </Link>
        <div className="flex flex-1 flex-col justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {product.isBestseller && (
                <span className="rounded-full bg-[#285943] px-2.5 py-0.5 text-[11px] font-semibold text-white">Bestseller</span>
              )}
              {product.isNewArrival && (
                <span className="rounded-full bg-[#6B9B65] px-2.5 py-0.5 text-[11px] font-semibold text-white">New</span>
              )}
              {discount > 0 && (
                <span className="rounded-full bg-[#E9DDC5] px-2.5 py-0.5 text-[11px] font-semibold text-[#26352B]">{discount}% Off</span>
              )}
            </div>
            <Link href={url} className="mt-2 block font-serif text-lg font-bold text-[#26352B] hover:text-[#285943]">
              {product.name}
            </Link>
            <p className="mt-1 text-sm text-[#26352B]/70">{product.shortDescription}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#285943]">{formatCurrency(variant.sellingPrice)}</span>
              {variant.mrp > variant.sellingPrice && (
                <span className="text-sm text-[#26352B]/45 line-through">{formatCurrency(variant.mrp)}</span>
              )}
              <span className="text-xs text-[#26352B]/60">/ {variant.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setQuickViewSlug(product.slug)}
                className="rounded-xl border border-[#E9DDC5] p-2.5 text-[#26352B] hover:bg-[#F8F7F1]"
                title="Quick View"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                onClick={handleAdd}
                disabled={!inStock}
                className="btn-primary flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                {inStock ? "Add to Cart" : "Out of Stock"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card-organic group flex flex-col overflow-hidden p-3.5 transition-all duration-300 hover:-translate-y-1">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#F8F7F1]">
        <Link href={url} className="block h-full w-full">
          <img
            src={imgUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.isBestseller && (
            <span className="rounded-full bg-[#285943]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-xs">
              Bestseller
            </span>
          )}
          {product.isNewArrival && (
            <span className="rounded-full bg-[#6B9B65]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-xs">
              New
            </span>
          )}
          {discount > 0 && (
            <span className="rounded-full bg-[#E9DDC5]/95 px-2.5 py-0.5 text-[10px] font-bold text-[#26352B] backdrop-blur-xs">
              -{discount}%
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex flex-col gap-1.5 opacity-90 transition group-hover:opacity-100">
          <button
            onClick={() => toggleWishlist(product.id)}
            className={`rounded-full p-2 shadow-sm backdrop-blur-xs transition ${
              wishlisted ? "bg-[#285943] text-white" : "bg-white/90 text-[#26352B] hover:bg-white"
            }`}
            aria-label="Wishlist"
          >
            <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
          </button>
          <button
            onClick={() => setQuickViewSlug(product.slug)}
            className="rounded-full bg-white/90 p-2 text-[#26352B] shadow-sm backdrop-blur-xs transition hover:bg-white"
            aria-label="Quick View"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3.5 flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-xs text-[#6B9B65]">
            <span className="inline-flex items-center gap-1 font-medium">
              {product.isOrganicCertified && (
                <ShieldCheck className="h-3.5 w-3.5 text-[#285943]" />
              )}
              {product.category?.name || "Organic"}
            </span>
            <span className="flex items-center gap-1 font-medium text-[#26352B]">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {product.ratingAvg.toFixed(1)}
              {product.reviewCount > 0 && (
                <span className="text-[11px] text-[#26352B]/45">({product.reviewCount})</span>
              )}
            </span>
          </div>

          <Link
            href={url}
            className="mt-1.5 block font-serif text-base font-semibold leading-snug text-[#26352B] hover:text-[#285943]"
          >
            {product.name}
          </Link>
          <p className="mt-1 line-clamp-2 text-xs text-[#26352B]/65">
            {product.shortDescription}
          </p>

          {product.variants.length > 1 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {product.variants.slice(0, 3).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVarId(v.id)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                    v.id === variant.id
                      ? "border-[#285943] bg-[#285943]/10 text-[#285943]"
                      : "border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]/70 hover:border-[#6B9B65]"
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E9DDC5]/60 pt-3">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold text-[#285943]">
                {formatCurrency(variant.sellingPrice)}
              </span>
              {variant.mrp > variant.sellingPrice && (
                <span className="text-xs text-[#26352B]/45 line-through">
                  {formatCurrency(variant.mrp)}
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#26352B]/60">{variant.name}</span>
          </div>

          <button
            onClick={handleAdd}
            disabled={!inStock}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {inStock ? "Add" : "Sold Out"}
          </button>
        </div>
      </div>
    </div>
  );
}
