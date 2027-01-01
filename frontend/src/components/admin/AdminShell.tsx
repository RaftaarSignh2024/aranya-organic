"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  History,
  LayoutDashboard,
  LayoutTemplate,
  Leaf,
  LogOut,
  Megaphone,
  Menu,
  PackageCheck,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: PackageCheck },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/suppliers", label: "Suppliers", icon: Truck },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/returns", label: "Returns", icon: RotateCcw },
      { href: "/admin/sales", label: "Sales Reports", icon: BarChart3 },
      { href: "/admin/gst", label: "Tax / GST", icon: Receipt },
      { href: "/admin/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Storefront",
    items: [
      { href: "/admin/sections", label: "Storefront CMS", icon: LayoutTemplate },
      { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
      { href: "/admin/audit", label: "Activity Logs", icon: History },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

class AdminErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
          <p className="text-base font-bold text-rose-700">Unable to render this admin section</p>
          <p className="mt-1 text-xs text-[#26352B]/70">{this.state.error.message}</p>
          <button
            onClick={() => this.setState({ error: null })}
            className="btn-primary mt-4 rounded-xl px-5 py-2 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, logout } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickJump, setQuickJump] = useState("");

  useEffect(() => {
    if (!authLoading && (!user || !["ADMIN", "MANAGER", "STAFF"].includes(user.role))) {
      fetch("/api/auth/logout", { method: "POST", credentials: "include" })
        .catch(() => {})
        .finally(() => {
          window.location.replace(
            `/login?next=${encodeURIComponent(pathname || "/admin")}&reauth=1`
          );
        });
    }
  }, [user, authLoading, pathname, router]);

  if (authLoading || !user || !["ADMIN", "MANAGER", "STAFF"].includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7F1] text-sm text-[#26352B]/70">
        Redirecting to login...
      </div>
    );
  }

  const isItemActive = (href: string) =>
    pathname === href || (href !== "/admin" && pathname?.startsWith(`${href}/`));

  const jumpMatches = quickJump.trim()
    ? FLAT_NAV.filter((n) =>
        n.label.toLowerCase().includes(quickJump.trim().toLowerCase())
      )
    : [];

  return (
    <div className="flex min-h-screen bg-[#F8F7F1] text-[#26352B]">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-Over Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#26352B] text-[#F8F7F1] transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#E9DDC5]/15 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#6B9B65] text-white">
              <Leaf className="h-4 w-4" />
            </div>
            <p className="font-serif text-base font-bold">Aranya ERP</p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-[#E9DDC5]/80 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="no-scrollbar flex-1 space-y-3.5 overflow-y-auto px-3 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E9DDC5]/45">
                {group.label}
              </p>
              <div className="mt-1 space-y-0.5">
                {group.items.map((item) => {
                  const active = isItemActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[#285943] text-white shadow-sm ring-1 ring-[#6B9B65]/40"
                          : "text-[#E9DDC5]/80 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Sticky Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E9DDC5] bg-[#26352B] text-[#F8F7F1] lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="flex items-center gap-2.5 border-b border-[#E9DDC5]/15 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6B9B65] text-white shadow-sm">
            <Leaf className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="font-serif text-lg font-bold leading-tight">Aranya ERP</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#E9DDC5]/65">
              Operations Console
            </p>
          </div>
        </div>

        <nav className="no-scrollbar flex-1 space-y-3.5 overflow-y-auto px-3 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E9DDC5]/45">
                {group.label}
              </p>
              <div className="mt-1 space-y-0.5">
                {group.items.map((item) => {
                  const active = isItemActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[#285943] text-white shadow-sm ring-1 ring-[#6B9B65]/40"
                          : "text-[#E9DDC5]/80 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-[#E9DDC5]/15 p-3">
          <a
            href={process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}
            className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium text-[#E9DDC5]/80 hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" /> View Storefront
          </a>
          <button
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-white/5"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-[#E9DDC5] bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-2 text-[#26352B] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-serif text-xl font-bold text-[#26352B] sm:text-2xl">{title}</h1>
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live ERP
                </span>
              </div>
              {subtitle && <p className="mt-0.5 text-xs text-[#26352B]/65">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Quick Jump */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#26352B]/45" />
              <input
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
                placeholder="Jump to module..."
                className="w-44 rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#285943]"
              />
              {jumpMatches.length > 0 && (
                <div className="absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-[#E9DDC5] bg-white p-1 shadow-lg">
                  {jumpMatches.map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      onClick={() => setQuickJump("")}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#26352B] hover:bg-[#F8F7F1] hover:text-[#285943]"
                    >
                      <m.icon className="h-3.5 w-3.5 text-[#285943]" />
                      {m.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {actions}

            {user && (
              <div className="flex items-center gap-2 rounded-full border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1 text-xs font-semibold text-[#26352B]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#285943] text-[10px] font-bold uppercase text-white">
                  {user.name.charAt(0)}
                </span>
                <span className="hidden sm:inline">{user.name}</span>
                <span className="rounded-full bg-[#E9DDC5] px-1.5 py-0.5 text-[9px] font-bold text-[#285943]">
                  {user.role}
                </span>
              </div>
            )}
          </div>
        </header>

        {/* Mobile Quick Nav Pills */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#E9DDC5] bg-white px-4 py-2 lg:hidden">
          {FLAT_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isItemActive(item.href) ? "bg-[#285943] text-white" : "bg-[#F8F7F1] text-[#26352B]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <main className="flex-1 p-6">
          <AdminErrorBoundary>{children}</AdminErrorBoundary>
        </main>
      </div>
    </div>
  );
}
