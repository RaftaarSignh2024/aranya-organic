"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, List, SlidersHorizontal, Search } from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductCard, type ProductCardData } from "@/components/store/ProductCard";
import { unwrapApi } from "@/lib/api";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}
interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

function ShopContent() {
  const sp = useSearchParams();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [q, setQ] = useState(sp.get("q") || "");
  const [category, setCategory] = useState(sp.get("category") || "");
  const [brand, setBrand] = useState("");
  const [maxPrice, setMaxPrice] = useState(3000);
  const [inStock, setInStock] = useState(false);
  const [onSale, setOnSale] = useState(sp.get("onSale") === "true");
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState(sp.get("sort") || "popular");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(sp.get("category") || "");
    setQ(sp.get("q") || "");
    setSort(sp.get("sort") || "popular");
    setOnSale(sp.get("onSale") === "true");
  }, [sp]);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ categories?: CategoryOption[]; brands?: BrandOption[] }>(raw);
        setCategories(d.categories || []);
        setBrands(d.brands || []);
      });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      q,
      category,
      brand,
      maxPrice: String(maxPrice),
      inStock: String(inStock),
      onSale: String(onSale),
      minRating: String(minRating),
      sort,
      page: String(page),
      limit: "9",
    });
    fetch(`/api/products?${params.toString()}`)
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ products?: ProductCardData[]; total?: number; totalPages?: number }>(raw);
        setProducts(d.products || []);
        setTotal(d.total || 0);
        setTotalPages(d.totalPages || 1);
        setLoading(false);
      });
  }, [q, category, brand, maxPrice, inStock, onSale, minRating, sort, page]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9DDC5] pb-6">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#26352B]">
            {categories.find((c) => c.slug === category)?.name || "All Organic Products"}
          </h1>
          <p className="mt-1 text-sm text-[#26352B]/65">
            Showing {products.length} of {total} certified organic harvests
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by keyword..."
              className="rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#285943]"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-sm text-[#26352B] outline-none focus:border-[#285943]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Customer Rating</option>
          </select>

          <div className="flex rounded-xl border border-[#E9DDC5] bg-white p-1">
            <button
              onClick={() => setLayout("grid")}
              className={`rounded-lg p-1.5 ${layout === "grid" ? "bg-[#285943] text-white" : "text-[#26352B]"}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setLayout("list")}
              className={`rounded-lg p-1.5 ${layout === "list" ? "bg-[#285943] text-white" : "text-[#26352B]"}`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className="space-y-6 lg:col-span-3">
          <div className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-base font-bold text-[#26352B]">
                <SlidersHorizontal className="h-4 w-4 text-[#285943]" /> Filters
              </h2>
              <button
                onClick={() => {
                  setCategory("");
                  setBrand("");
                  setMaxPrice(3000);
                  setInStock(false);
                  setOnSale(false);
                  setMinRating(0);
                  setQ("");
                  setPage(1);
                }}
                className="text-xs font-semibold text-[#285943] hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352B]/60">Category</h3>
              <div className="mt-2.5 space-y-1.5">
                <button
                  onClick={() => {
                    setCategory("");
                    setPage(1);
                  }}
                  className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${
                    category === "" ? "bg-[#285943] text-white" : "text-[#26352B] hover:bg-[#F8F7F1]"
                  }`}
                >
                  All Categories
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setCategory(c.slug);
                      setPage(1);
                    }}
                    className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${
                      category === c.slug ? "bg-[#285943] text-white" : "text-[#26352B] hover:bg-[#F8F7F1]"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26352B]/60">Brand</h3>
              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setPage(1);
                }}
                className="mt-2 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs outline-none"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>{b.name}</option>
                ))}
              </select>
            </div>

            <div className="mt-6">
              <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-[#26352B]/60">
                <span>Max Price</span>
                <span className="text-[#285943]">₹{maxPrice}</span>
              </div>
              <input
                type="range"
                min={200}
                max={3000}
                step={50}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(Number(e.target.value));
                  setPage(1);
                }}
                className="mt-2 w-full accent-[#285943]"
              />
            </div>

            <div className="mt-6 space-y-2.5 text-xs font-medium text-[#26352B]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="accent-[#285943]"
                />
                In Stock Only
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={onSale}
                  onChange={(e) => setOnSale(e.target.checked)}
                  className="accent-[#285943]"
                />
                Special Offers & Discounts
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={minRating >= 4}
                  onChange={(e) => setMinRating(e.target.checked ? 4 : 0)}
                  className="accent-[#285943]"
                />
                4★ & Above Rated
              </label>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-white/70" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-[#E9DDC5] bg-white p-12 text-center">
              <p className="font-serif text-xl font-bold text-[#26352B]">No matching organic products</p>
              <p className="mt-2 text-sm text-[#26352B]/65">Try adjusting your filters or search keyword.</p>
            </div>
          ) : (
            <div
              className={
                layout === "grid"
                  ? "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                  : "space-y-4"
              }
            >
              {products.map((p) => (
                <ProductCard key={p.id} product={p} layout={layout} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {[...Array(totalPages)].map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setPage(idx + 1)}
                  className={`h-9 w-9 rounded-xl text-sm font-semibold ${
                    page === idx + 1
                      ? "bg-[#285943] text-white"
                      : "border border-[#E9DDC5] bg-white text-[#26352B]"
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <StoreShell>
      <Suspense fallback={<div className="p-12 text-center">Loading organic catalog...</div>}>
        <ShopContent />
      </Suspense>
    </StoreShell>
  );
}
