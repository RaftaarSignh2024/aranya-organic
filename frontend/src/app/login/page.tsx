"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Leaf, Lock } from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextUrl = sp.get("next");
  const { user, authLoading, setAuthSession, refreshUser, showToast } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      if (nextUrl && nextUrl.startsWith("/")) {
        router.replace(nextUrl);
      } else if (
        ["ADMIN", "MANAGER", "STAFF"].includes(user.role) &&
        typeof window !== "undefined" &&
        window.location.port !== "3000"
      ) {
        router.replace("/admin");
      } else {
        router.replace("/account");
      }
    }
  }, [user, nextUrl, router]);

  if (authLoading || user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-[#26352B]/70">
        {user ? "Already signed in — redirecting to your account..." : "Checking session..."}
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const { ok, message, data } = await apiJson<{
        accessToken?: string;
        user: { id: string; email: string; name: string; phone?: string; role: string };
      }>(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login" ? { email, password } : { name, phone, email, password }
        ),
      });
      if (!ok) {
        setError(message || "Authentication failed");
      } else {
        setAuthSession(data.user, data.accessToken);
        await refreshUser();
        showToast(`Welcome, ${data.user.name}!`);
        if (nextUrl && nextUrl.startsWith("/")) {
          router.push(nextUrl);
        } else if (["ADMIN", "MANAGER", "STAFF"].includes(data.user.role)) {
          const isLocalStorefront =
            typeof window !== "undefined" && window.location.port === "3000";
          if (!isLocalStorefront) {
            router.push("/admin");
          } else {
            window.location.href = `${process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:4000"}/admin`;
          }
        } else {
          router.push("/account");
        }
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E9DDC5] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-center gap-2 text-[#285943]">
          <Leaf className="h-6 w-6" />
          <h1 className="font-serif text-2xl font-bold">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </h1>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-xl bg-[#F8F7F1] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`rounded-lg py-2 ${mode === "login" ? "bg-[#285943] text-white" : "text-[#26352B]"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`rounded-lg py-2 ${mode === "register" ? "bg-[#285943] text-white" : "text-[#26352B]"}`}
          >
            Register
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="text-xs font-semibold">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-semibold">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3.5 py-2.5 text-sm outline-none focus:border-[#285943]"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
          >
            <Lock className="h-4 w-4" />
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <StoreShell>
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading sign in...</div>}>
        <LoginForm />
      </Suspense>
    </StoreShell>
  );
}
