"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Leaf, Mail, Phone, MapPin, Award } from "lucide-react";

export function Footer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [contact, setContact] = useState({
    storeName: "Aranya Organics",
    logoUrl: "",
    phone: "+91 22 4890 1200",
    email: "care@aranyaorganics.in",
    address: "Bandra West, Mumbai 400050",
  });
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const loadSettings = () => {
      fetch("/api/storefront/settings", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((raw) => {
          const s = raw?.data?.settings ?? raw?.settings;
          if (!s) return;
          setLogoError(false);
          setContact({
            storeName: s.storeName || "Aranya Organics",
            logoUrl: (s.logoUrl || "").trim(),
            phone: s.supportPhone || "+91 22 4890 1200",
            email: s.supportEmail || "care@aranyaorganics.in",
            address: s.address || "Bandra West, Mumbai 400050",
          });
        })
        .catch(() => {});
    };
    loadSettings();
    window.addEventListener("aranya-theme-updated", loadSettings);
    return () => window.removeEventListener("aranya-theme-updated", loadSettings);
  }, []);

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    const res = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      setStatus("Thank you! You are subscribed to our harvest journal.");
      setEmail("");
    } else {
      setStatus("Please enter a valid email address.");
    }
  };

  return (
    <footer className="mt-20 border-t border-[#E9DDC5] bg-[#26352B] text-[#F8F7F1]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              {contact.logoUrl && !logoError ? (
                <img
                  src={contact.logoUrl}
                  alt={contact.storeName}
                  onError={() => setLogoError(true)}
                  className="h-9 w-9 rounded-xl bg-white/95 object-contain p-0.5"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6B9B65] text-white">
                  <Leaf className="h-5 w-5" />
                </div>
              )}
              <span className="font-serif text-xl font-bold">{contact.storeName}</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#E9DDC5]/80">
              Direct-from-farm certified organic foods, A2 Bilona dairy, and heirloom spices — lab-tested for purity and full traceability.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#6B9B65]/40 px-2.5 py-1 text-[#E9DDC5]">
                <Award className="h-3.5 w-3.5 text-[#6B9B65]" /> USDA Organic
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#6B9B65]/40 px-2.5 py-1 text-[#E9DDC5]">
                India Organic
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#6B9B65]/40 px-2.5 py-1 text-[#E9DDC5]">
                FSSAI Certified
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-serif text-base font-semibold text-white">Shop Categories</h4>
            <ul className="mt-4 space-y-2 text-sm text-[#E9DDC5]/80">
              <li><Link href="/organic-ghee/normal-a2-gir-cow-bilona-ghee" className="hover:text-white">Normal A2 Bilona Ghee</Link></li>
              <li><Link href="/organic-ghee/turmeric-infused-a2-bilona-ghee" className="hover:text-white">Turmeric Infused Ghee</Link></li>
              <li><Link href="/shop?category=tea-herbal-tea" className="hover:text-white">Variety of Teas</Link></li>
              <li><Link href="/shop?category=organic-honey" className="hover:text-white">Raw Organic Honey</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-base font-semibold text-white">Customer Care & Policies</h4>
            <ul className="mt-4 space-y-2 text-sm text-[#E9DDC5]/80">
              <li><Link href="/account" className="hover:text-white">Track Your Order</Link></li>
              <li><Link href="/shop" className="hover:text-white">Shipping & Delivery Policy</Link></li>
              <li><Link href="/return-policy" className="hover:text-white">Returns &amp; Refund Policy</Link></li>
              <li className="flex items-center gap-2 pt-2 text-xs">
                <Phone className="h-3.5 w-3.5 text-[#6B9B65]" /> {contact.phone}
              </li>
              <li className="flex items-center gap-2 text-xs">
                <Mail className="h-3.5 w-3.5 text-[#6B9B65]" /> {contact.email}
              </li>
              <li className="flex items-center gap-2 text-xs">
                <MapPin className="h-3.5 w-3.5 text-[#6B9B65]" /> {contact.address}
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-base font-semibold text-white">Harvest Journal Newsletter</h4>
            <p className="mt-3 text-sm text-[#E9DDC5]/80">
              Seasonal harvest updates, Ayurvedic recipes, and subscriber-only offers.
            </p>
            <form onSubmit={subscribe} className="mt-4 flex flex-col gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="rounded-xl border border-[#6B9B65]/40 bg-[#1d2921] px-3.5 py-2.5 text-sm text-white placeholder-[#E9DDC5]/40 outline-none focus:border-[#6B9B65]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#6B9B65] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5b8756]"
              >
                Subscribe
              </button>
            </form>
            {status && <p className="mt-2 text-xs text-[#E9DDC5]">{status}</p>}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#E9DDC5]/15 pt-6 text-xs text-[#E9DDC5]/60 sm:flex-row">
          <p>© {new Date().getFullYear()} Aranya Organics Pvt. Ltd. All rights reserved. GSTIN: 27AABCA1234D1Z9</p>
          <p>Privacy Policy · Terms of Service · Lab Purity Reports</p>
        </div>
      </div>
    </footer>
  );
}
