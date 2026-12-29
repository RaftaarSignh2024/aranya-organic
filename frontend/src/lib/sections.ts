export interface SectionConfig {
  key: string;
  eyebrow: string;
  title: string;
  visible: boolean;
  productIds: string[];
}

export const BUILTIN_SECTION_KEYS = [
  "categories",
  "bestsellers",
  "newArrivals",
  "featured",
] as const;

export const DEFAULT_HOMEPAGE_SECTIONS: SectionConfig[] = [
  {
    key: "categories",
    eyebrow: "Curated Pantry",
    title: "Shop by Organic Category",
    visible: true,
    productIds: [],
  },
  {
    key: "bestsellers",
    eyebrow: "Customer Favorites",
    title: "Best-Selling Organics",
    visible: true,
    productIds: [],
  },
  {
    key: "newArrivals",
    eyebrow: "Fresh This Season",
    title: "New Arrivals",
    visible: true,
    productIds: [],
  },
  {
    key: "featured",
    eyebrow: "Curated Selection",
    title: "Featured Harvests",
    visible: true,
    productIds: [],
  },
];

export interface TestimonialItem {
  id: string;
  name: string;
  city: string;
  quote: string;
  rating: number;
  visible: boolean;
}

export interface GuideItem {
  id: string;
  category: string;
  title: string;
  excerpt: string;
  visible: boolean;
}

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = [
  {
    id: "test-1",
    name: "Ananya Deshmukh",
    city: "Mumbai",
    quote:
      "The A2 Gir Cow Bilona Ghee has the exact grainy texture and aroma my grandmother used to make at home.",
    rating: 5,
    visible: true,
  },
  {
    id: "test-2",
    name: "Dr. Vikramaditya Rao",
    city: "Bengaluru",
    quote:
      "Finally a brand that shares real batch traceability and NMR purity data. Lakadong turmeric potency is unmatched.",
    rating: 5,
    visible: true,
  },
  {
    id: "test-3",
    name: "Meera Krishnan",
    city: "Chennai",
    quote:
      "Switched our entire kitchen to Aranya cold-pressed oils and unpolished dals. Delivery is always plastic-free and prompt.",
    rating: 5,
    visible: true,
  },
];

export const DEFAULT_GUIDES: GuideItem[] = [
  {
    id: "blog-1",
    category: "Ayurveda & Ghee",
    title: "Why Bilona-Churned A2 Ghee Retains More Butyrate",
    excerpt:
      "Slow-culturing whole A2 milk into curd before wooden-churning preserves fat-soluble vitamins and gut-nourishing short-chain fatty acids.",
    visible: true,
  },
  {
    id: "blog-2",
    category: "Raw Honey",
    title: "How to Identify Unheated Multiflora Forest Honey",
    excerpt:
      "Raw, unfiltered honey retains natural pollen, diastase enzymes, and gentle floral aromatics lost during industrial pasteurization.",
    visible: true,
  },
  {
    id: "blog-3",
    category: "Himalayan Tea",
    title: "First Flush vs. Whole-Leaf Green Tea: Brewing Temperatures",
    excerpt:
      "Steeping delicate single-estate Himalayan leaves at 80–85°C unlocks sweet vegetal notes without bitterness.",
    visible: true,
  },
];
