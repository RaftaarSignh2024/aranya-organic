import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Leaf,
  Repeat,
  ShieldCheck,
  Sprout,
  Star,
  Truck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { unwrapApi } from "@/lib/api";
import { DEFAULT_HOMEPAGE_SECTIONS, type SectionConfig } from "@/lib/sections";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductCard, type ProductCardData } from "@/components/store/ProductCard";

interface HomeCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
}

interface HomeBlog {
  id: string;
  category: string;
  title: string;
  excerpt: string;
}

const DEFAULT_BLOGS: HomeBlog[] = [
  {
    id: "blog-1",
    category: "Ayurveda & Ghee",
    title: "Why Bilona-Churned A2 Ghee Retains More Butyrate",
    excerpt:
      "Slow-culturing whole A2 milk into curd before wooden-churning preserves fat-soluble vitamins and gut-nourishing short-chain fatty acids.",
  },
  {
    id: "blog-2",
    category: "Raw Honey",
    title: "How to Identify Unheated Multiflora Forest Honey",
    excerpt:
      "Raw, unfiltered honey retains natural pollen, diastase enzymes, and gentle floral aromatics lost during industrial pasteurization.",
  },
  {
    id: "blog-3",
    category: "Himalayan Tea",
    title: "First Flush vs. Whole-Leaf Green Tea: Brewing Temperatures",
    excerpt:
      "Steeping delicate single-estate Himalayan leaves at 80–85°C unlocks sweet vegetal notes without bitterness.",
  },
];

export const dynamic = "force-dynamic";

async function getSafeBlogs(): Promise<HomeBlog[]> {
  if (!process.env.DATABASE_URL) return DEFAULT_BLOGS;
  try {
    const blogs = await prisma.blogPost.findMany({
      where: { isPublished: true },
      take: 3,
      orderBy: { publishedAt: "desc" },
    });
    return blogs.length ? blogs : DEFAULT_BLOGS;
  } catch {
    return DEFAULT_BLOGS;
  }
}

async function getHomeData() {
  const apiBase =
    process.env.NEST_BACKEND_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");

  if (apiBase) {
    try {
      const [catRes, prodRes, secRes] = await Promise.all([
        fetch(`${apiBase}/api/categories`, { cache: "no-store" }),
        fetch(`${apiBase}/api/products?limit=24`, { cache: "no-store" }),
        fetch(`${apiBase}/api/storefront/sections`, { cache: "no-store" }),
      ]);
      if (catRes.ok && prodRes.ok) {
        const catJson = await catRes.json();
        const prodJson = await prodRes.json();
        const secJson = secRes.ok ? await secRes.json() : { sections: DEFAULT_HOMEPAGE_SECTIONS };
        const catData = unwrapApi<{ categories?: HomeCategory[] }>(catJson);
        const prodData = unwrapApi<{ products?: ProductCardData[] }>(prodJson);
        const secData = unwrapApi<{ sections?: SectionConfig[] }>(secJson);
        const blogs = await getSafeBlogs();
        return {
          categories: (catData.categories || []) as HomeCategory[],
          products: (prodData.products || []) as ProductCardData[],
          sections: (secData.sections || DEFAULT_HOMEPAGE_SECTIONS) as SectionConfig[],
          blogs,
        };
      }
    } catch {
      // Fallback to Prisma if backend API is unreachable
    }
  }

  if (!process.env.DATABASE_URL) {
    return {
      categories: [] as HomeCategory[],
      products: [] as ProductCardData[],
      sections: DEFAULT_HOMEPAGE_SECTIONS,
      blogs: DEFAULT_BLOGS,
    };
  }

  try {
    const [categories, products, blogs, secSetting] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.product.findMany({
        where: { status: "PUBLISHED" },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: { where: { isActive: true }, orderBy: { weightGrams: "asc" } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.blogPost.findMany({
        where: { isPublished: true },
        take: 3,
        orderBy: { publishedAt: "desc" },
      }),
      prisma.storeSetting.findUnique({ where: { key: "homepage_sections" } }),
    ]);
    let sections = DEFAULT_HOMEPAGE_SECTIONS;
    if (secSetting?.value) {
      try {
        sections = JSON.parse(secSetting.value);
      } catch {
        // ignore
      }
    }
    return { categories, products, sections, blogs: blogs.length ? blogs : DEFAULT_BLOGS };
  } catch {
    return {
      categories: [] as HomeCategory[],
      products: [] as ProductCardData[],
      sections: DEFAULT_HOMEPAGE_SECTIONS,
      blogs: DEFAULT_BLOGS,
    };
  }
}

export default async function HomePage() {
  const { categories, products, sections, blogs } = await getHomeData();

  const pickProducts = (sec: SectionConfig) => {
    if (sec.productIds?.length) {
      const byId = sec.productIds
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean) as ProductCardData[];
      if (byId.length) return byId;
    }
    if (sec.key === "bestsellers") return products.filter((p) => p.isBestseller).slice(0, 4);
    if (sec.key === "newArrivals") return products.filter((p) => p.isNewArrival).slice(0, 4);
    if (sec.key === "featured") return products.filter((p) => p.isFeatured).slice(0, 4);
    return [];
  };

  const renderSection = (sec: SectionConfig) => {
    if (!sec.visible) return null;
    if (sec.key === "categories") {
      return (
        <section key={sec.key} className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#6B9B65]">{sec.eyebrow}</p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#26352B]">{sec.title}</h2>
            </div>
            <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#285943] hover:underline">
              View All Categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {categories.map((cat: HomeCategory) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                className="card-organic group overflow-hidden p-3.5 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F8F7F1]">
                  <img
                    src={cat.imageUrl || "/images/categories/organic-ghee.jpg"}
                    alt={cat.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-3 text-center">
                  <h3 className="font-serif text-xl font-bold text-[#26352B] group-hover:text-[#285943]">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#26352B]/65">
                    {cat.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#285943]">
                    Explore Collection <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      );
    }

    const secProducts = pickProducts(sec);
    if (secProducts.length === 0) return null;

    return (
      <section key={sec.key} className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#6B9B65]">{sec.eyebrow}</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#26352B]">{sec.title}</h2>
          </div>
          <Link
            href={sec.key === "newArrivals" ? "/shop?sort=newest" : sec.key === "bestsellers" ? "/shop?sort=popular" : "/shop"}
            className="text-sm font-semibold text-[#285943] hover:underline"
          >
            Explore All →
          </Link>
        </div>
        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {secProducts.map((p: ProductCardData) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    );
  };

  const firstTwo = sections.slice(0, 2);
  const restSections = sections.slice(2);

  return (
    <StoreShell>
      {/* 1. Premium Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#E9DDC5] bg-[#F8F7F1]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#6B9B65]/40 bg-white px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#285943]">
              <Sprout className="h-3.5 w-3.5 text-[#6B9B65]" />
              100% Certified Organic · Farm-to-Table Traceability
            </span>
            <h1 className="mt-6 font-serif text-4xl font-bold leading-[1.12] tracking-tight text-[#26352B] sm:text-5xl lg:text-6xl">
              Pure Harvests,{" "}
              <span className="text-[#285943]">Honest Nourishment</span> for Every Kitchen.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#26352B]/75 sm:text-lg">
              Small-batch Normal &amp; Turmeric-infused A2 Bilona ghee, single-estate Himalayan teas, and raw unfiltered forest honey — lab-tested and sourced directly from regenerative Indian farms.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/shop"
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold shadow-sm"
              >
                Shop Organic Harvest <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/shop?category=organic-ghee"
                className="inline-flex items-center gap-2 rounded-xl border border-[#285943]/30 bg-white px-6 py-3.5 text-sm font-semibold text-[#285943] hover:bg-[#E9DDC5]/40"
              >
                Explore Ghee, Tea &amp; Honey
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#E9DDC5] pt-6 sm:max-w-lg">
              <div>
                <p className="font-serif text-2xl font-bold text-[#285943]">120+</p>
                <p className="text-xs text-[#26352B]/65">Partner Organic Farms</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-[#285943]">Zero</p>
                <p className="text-xs text-[#26352B]/65">Pesticides & Hexane</p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-[#285943]">4.9★</p>
                <p className="text-xs text-[#26352B]/65">Customer Rating</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-[#E9DDC5] bg-white p-3 shadow-md">
              <div className="relative aspect-[4/4.2] overflow-hidden rounded-2xl">
                <img
                  src="/images/hero-organic.jpg"
                  alt="Aranya Organics — A2 Bilona Ghee, Turmeric Ghee, Himalayan Teas & Raw Honey"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/40 bg-[#F8F7F1]/90 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#285943]">Small-Batch Harvest</span>
                    <span className="rounded-full bg-[#285943] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      Lab Tested
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#26352B]/75">
                    Normal A2 Ghee · Turmeric Infused Ghee · Single-Estate Teas · Wild Forest Honey
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Admin-Managed Sections (First 2) */}
      {firstTwo.map((sec) => renderSection(sec))}

      {/* 4. Special Offers & Discounts Banner */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-6 rounded-3xl bg-[#285943] p-8 text-white md:grid-cols-3 md:p-10">
          <div className="md:col-span-2">
            <span className="rounded-full bg-[#6B9B65] px-3 py-1 text-xs font-semibold uppercase tracking-wider">
              Seasonal Harvest Offers
            </span>
            <h2 className="mt-4 font-serif text-3xl font-bold">
              Stock Up Your Clean Pantry & Save up to 15%
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#E9DDC5]/90">
              Apply code <strong className="text-white">WELCOME15</strong> for 15% off your first order (min ₹599) or <strong className="text-white">PURE200</strong> for ₹200 off orders above ₹1,999.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-3 md:items-end">
            <Link
              href="/shop?onSale=true"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E9DDC5] px-6 py-3.5 text-sm font-bold text-[#26352B] hover:bg-white"
            >
              View Special Offers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Dynamic Admin-Managed Sections (Remaining & Custom Sections) */}
      {restSections.map((sec) => renderSection(sec))}

      {/* 7 & 8. Organic Farming Story + Why Choose Us */}
      <section className="border-y border-[#E9DDC5] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#6B9B65]">
                Our Soil-First Philosophy
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-[#26352B]">
                From Regenerative Farms Straight to Your Table
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#26352B]/75">
                Every Aranya Organics jar carries a traceable batch number linking back to the exact farmer cooperative, harvest window, and third-party lab purity report. We never use chemical solvents, artificial polishing, or heat pasteurization.
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[
                  { icon: Leaf, title: "100% Certified Organic", desc: "NPOP, USDA & Jaivik Bharat compliant sourcing." },
                  { icon: ShieldCheck, title: "Lab-Tested Every Batch", desc: "NMR honey testing & pesticide residue screening." },
                  { icon: Truck, title: "Plastic-Light Packaging", desc: "Amber glass jars & recyclable craft pouches." },
                  { icon: Award, title: "Fair Farmer Pricing", desc: "28% above mandi rates paid directly to growers." },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-[#E9DDC5] bg-[#F8F7F1] p-4">
                    <item.icon className="h-5 w-5 text-[#285943]" />
                    <h3 className="mt-2 text-sm font-bold text-[#26352B]">{item.title}</h3>
                    <p className="mt-1 text-xs text-[#26352B]/70">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Subscription & Recurring Purchase Promotion */}
            <div className="rounded-3xl border border-[#E9DDC5] bg-[#E9DDC5]/45 p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#285943] px-3 py-1 text-xs font-semibold text-white">
                <Repeat className="h-3.5 w-3.5" /> Subscribe & Save 12%
              </div>
              <h3 className="mt-4 font-serif text-2xl font-bold text-[#26352B]">
                Monthly Organic Staples Plan
              </h3>
              <p className="mt-2 text-sm text-[#26352B]/75">
                Never run out of A2 Bilona Ghee, Raw Honey, or Unpolished Pulses. Schedule effortless monthly deliveries with priority batch allocation and free shipping.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-[#26352B]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#285943]" /> Extra 12% off on recurring pantry refills
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#285943]" /> Pause, skip, or reorder in one click from your Account
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#285943]" /> Guaranteed fresh-churned batch priority
                </li>
              </ul>
              <Link
                href="/shop"
                className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
              >
                Build Your Monthly Box <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9 & 10. Customer Testimonials & Certifications */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#6B9B65]">Trusted by 18,000+ Families</p>
          <h2 className="mt-1 font-serif text-3xl font-bold text-[#26352B]">Words from Our Community</h2>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            {
              name: "Ananya Deshmukh",
              city: "Mumbai",
              quote: "The A2 Gir Cow Bilona Ghee has the exact grainy texture and aroma my grandmother used to make at home.",
            },
            {
              name: "Dr. Vikramaditya Rao",
              city: "Bengaluru",
              quote: "Finally a brand that shares real batch traceability and NMR purity data. Lakadong turmeric potency is unmatched.",
            },
            {
              name: "Meera Krishnan",
              city: "Chennai",
              quote: "Switched our entire kitchen to Aranya cold-pressed oils and unpolished dals. Delivery is always plastic-free and prompt.",
            },
          ].map((t) => (
            <div key={t.name} className="card-organic p-6">
              <div className="flex gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#26352B]/80">“{t.quote}”</p>
              <p className="mt-4 text-sm font-bold text-[#26352B]">{t.name}</p>
              <p className="text-xs text-[#6B9B65]">{t.city} · Verified Buyer</p>
            </div>
          ))}
        </div>
      </section>

      {/* 11. Blog & Educational Articles */}
      <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#6B9B65]">Aranya Journal</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#26352B]">Food Wisdom & Purity Guides</h2>
          </div>
        </div>
        <div className="mt-7 grid gap-6 md:grid-cols-3">
          {blogs.map((b) => (
            <article key={b.id} className="card-organic overflow-hidden p-5">
              <span className="rounded-full bg-[#E9DDC5] px-2.5 py-1 text-[11px] font-semibold text-[#26352B]">
                {b.category}
              </span>
              <h3 className="mt-3 font-serif text-lg font-bold text-[#26352B]">{b.title}</h3>
              <p className="mt-2 text-sm text-[#26352B]/70">{b.excerpt}</p>
            </article>
          ))}
        </div>
      </section>
    </StoreShell>
  );
}
