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
