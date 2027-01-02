export function productHref(slug: string, categorySlug?: string | null): string {
  return `/${categorySlug || "organic"}/${slug}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function calculateDiscountPct(mrp: number, sellingPrice: number): number {
  if (!mrp || mrp <= sellingPrice) return 0;
  return Math.round(((mrp - sellingPrice) / mrp) * 100);
}

export function calculateGstBreakdown(
  inclusiveAmount: number,
  gstRate: number,
  customerState: string,
  storeState = "Maharashtra"
) {
  const gstAmount = Number(((inclusiveAmount * gstRate) / (100 + gstRate)).toFixed(2));
  const isIntraState =
    customerState.trim().toLowerCase() === storeState.trim().toLowerCase();
  return {
    gstAmount,
    cgstAmount: isIntraState ? Number((gstAmount / 2).toFixed(2)) : 0,
    sgstAmount: isIntraState ? Number((gstAmount / 2).toFixed(2)) : 0,
    igstAmount: isIntraState ? 0 : gstAmount,
  };
}

export const ORDER_STATUSES = [
  "NEW_ORDER",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
] as const;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  NEW_ORDER: "New Order",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return Requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  NEW_ORDER: "bg-blue-50 text-blue-700 border-blue-200",
  CONFIRMED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PROCESSING: "bg-amber-50 text-amber-700 border-amber-200",
  PACKED: "bg-purple-50 text-purple-700 border-purple-200",
  SHIPPED: "bg-cyan-50 text-cyan-700 border-cyan-200",
  OUT_FOR_DELIVERY: "bg-teal-50 text-teal-700 border-teal-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  RETURN_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  RETURNED: "bg-stone-100 text-stone-700 border-stone-300",
  REFUNDED: "bg-slate-100 text-slate-700 border-slate-300",
};
