"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Package, Tag } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency } from "@/lib/format";
import { unwrapApi } from "@/lib/api";

interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description: string;
  status: string;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  origin?: string;
  sourcingStory?: string;
  ingredients?: string;
  storageInstructions?: string;
  shelfLife?: string;
  certifications?: string;
  tags?: string[] | string;
  hsnCode: string;
  gstRate: number;
  seoTitle?: string;
  seoDescription?: string;
  category?: { name: string };
  brand?: { name: string } | null;
  images?: { url: string; alt?: string }[];
  variants: {
    id: string;
    name: string;
    sku: string;
    barcode: string;
    mrp: number;
    sellingPrice: number;
    costPrice: number;
    weightGrams: number;
    stock: number;
    minStockLevel: number;
  }[];
}

export default function AdminProductViewPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/products/${id}`, { credentials: "include" })
      .then(async (r) => {
        const raw = await r.json();
        if (!r.ok) throw new Error(raw.message || "Product not found");
        return unwrapApi<{ product: ProductDetail }>(raw);
      })
      .then((d) => setProduct(d.product))
      .catch((e) => setError(e.message));
  }, [id]);

  const storefrontUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <AdminShell
      title={product ? product.name : "Product Details"}
      subtitle={product ? `SKU catalog & specifications · ${product.category?.name || ""}` : "Loading..."}
      actions={
        <div className="flex gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Products
          </Link>
          {product && (
            <a
              href={`${storefrontUrl}/product/${product.slug}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <ExternalLink className="h-4 w-4" /> View on Storefront
            </a>
          )}
        </div>
      }
    >
      {error ? (
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-10 text-center text-sm text-rose-600">
          {error}
        </div>
      ) : !product ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      ) : (
        <div className="space-y-6">
          {/* Overview Card */}
          <div className="grid gap-6 rounded-2xl border border-[#E9DDC5] bg-white p-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <img
                src={product.images?.[0]?.url || "/images/categories/organic-ghee.jpg"}
                alt={product.name}
                className="aspect-square w-full rounded-2xl border border-[#E9DDC5] bg-[#F8F7F1] object-cover"
              />
            </div>

            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                  product.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}>
                  {product.status}
                </span>
                {product.isFeatured && (
                  <span className="rounded-full bg-[#285943] px-3 py-1 text-xs font-semibold text-white">Featured</span>
                )}
                {product.isBestseller && (
                  <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">Bestseller</span>
                )}
                <span className="rounded-full bg-[#F8F7F1] px-3 py-1 text-xs font-medium text-[#26352B]">
                  {product.category?.name}
                </span>
                {product.brand && (
                  <span className="rounded-full bg-[#E9DDC5] px-3 py-1 text-xs font-medium text-[#26352B]">
                    {product.brand.name}
                  </span>
                )}
              </div>

              <div>
                <h2 className="text-2xl font-bold text-[#26352B]">{product.name}</h2>
                <p className="mt-1 text-xs font-mono text-[#26352B]/60">Slug: /product/{product.slug}</p>
              </div>

              {product.shortDescription && (
                <p className="text-sm font-medium text-[#285943]">{product.shortDescription}</p>
              )}
              <p className="text-sm leading-relaxed text-[#26352B]/80">{product.description}</p>

              <div className="grid gap-3 pt-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-[#F8F7F1] p-3">
                  <p className="text-[#26352B]/60">Origin</p>
                  <p className="mt-0.5 font-semibold">{product.origin || "India"}</p>
                </div>
                <div className="rounded-xl bg-[#F8F7F1] p-3">
                  <p className="text-[#26352B]/60">GST &amp; HSN</p>
                  <p className="mt-0.5 font-semibold">{product.gstRate}% GST · HSN {product.hsnCode}</p>
                </div>
                <div className="rounded-xl bg-[#F8F7F1] p-3">
                  <p className="text-[#26352B]/60">Shelf Life</p>
                  <p className="mt-0.5 font-semibold">{product.shelfLife || "12 Months"}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Variants & Pricing Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
            <div className="border-b border-[#E9DDC5] px-5 py-3.5">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#26352B]">
                <Package className="h-4 w-4 text-[#285943]" /> Variants, Pricing &amp; Stock
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F1] text-[#26352B]/70">
                <tr>
                  <th className="p-3.5">Variant</th>
                  <th className="p-3.5">SKU</th>
                  <th className="p-3.5">Barcode</th>
                  <th className="p-3.5">MRP</th>
                  <th className="p-3.5">Selling Price</th>
                  <th className="p-3.5">Cost Price</th>
                  <th className="p-3.5">Margin</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DDC5]/60">
                {product.variants.map((v) => {
                  const margin =
                    v.sellingPrice > 0 && v.costPrice > 0
                      ? Math.round(((v.sellingPrice - v.costPrice) / v.sellingPrice) * 100)
                      : 0;
                  return (
                    <tr key={v.id}>
                      <td className="p-3.5 font-semibold">{v.name}</td>
                      <td className="p-3.5 font-mono text-[#285943]">{v.sku}</td>
                      <td className="p-3.5 font-mono text-[#26352B]/65">{v.barcode}</td>
                      <td className="p-3.5">{formatCurrency(v.mrp)}</td>
                      <td className="p-3.5 font-bold text-[#285943]">{formatCurrency(v.sellingPrice)}</td>
                      <td className="p-3.5">{formatCurrency(v.costPrice)}</td>
                      <td className="p-3.5">{margin}%</td>
                      <td className="p-3.5 font-bold">{v.stock}</td>
                      <td className="p-3.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          v.stock <= 0
                            ? "bg-rose-100 text-rose-700"
                            : v.stock <= v.minStockLevel
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}>
                          {v.stock <= 0 ? "Out of Stock" : v.stock <= v.minStockLevel ? "Low Stock" : "In Stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Ingredients, Certifications & SEO */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 text-xs space-y-2.5">
              <h3 className="text-sm font-bold text-[#285943]">Ingredients &amp; Quality</h3>
              <p><strong>Ingredients:</strong> {product.ingredients || "100% Certified Organic"}</p>
              <p><strong>Certifications:</strong> {product.certifications || "India Organic, FSSAI"}</p>
              <p><strong>Storage:</strong> {product.storageInstructions || "Store in a cool, dry place."}</p>
            </div>
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5 text-xs space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#285943]">
                <Tag className="h-4 w-4" /> SEO Metadata
              </h3>
              <p><strong>SEO Title:</strong> {product.seoTitle || product.name}</p>
              <p><strong>SEO Description:</strong> {product.seoDescription || product.shortDescription}</p>
              <p><strong>Tags:</strong> {Array.isArray(product.tags) ? product.tags.join(", ") : product.tags || "organic"}</p>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
