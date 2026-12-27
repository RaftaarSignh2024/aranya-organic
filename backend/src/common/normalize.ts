export function withId<T extends { _id?: unknown }>(
  doc: T | null | undefined,
): (T & { id: string }) | null {
  if (!doc) return null;
  return { ...doc, id: String(doc._id) };
}

export function normalizeProduct(p: Record<string, any>) {
  if (!p) return null;
  const cat = p.categoryId && typeof p.categoryId === 'object' ? p.categoryId : null;
  const br = p.brandId && typeof p.brandId === 'object' ? p.brandId : null;
  return {
    ...p,
    id: String(p._id),
    category: cat
      ? { id: String(cat._id), name: cat.name, slug: cat.slug }
      : p.category,
    brand: br ? { id: String(br._id), name: br.name, slug: br.slug } : p.brand,
    images: (p.images || []).map((img: Record<string, any>) => ({
      ...img,
      id: img._id ? String(img._id) : undefined,
    })),
    variants: (p.variants || []).map((v: Record<string, any>) => ({
      ...v,
      id: String(v._id),
    })),
  };
}

export function normalizeOrder(o: Record<string, any>) {
  if (!o) return null;
  return {
    ...o,
    id: String(o._id),
    items: (o.items || []).map((i: Record<string, any>) => ({
      ...i,
      id: String(i._id),
      productId: String(i.productId),
      variantId: String(i.variantId),
    })),
    timeline: (o.timeline || []).map((t: Record<string, any>) => ({
      ...t,
      id: t._id ? String(t._id) : String(Math.random()),
    })),
  };
}
