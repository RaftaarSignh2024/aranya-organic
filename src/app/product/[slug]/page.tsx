"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from "lucide-react";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductCard, type ProductCardData } from "@/components/store/ProductCard";
import { useStore } from "@/components/providers/StoreProvider";
import { calculateDiscountPct, formatCurrency, formatDate } from "@/lib/format";
import { apiJson, unwrapApi } from "@/lib/api";

interface ProductDetail extends ProductCardData {
  description: string;
  origin: string;
  sourcingStory: string;
  ingredients: string;
  nutritionalInfo: string;
  storageInstructions: string;
  manufacturingInfo: string;
  shelfLife: string;
  certifications: string;
  hsnCode: string;
  brand?: { name: string };
  reviews: {
    id: string;
    rating: number;
    title?: string;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: string;
    user: { name: string };
  }[];
}

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart, wishlistIds, toggleWishlist, user, showToast } = useStore();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductCardData[]>([]);
  const [fbt, setFbt] = useState<ProductCardData[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [qty, setQty] = useState(1);

  const [pincode, setPincode] = useState("");
  const [pinResult, setPinResult] = useState<{
    serviceable?: boolean;
    city?: string;
    deliveryDays?: number;
    codAvailable?: boolean;
    error?: string;
  } | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  useEffect(() => {
    fetch(`/api/products/${slug}`)
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{ product?: ProductDetail; related?: ProductCardData[]; frequentlyBought?: ProductCardData[] }>(raw);
        if (d.product) {
          setProduct(d.product);
          setRelated(d.related || []);
          setFbt(d.frequentlyBought || []);
          const def =
            d.product.variants.find((v: { isDefault: boolean }) => v.isDefault) ||
            d.product.variants[0];
          setSelectedVariantId(def?.id || "");
        }
      });
  }, [slug]);

  const checkPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message, data } = await apiJson<{
      serviceable?: boolean;
      city?: string;
      deliveryDays?: number;
      codAvailable?: boolean;
    }>(`/api/pincode/check?pincode=${encodeURIComponent(pincode)}`);
    setPinResult(ok ? data : { serviceable: false, error: message });
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, message, data } = await apiJson<{ review: ProductDetail["reviews"][0] }>(`/api/products/${slug}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      }),
    });
    if (ok && product) {
      setProduct({ ...product, reviews: [data.review, ...product.reviews] });
      setReviewTitle("");
      setReviewComment("");
      showToast(message || "Thank you for your review!");
    } else {
      showToast(message || "Could not submit review");
    }
  };

  if (!product) {
    return (
      <StoreShell>
        <div className="mx-auto max-w-7xl px-4 py-20 text-center text-sm text-[#26352B]/65">
          Loading organic product details...
        </div>
      </StoreShell>
    );
  }

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const discount = variant ? calculateDiscountPct(variant.mrp, variant.sellingPrice) : 0;
  const imgUrl = product.images[0]?.url || "/images/categories/organic-grocery.svg";
  const wishlisted = wishlistIds.includes(product.id);

  let nutritionObj: Record<string, string> = {};
  try {
    if (product.nutritionalInfo) nutritionObj = JSON.parse(product.nutritionalInfo);
  } catch {
    // ignore
  }

  const handleAdd = (buyNow = false) => {
    if (!variant || variant.stock <= 0) return;
    addToCart(
      {
        productId: product.id,
        variantId: variant.id,
        slug: product.slug,
        name: product.name,
        variantName: variant.name,
        sku: variant.sku,
        image: imgUrl,
        price: variant.sellingPrice,
        mrp: variant.mrp,
        gstRate: product.gstRate,
        maxStock: variant.stock,
      },
      qty,
      !buyNow
    );
    if (buyNow) router.push("/checkout");
  };

  return (
    <StoreShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {/* Main Product Section */}
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-[#E9DDC5] bg-white p-6">
              <img
                src={imgUrl}
                alt={product.name}
                className="aspect-square w-full rounded-2xl object-contain"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#285943]/10 px-3 py-1 font-semibold text-[#285943]">
                {product.category?.name}
              </span>
              {product.brand && (
                <span className="rounded-full bg-[#E9DDC5] px-3 py-1 font-semibold text-[#26352B]">
                  {product.brand.name}
                </span>
              )}
              <span className="flex items-center gap-1 font-semibold text-[#26352B]">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {product.ratingAvg.toFixed(1)} ({product.reviews.length} reviews)
              </span>
            </div>

            <h1 className="mt-3 font-serif text-3xl font-bold text-[#26352B] sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#26352B]/75">
              {product.description}
            </p>

            {/* Price & GST */}
            {variant && (
              <div className="mt-5 rounded-2xl border border-[#E9DDC5] bg-white p-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-bold text-[#285943]">
                    {formatCurrency(variant.sellingPrice)}
                  </span>
                  {variant.mrp > variant.sellingPrice && (
                    <span className="text-base text-[#26352B]/45 line-through">
                      MRP {formatCurrency(variant.mrp)}
                    </span>
                  )}
                  {discount > 0 && (
                    <span className="rounded-full bg-[#6B9B65] px-2.5 py-0.5 text-xs font-bold text-white">
                      Save {discount}%
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#26352B]/65">
                  Inclusive of {product.gstRate}% GST (HSN: {product.hsnCode}) · SKU:{" "}
                  <span className="font-mono">{variant.sku}</span>
                </p>
              </div>
            )}

            {/* Variant Selector */}
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#26352B]/70">
                Choose Pack Size
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-xl border px-4 py-2.5 text-left transition ${
                      v.id === variant?.id
                        ? "border-[#285943] bg-[#285943] text-white"
                        : "border-[#E9DDC5] bg-white text-[#26352B] hover:border-[#6B9B65]"
                    }`}
                  >
                    <div className="text-xs font-bold">{v.name}</div>
                    <div className="text-[11px] opacity-85">{formatCurrency(v.sellingPrice)}</div>
                  </button>
                ))}
              </div>
              {variant && (
                <p className="mt-2 text-xs font-semibold">
                  {variant.stock > 10 ? (
                    <span className="text-[#285943]">In Stock ({variant.stock} units ready to ship)</span>
                  ) : variant.stock > 0 ? (
                    <span className="text-amber-700">Only {variant.stock} left in stock!</span>
                  ) : (
                    <span className="text-rose-600">Currently Out of Stock</span>
                  )}
                </p>
              )}
            </div>

            {/* Quantity + Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-xl border border-[#E9DDC5] bg-white">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="p-3 hover:bg-[#F8F7F1]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-bold">{qty}</span>
                <button
                  onClick={() => setQty(Math.min(variant?.stock || 1, qty + 1))}
                  className="p-3 hover:bg-[#F8F7F1]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                onClick={() => handleAdd(false)}
                disabled={!variant || variant.stock <= 0}
                className="btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" /> Add to Cart
              </button>

              <button
                onClick={() => handleAdd(true)}
                disabled={!variant || variant.stock <= 0}
                className="flex items-center gap-2 rounded-xl border border-[#285943] bg-[#E9DDC5]/50 px-5 py-3.5 text-sm font-bold text-[#285943] hover:bg-[#E9DDC5] disabled:opacity-50"
              >
                <Zap className="h-4 w-4" /> Buy Now
              </button>

              <button
                onClick={() => toggleWishlist(product.id)}
                className={`rounded-xl border p-3.5 ${
                  wishlisted
                    ? "border-[#285943] bg-[#285943] text-white"
                    : "border-[#E9DDC5] bg-white text-[#26352B]"
                }`}
                aria-label="Toggle wishlist"
              >
                <Heart className={`h-5 w-5 ${wishlisted ? "fill-current" : ""}`} />
              </button>
            </div>

            {/* PIN Code Availability Checker */}
            <div className="mt-6 rounded-2xl border border-[#E9DDC5] bg-white p-4">
              <form onSubmit={checkPin} className="flex flex-wrap items-center gap-2">
                <MapPin className="h-4 w-4 text-[#285943]" />
                <span className="text-xs font-semibold text-[#26352B]">Check Delivery:</span>
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Enter 6-digit PIN (e.g. 400001)"
                  className="flex-1 rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-1.5 text-xs outline-none focus:border-[#285943]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#285943] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Check
                </button>
              </form>
              {pinResult && (
                <p className="mt-2 text-xs">
                  {pinResult.serviceable ? (
                    <span className="flex items-center gap-1.5 font-medium text-[#285943]">
                      <Truck className="h-3.5 w-3.5" />
                      Deliverable to {pinResult.city} in {pinResult.deliveryDays} days ·{" "}
                      {pinResult.codAvailable ? "COD Available" : "Prepaid Only"}
                    </span>
                  ) : (
                    <span className="text-rose-600">{pinResult.error}</span>
                  )}
                </p>
              )}
            </div>

            {/* Traceability, Ingredients & Nutrition */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
                <h3 className="flex items-center gap-1.5 font-bold text-[#285943]">
                  <Award className="h-4 w-4" /> Origin & Sourcing
                </h3>
                <p className="mt-1.5 font-semibold text-[#26352B]">{product.origin}</p>
                <p className="mt-1 text-[#26352B]/70">{product.sourcingStory}</p>
              </div>
              <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4 text-xs">
                <h3 className="flex items-center gap-1.5 font-bold text-[#285943]">
                  <ShieldCheck className="h-4 w-4" /> Ingredients & Storage
                </h3>
                <p className="mt-1.5 text-[#26352B]">{product.ingredients}</p>
                <p className="mt-1 text-[#26352B]/70">
                  {product.storageInstructions} · Shelf life: {product.shelfLife}
                </p>
              </div>
            </div>

            {Object.keys(nutritionObj).length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#E9DDC5] bg-white p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#285943]">
                  Nutritional Information (per 100g)
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries(nutritionObj).map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-[#F8F7F1] p-2.5">
                      <p className="text-[11px] text-[#26352B]/60">{k}</p>
                      <p className="text-xs font-bold text-[#26352B]">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-16 border-t border-[#E9DDC5] pt-10">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-serif text-2xl font-bold text-[#26352B]">Customer Reviews</h2>
              <p className="mt-1 text-sm text-[#26352B]/65">
                Verified feedback from Aranya Organics households.
              </p>

              <form
                onSubmit={submitReview}
                className="mt-5 space-y-3 rounded-2xl border border-[#E9DDC5] bg-white p-5"
              >
                <h3 className="text-sm font-bold text-[#26352B]">Write a Review</h3>
                {!user && (
                  <p className="text-xs text-amber-700">Sign in to post a verified review.</p>
                )}
                <div>
                  <label className="text-xs font-medium">Rating</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm"
                  >
                    <option value={5}>5 Stars — Exceptional</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Review headline"
                  className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
                <textarea
                  required
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience..."
                  className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm outline-none"
                />
                <button
                  type="submit"
                  className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold"
                >
                  Submit Review
                </button>
              </form>
            </div>

            <div className="space-y-4 lg:col-span-7">
              {product.reviews.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[#E9DDC5] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#26352B]">{r.user.name}</span>
                      {r.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#285943]/10 px-2 py-0.5 text-[10px] font-semibold text-[#285943]">
                          <CheckCircle2 className="h-3 w-3" /> Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#26352B]/50">{formatDate(r.createdAt)}</span>
                  </div>
                  <div className="mt-1.5 flex gap-0.5 text-amber-400">
                    {[...Array(r.rating)].map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  {r.title && <p className="mt-2 text-sm font-semibold text-[#26352B]">{r.title}</p>}
                  <p className="mt-1 text-sm text-[#26352B]/75">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Frequently Bought Together & Related */}
        {fbt.length > 0 && (
          <section className="mt-16">
            <h2 className="font-serif text-2xl font-bold text-[#26352B]">Frequently Bought Together</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {fbt.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-2xl font-bold text-[#26352B]">Related Organic Harvests</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </StoreShell>
  );
}
