import Link from "next/link";
import { ArrowRight, RotateCcw, ShieldCheck } from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { prisma } from "@/lib/prisma";
import { unwrapApi } from "@/lib/api";
import { DEFAULT_RETURN_POLICY, type ReturnPolicyData } from "@/lib/policy";

export const dynamic = "force-dynamic";

async function getPolicy(): Promise<ReturnPolicyData> {
  const apiBase =
    process.env.NEST_BACKEND_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  if (apiBase) {
    try {
      const res = await fetch(`${apiBase}/api/storefront/return-policy`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = unwrapApi<{ policy?: ReturnPolicyData }>(await res.json());
        if (d?.policy) return d.policy;
      }
    } catch {
      // fallback
    }
  }

  if (process.env.DATABASE_URL) {
    try {
      const setting = await prisma.storeSetting.findUnique({
        where: { key: "return_policy" },
      });
      if (setting?.value) {
        return JSON.parse(setting.value) as ReturnPolicyData;
      }
    } catch {
      // fallback
    }
  }
  return DEFAULT_RETURN_POLICY;
}

export default async function ReturnPolicyPage() {
  const policy = await getPolicy();

  return (
    <StoreShell>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-[#E9DDC5] bg-white p-8 shadow-sm sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#285943]/10 px-3.5 py-1 text-xs font-semibold text-[#285943]">
            <ShieldCheck className="h-4 w-4" /> Aranya Purity Promise
          </div>
          <h1 className="mt-4 text-3xl font-bold text-[#26352B] sm:text-4xl">
            {policy.title}
          </h1>
          <p className="mt-1 text-xs text-[#26352B]/55">
            Last updated: {policy.lastUpdated}
          </p>

          <div className="mt-6 rounded-2xl border border-[#E9DDC5] bg-[#F8F7F1] p-5 text-sm leading-relaxed text-[#26352B]/85">
            {policy.summary}
          </div>

          <div className="mt-8 space-y-6">
            {(policy.sections || []).map((sec, idx) => (
              <section key={idx} className="border-b border-[#E9DDC5]/60 pb-5 last:border-b-0">
                <h2 className="text-lg font-bold text-[#285943]">{sec.heading}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#26352B]/80">
                  {sec.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#285943] p-6 text-white">
            <div className="flex items-center gap-3">
              <RotateCcw className="h-6 w-6 text-[#E9DDC5]" />
              <div>
                <p className="text-sm font-bold">Need to raise a return request?</p>
                <p className="text-xs text-[#E9DDC5]/85">
                  Visit your Orders page or write to care@aranyaorganics.in
                </p>
              </div>
            </div>
            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9DDC5] px-4 py-2.5 text-xs font-bold text-[#26352B] hover:bg-white"
            >
              Go to My Orders <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
