"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Leaf,
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  LogOut,
  Package,
  ChevronDown,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatCurrency, productHref } from "@/lib/format";
import { apiJson } from "@/lib/api";

interface SearchHit {
  id: string;
  name: string;
  slug: string;
  category?: { slug?: string };
  images: { url: string }[];
  variants: { sellingPrice: number }[];
}

export function Navbar() {
  const { cartCount, setIsCartOpen, user, authLoading, logout, wishlistIds } = useStore();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [showHits, setShowHits] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [announcement, setAnnouncement] = useState({
    enabled: true,
    text: "Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off",
  });
  const [brand, setBrand] = useState({
    storeName: "Aranya Organics",
    tagline: "Pure · Traceable · Organic",
    logoUrl: "",
  });
  const [logoError, setLogoError] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const loadSettings = () => {
      fetch("/api/storefront/settings", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((raw) => {
          const s = raw?.data?.settings ?? raw?.settings;
          if (!s) return;
          setAnnouncement({
            enabled: s.announcementBarEnabled !== false,
            text:
              s.announcementBarText ||
              "Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off",
          });
          setLogoError(false);
          setBrand({
            storeName: s.storeName || "Aranya Organics",
            tagline: s.tagline || "Pure · Traceable · Organic",
            logoUrl: (s.logoUrl || "").trim(),
          });
        })
        .catch(() => {});
    };
    loadSettings();
    window.addEventListener("aranya-theme-updated", loadSettings);
    return () => window.removeEventListener("aranya-theme-updated", loadSettings);
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (query.trim().length < 2) {
        setHits([]);
        return;
      }
      const { ok, data } = await apiJson<{ products: SearchHit[] }>(`/api/products?q=${encodeURIComponent(query)}&limit=5`);
      if (ok) {
        setHits(data.products || []);
        setShowHits(true);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowHits(false);
    router.push(`/shop?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E9DDC5]/80 bg-[#F8F7F1]/95 backdrop-blur-md">
      {announcement.enabled && (
        <div className="bg-[#285943] px-4 py-1.5 text-center text-xs font-medium tracking-wide text-[#F8F7F1]">
          {announcement.text}
        </div>
      )}

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-1.5 text-[#26352B] hover:bg-[#E9DDC5]/50 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex items-center gap-2.5">
            {brand.logoUrl && !logoError ? (
              <img
                src={brand.logoUrl}
                alt={brand.storeName}
                onError={() => setLogoError(true)}
                className="h-9 w-9 rounded-xl object-contain"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#285943] text-[#F8F7F1]">
                <Leaf className="h-5 w-5" />
              </div>
            )}
            <div>
              <span className="font-serif text-xl font-bold tracking-tight text-[#285943]">
                {brand.storeName}
              </span>
              {brand.tagline && (
                <span className="hidden text-[10px] uppercase tracking-[0.2em] text-[#6B9B65] sm:block">
                  {brand.tagline}
                </span>
              )}
            </div>
          </Link>
        </div>

        <nav className="hidden items-center gap-7 text-sm font-medium text-[#26352B] lg:flex">
          <Link href="/shop" className="whitespace-nowrap transition hover:text-[#285943]">
            Shop All
          </Link>
          <Link href="/shop?category=organic-ghee" className="whitespace-nowrap transition hover:text-[#285943]">
            Organic Ghee
          </Link>
          <Link href="/shop?category=tea-herbal-tea" className="whitespace-nowrap transition hover:text-[#285943]">
            Variety of Teas
          </Link>
          <Link href="/shop?category=organic-honey" className="whitespace-nowrap transition hover:text-[#285943]">
            Raw Honey
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <form onSubmit={handleSearch} className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/50" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => hits.length > 0 && setShowHits(true)}
              onBlur={() => setTimeout(() => setShowHits(false), 180)}
              placeholder="Search ghee, turmeric ghee, tea, honey..."
              className="w-56 rounded-full border border-[#E9DDC5] bg-white py-1.5 pl-9 pr-4 text-sm text-[#26352B] outline-none transition focus:w-64 focus:border-[#285943]"
            />
            {showHits && hits.length > 0 && (
              <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-[#E9DDC5] bg-white p-2 shadow-xl">
                {hits.map((h) => (
                  <Link
                    key={h.id}
                    href={productHref(h.slug, h.category?.slug)}
                    className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#F8F7F1]"
                  >
                    <img
                      src={h.images[0]?.url || "/images/categories/organic-grocery.svg"}
                      alt={h.name}
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#26352B]">{h.name}</p>
                      <p className="text-xs font-semibold text-[#285943]">
                        {formatCurrency(h.variants[0]?.sellingPrice || 0)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </form>

          <Link
            href="/account?tab=wishlist"
            className="relative rounded-full p-2 text-[#26352B] hover:bg-[#E9DDC5]/50"
            aria-label="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#6B9B65] text-[10px] font-bold text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                onBlur={() => setTimeout(() => setUserMenuOpen(false), 180)}
                className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#E9DDC5] bg-white px-2.5 py-1 text-sm font-medium text-[#26352B] transition hover:border-[#285943]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#285943] text-xs font-bold text-white uppercase">
                  {user.name.charAt(0)}
                </span>
                <span className="hidden sm:inline">{user.name.split(" ")[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#26352B]/60" />
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-52 rounded-2xl border border-[#E9DDC5] bg-white p-1.5 shadow-xl">
                  <div className="border-b border-[#E9DDC5]/70 px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#26352B]">{user.name}</p>
                    <p className="truncate text-[11px] text-[#26352B]/60">{user.email}</p>
                  </div>
                  <Link
                    href="/account"
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#26352B] hover:bg-[#F8F7F1]"
                  >
                    <User className="h-3.5 w-3.5 text-[#285943]" /> My Account
                  </Link>
                  <Link
                    href="/account"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#26352B] hover:bg-[#F8F7F1]"
                  >
                    <Package className="h-3.5 w-3.5 text-[#285943]" /> Orders &amp; Tracking
                  </Link>
                  <Link
                    href="/account?tab=wishlist"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#26352B] hover:bg-[#F8F7F1]"
                  >
                    <Heart className="h-3.5 w-3.5 text-[#285943]" /> Wishlist ({wishlistIds.length})
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setUserMenuOpen(false);
                      await logout();
                      router.push("/");
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-[#E9DDC5]/60 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : authLoading ? (
            <div className="h-8 w-20 animate-pulse rounded-full bg-[#E9DDC5]/60" />
          ) : (
            <Link
              href="/login"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#285943]/25 bg-white px-3 py-1.5 text-sm font-medium text-[#285943] transition hover:bg-[#285943] hover:text-white"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Sign In</span>
            </Link>
          )}

          <button
            onClick={() => setIsCartOpen(true)}
            className="relative flex items-center gap-2 rounded-full bg-[#285943] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#1f4735]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E9DDC5] px-1 text-xs font-bold text-[#285943]">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E9DDC5] bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link href="/shop" onClick={() => setMobileOpen(false)}>Shop All Products</Link>
            <Link href="/shop?category=organic-ghee" onClick={() => setMobileOpen(false)}>Normal & Turmeric Ghee</Link>
            <Link href="/shop?category=tea-herbal-tea" onClick={() => setMobileOpen(false)}>Variety of Teas</Link>
            <Link href="/shop?category=organic-honey" onClick={() => setMobileOpen(false)}>Raw Honey</Link>
          </div>
        </div>
      )}
    </header>
  );
}
