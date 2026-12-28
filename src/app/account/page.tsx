"use client";

export const dynamic = "force-dynamic";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Heart,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  User,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard, type ProductCardData } from "@/components/store/ProductCard";
import { apiJson, unwrapApi } from "@/lib/api";
import {
  formatCurrency,
  formatDate,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
} from "@/lib/format";

interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  trackingNumber?: string;
  courierName?: string;
  items: {
    id: string;
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
    totalPrice: number;
    product?: { slug: string; images: { url: string }[] };
  }[];
  timeline: { id: string; status: string; note?: string; createdAt: string }[];
}

interface AddressItem {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

export default function AccountPage() {
  const { user, logout, addToCart, showToast, refreshUser } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "addresses" | "wishlist" | "profile">("orders");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [wishlist, setWishlist] = useState<{ id: string; product: ProductCardData }[]>([]);

  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");

  const [newAddr, setNewAddr] = useState({
    label: "Home",
    fullName: "",
    phone: "",
    line1: "",
    city: "",
    state: "",
    pincode: "",
  });

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || "");

    fetch("/api/account/orders").then((r) => r.json()).then((raw) => setOrders(unwrapApi<{ orders?: CustomerOrder[] }>(raw).orders || []));
    fetch("/api/account/addresses").then((r) => r.json()).then((raw) => setAddresses(unwrapApi<{ addresses?: AddressItem[] }>(raw).addresses || []));
    fetch("/api/account/wishlist").then((r) => r.json()).then((raw) => setWishlist(unwrapApi<{ items?: { id: string; product: ProductCardData }[] }>(raw).items || []));
  }, [user]);

  if (!user) {
    return (
      <StoreShell>
        <div className="mx-auto max-w-xl px-4 py-20 text-center">
          <h1 className="font-serif text-2xl font-bold text-[#26352B]">Sign in to view your account</h1>
          <Link href="/login" className="btn-primary mt-5 inline-block rounded-xl px-6 py-3 text-sm font-semibold">
            Sign In / Register
          </Link>
        </div>
      </StoreShell>
    );
  }

  const handleReorder = (o: CustomerOrder) => {
    for (const item of o.items) {
      addToCart(
        {
          productId: item.productId,
          variantId: item.variantId,
          slug: item.product?.slug || "",
          name: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          image: item.product?.images?.[0]?.url || "/images/categories/organic-grocery.svg",
          price: item.unitPrice,
          mrp: item.unitPrice,
          gstRate: item.gstRate,
          maxStock: 50,
        },
        item.quantity
      );
    }
  };

  const requestReturn = async (orderId: string) => {
    const reason = window.prompt("Please enter reason for return/refund:");
    if (!reason) return;
    const { ok, message } = await apiJson("/api/account/returns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, reason }),
    });
    if (ok) {
      showToast(message || "Return request submitted");
      const r = await apiJson<{ orders?: CustomerOrder[] }>("/api/account/orders");
      setOrders(r.data.orders || []);
    } else {
      showToast(message);
    }
  };

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, data, message } = await apiJson<{ address: AddressItem }>("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddr),
    });
    if (ok) {
      setAddresses([data.address, ...addresses]);
      setNewAddr({ label: "Home", fullName: "", phone: "", line1: "", city: "", state: "", pincode: "" });
      showToast(message || "Address saved");
    } else {
      showToast(message);
    }
  };

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profileName, phone: profilePhone }),
    });
    if (res.ok) {
      await refreshUser();
      showToast("Profile updated");
    }
  };

  return (
    <StoreShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9DDC5] pb-6">
          <div>
            <h1 className="font-serif text-3xl font-bold text-[#26352B]">Hello, {user.name}</h1>
            <p className="text-sm text-[#26352B]/65">{user.email}</p>
          </div>
          <button
            onClick={async () => {
              await logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E9DDC5] bg-white px-4 py-2 text-xs font-semibold text-[#26352B] hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { id: "orders", label: "Orders & Tracking", icon: Package },
            { id: "wishlist", label: "Wishlist", icon: Heart },
            { id: "addresses", label: "Address Book", icon: MapPin },
            { id: "profile", label: "Profile", icon: User },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                tab === t.id
                  ? "bg-[#285943] text-white"
                  : "border border-[#E9DDC5] bg-white text-[#26352B]"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div className="mt-6 space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-10 text-center text-sm text-[#26352B]/65">
                You have not placed any orders yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="rounded-2xl border border-[#E9DDC5] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DDC5] pb-4">
                    <div>
                      <p className="font-serif text-lg font-bold text-[#26352B]">{o.orderNumber}</p>
                      <p className="text-xs text-[#26352B]/60">
                        Placed on {formatDate(o.createdAt)} · {o.paymentMethod} ({o.paymentStatus})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${ORDER_STATUS_COLORS[o.status] || ""}`}>
                        {ORDER_STATUS_LABELS[o.status] || o.status}
                      </span>
                      <span className="text-base font-bold text-[#285943]">{formatCurrency(o.totalAmount)}</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {o.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <span>
                          {item.productName} <span className="text-xs text-[#26352B]/60">({item.variantName} × {item.quantity})</span>
                        </span>
                        <span className="font-semibold">{formatCurrency(item.totalPrice)}</span>
                      </div>
                    ))}
                  </div>

                  {o.timeline.length > 0 && (
                    <div className="mt-4 rounded-xl bg-[#F8F7F1] p-3 text-xs">
                      <p className="font-bold text-[#285943]">Order Timeline:</p>
                      <div className="mt-1.5 flex flex-wrap gap-3">
                        {o.timeline.map((t) => (
                          <span key={t.id} className="text-[#26352B]/75">
                            • {ORDER_STATUS_LABELS[t.status] || t.status} ({formatDate(t.createdAt)})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <a
                      href={`/api/orders/${o.id}/invoice`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
                    >
                      <FileText className="h-3.5 w-3.5" /> Download Invoice
                    </a>
                    <button
                      onClick={() => handleReorder(o)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#285943] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Reorder
                    </button>
                    {o.status === "DELIVERED" && (
                      <button
                        onClick={() => requestReturn(o.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Request Return
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "wishlist" && (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {wishlist.length === 0 ? (
              <p className="text-sm text-[#26352B]/65">Your wishlist is empty.</p>
            ) : (
              wishlist.map((w) => <ProductCard key={w.id} product={w.product} />)
            )}
          </div>
        )}

        {tab === "addresses" && (
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div className="space-y-3">
              {addresses.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-3 rounded-2xl border border-[#E9DDC5] bg-white p-4 text-sm">
                  <div>
                    <span className="rounded-full bg-[#E9DDC5] px-2.5 py-0.5 text-[11px] font-bold">{a.label}</span>
                    <p className="mt-2 font-bold">{a.fullName} · {a.phone}</p>
                    <p className="text-[#26352B]/75">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
                  </div>
                  <button
                    onClick={async () => {
                      const res = await fetch(`/api/account/addresses?id=${encodeURIComponent(a.id)}`, { method: "DELETE" });
                      if (res.ok) {
                        setAddresses(addresses.filter((item) => item.id !== a.id));
                        showToast("Address removed");
                      }
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={saveAddress} className="space-y-3 rounded-2xl border border-[#E9DDC5] bg-white p-5">
              <h3 className="font-serif text-lg font-bold">Add New Address</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Full Name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input required placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input required placeholder="Address Line 1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} className="sm:col-span-2 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input required placeholder="PIN Code" value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold">Save Address</button>
            </form>
          </div>
        )}

        {tab === "profile" && (
          <form onSubmit={updateProfile} className="mt-6 max-w-md space-y-4 rounded-2xl border border-[#E9DDC5] bg-white p-6">
            <h3 className="font-serif text-lg font-bold">Profile Details</h3>
            <div>
              <label className="text-xs font-semibold">Full Name</label>
              <input value={profileName} onChange={(e) => setProfileName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold">Phone</label>
              <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold">Update Profile</button>
          </form>
        )}
      </div>
    </StoreShell>
  );
}
