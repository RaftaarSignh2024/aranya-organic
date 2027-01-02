"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import { apiJson, setStoredToken } from "@/lib/api";

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantName: string;
  sku: string;
  image: string;
  price: number;
  mrp: number;
  gstRate: number;
  quantity: number;
  maxStock: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: string;
  segment?: string;
}

export interface PublicStoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  announcementBarEnabled: boolean;
  announcementBarText: string;
  themePrimary?: string;
  themeSecondary?: string;
  themeBackground?: string;
  themeSurface?: string;
  themeAccent?: string;
  themeText?: string;
}

const DEFAULT_PUBLIC_SETTINGS: PublicStoreSettings = {
  storeName: "Aranya Organics",
  tagline: "Pure · Traceable · Organic",
  logoUrl: "",
  supportEmail: "care@aranyaorganics.in",
  supportPhone: "+91 22 4890 1200",
  address: "Bandra West, Mumbai 400050",
  announcementBarEnabled: true,
  announcementBarText:
    "Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off",
};

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (v: boolean) => void;
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number, openDrawer?: boolean) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  user: AuthUser | null;
  authLoading: boolean;
  setAuthSession: (user: AuthUser, token?: string) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  quickViewSlug: string | null;
  setQuickViewSlug: (slug: string | null) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  storeSettings: PublicStoreSettings;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_KEY = "aranya_cart_v1";
const USER_CACHE_KEY = "aranya_user_v1";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [quickViewSlug, setQuickViewSlug] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [storeSettings, setStoreSettings] = useState<PublicStoreSettings>(
    DEFAULT_PUBLIC_SETTINGS
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCart(parsed.filter((i) => i && i.variantId && i.productId));
        }
      }
      const cachedUser = localStorage.getItem(USER_CACHE_KEY);
      if (cachedUser) {
        setUser(JSON.parse(cachedUser));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const setAuthSession = useCallback((nextUser: AuthUser, token?: string) => {
    setUser(nextUser);
    setAuthLoading(false);
    if (token) setStoredToken(token);
    try {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await apiJson<{ user: AuthUser | null }>("/api/auth/me");
      const verified = data.user || null;
      setUser(verified);
      try {
        if (verified) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(verified));
        else {
          localStorage.removeItem(USER_CACHE_KEY);
          setStoredToken(null);
        }
      } catch {
        // ignore
      }
      if (verified) {
        const w = await apiJson<{ items: { productId: string }[] }>("/api/account/wishlist");
        if (w.ok) {
          setWishlistIds((w.data.items || []).map((i) => i.productId));
        }
      } else {
        setWishlistIds([]);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const pathname = usePathname();

  const applyThemeColors = useCallback(
    (s: PublicStoreSettings) => {
      const primary = s.themePrimary || "#285943";
      const secondary = s.themeSecondary || "#6B9B65";
      const bg = s.themeBackground || "#F8F7F1";
      const surface = s.themeSurface || "#FFFFFF";
      const accent = s.themeAccent || "#E9DDC5";
      const text = s.themeText || "#26352B";

      const isAdminRoute = pathname?.startsWith("/admin");
      const root = document.documentElement;
      if (isAdminRoute) {
        root.style.setProperty("--primary", "#285943");
        root.style.setProperty("--secondary", "#6B9B65");
        root.style.setProperty("--bg-cream", "#F8F7F1");
        root.style.setProperty("--surface", "#FFFFFF");
        root.style.setProperty("--accent", "#E9DDC5");
        root.style.setProperty("--text-ink", "#26352B");
      } else {
        root.style.setProperty("--primary", primary);
        root.style.setProperty("--secondary", secondary);
        root.style.setProperty("--bg-cream", bg);
        root.style.setProperty("--surface", surface);
        root.style.setProperty("--accent", accent);
        root.style.setProperty("--text-ink", text);
      }

      const isCustomized =
        primary.toUpperCase() !== "#285943" ||
        secondary.toUpperCase() !== "#6B9B65" ||
        bg.toUpperCase() !== "#F8F7F1" ||
        surface.toUpperCase() !== "#FFFFFF" ||
        accent.toUpperCase() !== "#E9DDC5" ||
        text.toUpperCase() !== "#26352B";

      const styleId = "aranya-custom-theme";
      let el = document.getElementById(styleId) as HTMLStyleElement | null;
      if (isCustomized && !isAdminRoute) {
        if (!el) {
          el = document.createElement("style");
          el.id = styleId;
          document.head.appendChild(el);
        }
        el.textContent = `
          body { background-color: ${bg} !important; color: ${text} !important; }
          .bg-\\[\\#285943\\] { background-color: ${primary} !important; }
          .text-\\[\\#285943\\] { color: ${primary} !important; }
          .border-\\[\\#285943\\] { border-color: ${primary} !important; }
          .bg-\\[\\#6B9B65\\] { background-color: ${secondary} !important; }
          .text-\\[\\#6B9B65\\] { color: ${secondary} !important; }
          .bg-\\[\\#F8F7F1\\] { background-color: ${bg} !important; }
          .bg-\\[\\#E9DDC5\\] { background-color: ${accent} !important; }
          .border-\\[\\#E9DDC5\\] { border-color: ${accent} !important; }
          .text-\\[\\#26352B\\] { color: ${text} !important; }
          .card-organic { background-color: ${surface} !important; border-color: ${accent} !important; }
        `;
      } else if (el) {
        el.remove();
      }
    },
    [pathname]
  );

  const fetchStoreSettings = useCallback(async (bustCache = false) => {
    try {
      const res = await fetch("/api/storefront/settings", {
        cache: bustCache ? "no-store" : "default",
      });
      if (!res.ok) return;
      const raw = await res.json();
      const s = (raw?.data?.settings ?? raw?.settings) as PublicStoreSettings | undefined;
      if (!s) return;
      setStoreSettings((prev) => ({ ...prev, ...s }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchStoreSettings(false);
    const onThemeUpdated = () => fetchStoreSettings(true);
    window.addEventListener("aranya-theme-updated", onThemeUpdated);
    return () => window.removeEventListener("aranya-theme-updated", onThemeUpdated);
  }, [fetchStoreSettings]);

  useEffect(() => {
    applyThemeColors(storeSettings);
  }, [storeSettings, applyThemeColors]);

  const logout = async () => {
    await apiJson("/api/auth/logout", { method: "POST" });
    setStoredToken(null);
    try {
      localStorage.removeItem(USER_CACHE_KEY);
    } catch {
      // ignore
    }
    setUser(null);
    setWishlistIds([]);
    showToast("Signed out");
  };

  const addToCart = (item: Omit<CartItem, "quantity">, qty = 1, openDrawer = true) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.variantId === item.variantId);
      if (idx >= 0) {
        const copy = [...prev];
        const nextQty = Math.min(item.maxStock || 99, copy[idx].quantity + qty);
        copy[idx] = { ...copy[idx], quantity: nextQty };
        return copy;
      }
      return [...prev, { ...item, quantity: Math.min(item.maxStock || 99, qty) }];
    });
    showToast(`Added ${item.name} (${item.variantName}) to cart`);
    if (openDrawer) setIsCartOpen(true);
  };

  const updateQty = (variantId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.min(i.maxStock || 99, qty) }
          : i
      )
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = async (productId: string) => {
    if (!user) {
      showToast("Please sign in to save items to your wishlist");
      return;
    }
    const { ok, data } = await apiJson<{ wishlisted: boolean }>("/api/account/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    if (ok) {
      setWishlistIds((prev) =>
        data.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
      );
      showToast(data.wishlisted ? "Saved to wishlist" : "Removed from wishlist");
    }
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        user,
        authLoading,
        setAuthSession,
        refreshUser,
        logout,
        wishlistIds,
        toggleWishlist,
        quickViewSlug,
        setQuickViewSlug,
        toast,
        showToast,
        storeSettings,
      }}
    >
      {children}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#285943] px-4 py-3 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
