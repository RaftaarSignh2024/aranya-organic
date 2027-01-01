"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Eye,
  FolderPlus,
  Plus,
  Search,
  Star,
  Upload,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatCurrency } from "@/lib/format";
import { useStore } from "@/components/providers/StoreProvider";
import { apiJson, unwrapApi } from "@/lib/api";

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  status: string;
  isFeatured: boolean;
  isBestseller: boolean;
  gstRate: number;
  hsnCode: string;
  category: { id: string; name: string };
  brand?: { id: string; name: string } | null;
  images?: { url: string }[];
  variants: {
    id: string;
    name: string;
    sku: string;
    barcode: string;
    mrp: number;
    sellingPrice: number;
    costPrice: number;
    stock: number;
    minStockLevel?: number;
  }[];
}

export default function AdminProductsPage() {
  const { showToast } = useStore();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [highlightFilter, setHighlightFilter] = useState("");
  const [gstFilter, setGstFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showCatModal, setShowCatModal] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file (PNG, JPG, WebP)");
      return;
    }
    setUploadingImg(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
          showToast("Image uploaded and ready");
        }
        setUploadingImg(false);
      };
      img.onerror = () => {
        setUploadingImg(false);
        showToast("Could not read image file");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const [form, setForm] = useState({
    id: "",
    name: "",
    shortDescription: "",
    description: "",
    categoryId: "",
    brandId: "",
    status: "PUBLISHED",
    gstRate: 5,
    hsnCode: "0901",
    isFeatured: false,
    isBestseller: false,
    variantName: "500g",
    sku: "",
    mrp: 499,
    sellingPrice: 449,
    costPrice: 250,
    stock: 25,
    origin: "India",
    imageUrl: "/images/categories/organic-ghee.jpg",
  });

  const [csvText, setCsvText] = useState(
    "Organic Moringa Honey,organic-honey,ARN-HNY-MOR,250g,499,449,40,5"
  );
  const [newCatName, setNewCatName] = useState("");

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/admin/products?${params.toString()}`, { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => setProducts(unwrapApi<{ products?: AdminProduct[] }>(raw).products || []));
    fetch("/api/admin/categories", { credentials: "include" })
      .then((r) => r.json())
      .then((raw) => {
        const d = unwrapApi<{
          categories?: { id: string; name: string; slug: string }[];
          brands?: { id: string; name: string }[];
        }>(raw);
        setCategories(d.categories || []);
        setBrands(d.brands || []);
      });
  };

  useEffect(() => {
    load();
  }, [q, statusFilter]);

  const filteredProducts = products.filter((p) => {
    if (catFilter && p.category?.id !== catFilter) return false;
    if (gstFilter && String(p.gstRate) !== gstFilter) return false;
    if (highlightFilter === "FEATURED" && !p.isFeatured) return false;
    if (highlightFilter === "BESTSELLER" && !p.isBestseller) return false;
    if (stockFilter === "OUT" && !p.variants.some((v) => v.stock <= 0)) return false;
    if (stockFilter === "LOW" && !p.variants.some((v) => v.stock > 0 && v.stock <= (v.minStockLevel ?? 10))) return false;
    if (stockFilter === "IN" && !p.variants.some((v) => v.stock > (v.minStockLevel ?? 10))) return false;
    return true;
  });

  const totalSkus = products.reduce((s, p) => s + p.variants.length, 0);
  const lowStockSkus = products.reduce(
    (s, p) => s + p.variants.filter((v) => v.stock <= (v.minStockLevel ?? 10)).length,
    0
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const bulkStatusUpdate = async (status: string) => {
    for (const id of selectedIds) {
      await apiJson(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    }
    showToast(`Updated ${selectedIds.length} products to ${status}`);
    setSelectedIds([]);
    load();
  };

  const toggleFlag = async (p: AdminProduct, field: "isFeatured" | "isBestseller") => {
    await apiJson(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !p[field] }),
    });
    load();
  };

  const exportCsv = () => {
    const rows = [
      ["Name", "Category", "SKU", "Variant", "MRP", "SellingPrice", "Stock", "Status"],
      ...filteredProducts.flatMap((p) =>
        p.variants.map((v) => [
          `"${p.name}"`,
          `"${p.category?.name || ""}"`,
          v.sku,
          `"${v.name}"`,
          v.mrp,
          v.sellingPrice,
          v.stock,
          p.status,
        ])
      ),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aranya-products.csv";
    a.click();
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.id) {
      const { ok, message } = await apiJson(`/api/admin/products/${form.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (ok) {
        showToast(message || "Product updated");
        setShowModal(false);
        load();
      } else showToast(message);
    } else {
      const { ok, message } = await apiJson("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          images: [{ url: form.imageUrl || "/images/categories/organic-ghee.jpg", isPrimary: true }],
          variants: [
            {
              name: form.variantName,
              sku: form.sku || undefined,
              mrp: form.mrp,
              sellingPrice: form.sellingPrice,
              costPrice: form.costPrice,
              stock: form.stock,
            },
          ],
        }),
      });
      if (ok) {
        showToast(message || "Product created");
        setShowModal(false);
        load();
      } else showToast(message);
    }
  };

  const duplicateProduct = async (id: string) => {
    const { ok } = await apiJson("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicateFromId: id }),
    });
    if (ok) {
      showToast("Product duplicated as Draft");
      load();
    }
  };

  const archiveProduct = async (id: string) => {
    await apiJson(`/api/admin/products/${id}`, { method: "DELETE" });
    showToast("Product archived");
    load();
  };

  const handleBulkImport = async () => {
    const rows = csvText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, categorySlug, sku, variantName, mrp, sellingPrice, stock, gstRate] =
          line.split(",").map((s) => s.trim());
        return { name, categorySlug, sku, variantName, mrp, sellingPrice, stock, gstRate };
      });
    const { data } = await apiJson<{ created?: number }>("/api/admin/products/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "BULK_CSV_IMPORT", rows }),
    });
    showToast(`Imported ${data.created || 0} products`);
    setShowBulkModal(false);
    load();
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok } = await apiJson("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName }),
    });
    if (ok) {
      setNewCatName("");
      setShowCatModal(false);
      showToast("Category created");
      load();
    }
  };

  return (
    <AdminShell
      title="Product & Catalog Management"
      subtitle="Manage SKUs, variants, GST rates, bulk CSV imports, and categories"
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={() => setShowCatModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
          >
            <FolderPlus className="h-4 w-4" /> New Category
          </button>
          <button
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDC5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F8F7F1]"
          >
            <Upload className="h-4 w-4" /> Bulk CSV
          </button>
          <button
            onClick={() => {
              setForm({
                id: "",
                name: "",
                shortDescription: "",
                description: "",
                categoryId: categories[0]?.id || "",
                brandId: brands[0]?.id || "",
                status: "PUBLISHED",
                gstRate: 5,
                hsnCode: "0901",
                isFeatured: false,
                isBestseller: false,
                variantName: "500g",
                sku: `ARN-${Date.now().toString(36).toUpperCase().slice(-5)}`,
                mrp: 499,
                sellingPrice: 449,
                costPrice: 250,
                stock: 25,
                origin: "India",
                imageUrl: "/images/categories/organic-ghee.jpg",
              });
              setShowModal(true);
            }}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      }
    >
      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Total Products</p>
          <p className="mt-1 text-xl font-bold text-[#26352B]">{products.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Published</p>
          <p className="mt-1 text-xl font-bold text-[#285943]">
            {products.filter((p) => p.status === "PUBLISHED").length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Total Variants / SKUs</p>
          <p className="mt-1 text-xl font-bold text-[#26352B]">{totalSkus}</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDC5] bg-white p-4">
          <p className="text-xs text-[#26352B]/65">Low / Out-of-Stock SKUs</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{lowStockSkus}</p>
        </div>
      </div>

      {/* Filters & Bulk Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#26352B]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, slug, or SKU..."
            className="w-full rounded-xl border border-[#E9DDC5] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#285943]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Stock</option>
          <option value="IN">In Stock</option>
          <option value="LOW">Low Stock</option>
          <option value="OUT">Out of Stock</option>
        </select>
        <select
          value={highlightFilter}
          onChange={(e) => setHighlightFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All Highlights</option>
          <option value="FEATURED">Featured Only</option>
          <option value="BESTSELLER">Bestsellers Only</option>
        </select>
        <select
          value={gstFilter}
          onChange={(e) => setGstFilter(e.target.value)}
          className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">All GST Slabs</option>
          <option value="0">0% GST</option>
          <option value="5">5% GST</option>
          <option value="12">12% GST</option>
        </select>
        {(q || statusFilter || catFilter || stockFilter || highlightFilter || gstFilter) && (
          <button
            onClick={() => {
              setQ("");
              setStatusFilter("");
              setCatFilter("");
              setStockFilter("");
              setHighlightFilter("");
              setGstFilter("");
            }}
            className="rounded-xl border border-[#E9DDC5] bg-white px-3 py-2 text-xs font-semibold text-[#285943] hover:bg-[#F8F7F1]"
          >
            Reset ({filteredProducts.length})
          </button>
        )}
      </div>

      {selectedIds.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#285943]/30 bg-[#285943]/10 px-4 py-2.5 text-xs">
          <span className="font-bold text-[#285943]">{selectedIds.length} selected</span>
          <div className="flex gap-2">
            <button onClick={() => bulkStatusUpdate("PUBLISHED")} className="rounded-lg bg-[#285943] px-3 py-1 font-semibold text-white">Publish</button>
            <button onClick={() => bulkStatusUpdate("DRAFT")} className="rounded-lg bg-white px-3 py-1 font-semibold text-[#26352B]">Move to Draft</button>
            <button onClick={() => bulkStatusUpdate("ARCHIVED")} className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white">Archive</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E9DDC5] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E9DDC5] bg-[#F8F7F1] text-[#26352B]/70">
            <tr>
              <th className="p-3.5">
                <input
                  type="checkbox"
                  checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filteredProducts.map((p) => p.id) : [])
                  }
                />
              </th>
              <th className="p-3.5">Product</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Variants, Price &amp; Stock</th>
              <th className="p-3.5">Highlights</th>
              <th className="p-3.5">GST / HSN</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9DDC5]/70">
            {filteredProducts.map((p) => (
              <tr key={p.id} className="hover:bg-[#F8F7F1]/50">
                <td className="p-3.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={() => toggleSelect(p.id)}
                  />
                </td>
                <td className="p-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.images?.[0]?.url || "/images/categories/organic-ghee.jpg"}
                      alt={p.name}
                      className="h-10 w-10 rounded-lg border border-[#E9DDC5] bg-[#F8F7F1] object-cover"
                    />
                    <div>
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="font-semibold text-[#26352B] hover:text-[#285943] hover:underline"
                      >
                        {p.name}
                      </Link>
                      <p className="text-[11px] text-[#26352B]/60">{p.brand?.name || "Aranya"}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3.5">{p.category?.name}</td>
                <td className="p-3.5">
                  <div className="space-y-1">
                    {p.variants.map((v) => (
                      <div key={v.id} className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-[#F8F7F1] px-1.5 py-0.5 font-mono text-[#285943]">{v.sku}</span>
                        <span>{v.name}</span>
                        <span className="font-bold">{formatCurrency(v.sellingPrice)}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            v.stock <= 0
                              ? "bg-rose-100 text-rose-700"
                              : v.stock <= (v.minStockLevel ?? 10)
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {v.stock} qty
                        </span>
                      </div>
                    ))}
                  </div>
                </td>
                <td className="p-3.5">
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => toggleFlag(p, "isFeatured")}
                      className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        p.isFeatured ? "bg-[#285943] text-white" : "bg-[#F8F7F1] text-[#26352B]/60"
                      }`}
                    >
                      <Star className="h-2.5 w-2.5" /> Featured
                    </button>
                    <button
                      onClick={() => toggleFlag(p, "isBestseller")}
                      className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        p.isBestseller ? "bg-amber-500 text-white" : "bg-[#F8F7F1] text-[#26352B]/60"
                      }`}
                    >
                      Bestseller
                    </button>
                  </div>
                </td>
                <td className="p-3.5">
                  {p.gstRate}% · <span className="font-mono">{p.hsnCode}</span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      p.status === "PUBLISHED"
                        ? "bg-emerald-100 text-emerald-800"
                        : p.status === "DRAFT"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-stone-200 text-stone-700"
                    }`}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="p-3.5 text-right">
                  <div className="inline-flex gap-1.5">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="rounded-lg border border-[#E9DDC5] p-1.5 text-[#285943] hover:bg-[#F8F7F1]"
                      title="View Product Details"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      onClick={() => {
                        setForm({
                          id: p.id,
                          name: p.name,
                          shortDescription: "",
                          description: "",
                          categoryId: p.category.id,
                          brandId: p.brand?.id || "",
                          status: p.status,
                          gstRate: p.gstRate,
                          hsnCode: p.hsnCode,
                          isFeatured: p.isFeatured,
                          isBestseller: p.isBestseller,
                          variantName: p.variants[0]?.name || "500g",
                          sku: p.variants[0]?.sku || "",
                          mrp: p.variants[0]?.mrp || 0,
                          sellingPrice: p.variants[0]?.sellingPrice || 0,
                          costPrice: p.variants[0]?.costPrice || 0,
                          stock: p.variants[0]?.stock || 0,
                          origin: "India",
                          imageUrl: p.images?.[0]?.url || "/images/categories/organic-ghee.jpg",
                        });
                        setShowModal(true);
                      }}
                      className="rounded-lg border border-[#E9DDC5] p-1.5 hover:bg-[#F8F7F1]"
                      title="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => duplicateProduct(p.id)}
                      className="rounded-lg border border-[#E9DDC5] p-1.5 hover:bg-[#F8F7F1]"
                      title="Duplicate Product"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => archiveProduct(p.id)}
                      className="rounded-lg border border-[#E9DDC5] p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Archive"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={saveProduct} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold">{form.id ? "Edit Product" : "Add Organic Product"}</h2>
            <input required placeholder="Product Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
            {/* Product Image Upload + URL (Add & Edit) */}
            <div className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3">
              <div className="flex items-center gap-3">
                <img
                  src={form.imageUrl || "/images/categories/organic-ghee.jpg"}
                  alt="Preview"
                  className="h-14 w-14 shrink-0 rounded-xl border border-[#E9DDC5] bg-white object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#285943] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1e4634]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImg ? "Processing..." : "Upload Image"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-[#26352B]/60">
                      or paste image URL below
                    </span>
                  </div>
                  <input
                    placeholder="Image URL (or uploaded data URL)"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="w-full rounded-lg border border-[#E9DDC5] bg-white px-2.5 py-1.5 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {!form.id && (
              <>
                <input placeholder="Short Description" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <textarea rows={2} placeholder="Full Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
                <input placeholder="Origin (e.g. Junagadh, Gujarat)" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                <div className="grid grid-cols-3 gap-2">
                  <input placeholder="Variant (500g)" value={form.variantName} onChange={(e) => setForm({ ...form, variantName: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                  <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                  <input type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" placeholder="MRP" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                  <input type="number" placeholder="Selling Price" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                  <input type="number" placeholder="GST %" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })} className="rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-xs" />
                </div>
              </>
            )}
            <div className="flex gap-4 text-xs">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Featured</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.isBestseller} onChange={(e) => setForm({ ...form, isBestseller: e.target.checked })} /> Bestseller</label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-[#E9DDC5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold">Save Product</button>
            </div>
          </form>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold">Bulk Product CSV Import</h2>
            <p className="text-xs text-[#26352B]/65">Format: Name, CategorySlug, SKU, Variant, MRP, SellingPrice, Stock, GST%</p>
            <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] p-3 font-mono text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowBulkModal(false)} className="rounded-xl border border-[#E9DDC5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button onClick={handleBulkImport} className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold">Import Rows</button>
            </div>
          </div>
        </div>
      )}

      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={createCategory} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold">New Category</h2>
            <input required placeholder="Category Name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="w-full rounded-xl border border-[#E9DDC5] bg-[#F8F7F1] px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCatModal(false)} className="rounded-xl border border-[#E9DDC5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold">Create</button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
