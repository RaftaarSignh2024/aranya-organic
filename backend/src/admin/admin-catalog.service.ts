import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Brand,
  BrandDocument,
  Category,
  CategoryDocument,
  Product,
  ProductDocument,
} from '../schemas/catalog.schema';
import {
  AdminActivityLog,
  AdminActivityLogDocument,
} from '../schemas/marketing.schema';

@Injectable()
export class AdminCatalogService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Category.name) private categoryModel: Model<CategoryDocument>,
    @InjectModel(Brand.name) private brandModel: Model<BrandDocument>,
    @InjectModel(AdminActivityLog.name)
    private logModel: Model<AdminActivityLogDocument>,
  ) {}

  async listCategoriesAndBrands() {
    const [categories, brands] = await Promise.all([
      this.categoryModel.find().sort({ sortOrder: 1 }).lean(),
      this.brandModel.find().sort({ name: 1 }).lean(),
    ]);
    return {
      categories: categories.map((c) => ({ ...c, id: String(c._id) })),
      brands: brands.map((b) => ({ ...b, id: String(b._id) })),
    };
  }

  async listProducts(q?: string, status?: string) {
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { slug: { $regex: q, $options: 'i' } },
        { 'variants.sku': { $regex: q, $options: 'i' } },
      ];
    }
    const docs = await this.productModel
      .find(filter)
      .populate('categoryId', 'name slug')
      .populate('brandId', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    const products = docs.map((p) => {
      const cat = p.categoryId as unknown as { _id?: unknown; name?: string } | null;
      const br = p.brandId as unknown as { _id?: unknown; name?: string } | null;
      return {
        ...p,
        id: String(p._id),
        category: cat ? { id: String(cat._id), name: cat.name } : { id: '', name: 'Uncategorized' },
        brand: br ? { id: String(br._id), name: br.name } : null,
        variants: (p.variants || []).map((v) => ({ ...v, id: String(v._id) })),
      };
    });
    return { products };
  }

  async createProduct(body: Record<string, unknown>, adminId: string) {
    if (body.duplicateFromId) {
      const src = await this.productModel
        .findById(String(body.duplicateFromId))
        .lean();
      if (!src) throw new NotFoundException('Source product not found');
      const suffix = Date.now().toString(36).slice(-4);
      const copy = await this.productModel.create({
        ...src,
        _id: undefined,
        name: `${src.name} (Copy)`,
        slug: `${src.slug}-copy-${suffix}`,
        status: 'DRAFT',
        isFeatured: false,
        isBestseller: false,
        variants: src.variants.map((v, i) => ({
          ...v,
          _id: undefined,
          sku: `${v.sku}-CPY-${suffix}${i}`,
          barcode: `${v.barcode}${i}${Math.floor(10 + Math.random() * 89)}`,
          stock: 0,
        })),
      });
      await this.logModel.create({
        userId: new Types.ObjectId(adminId),
        action: 'DUPLICATE_PRODUCT',
        entityType: 'Product',
        entityId: String(copy._id),
      });
      return copy;
    }

    const name = String(body.name);
    const slug =
      (body.slug as string) ||
      `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`;

    const product = await this.productModel.create({
      ...body,
      slug,
      description: (body.description as string) || (body.shortDescription as string) || `Certified organic ${name}.`,
      categoryId: new Types.ObjectId(String(body.categoryId)),
      brandId: body.brandId
        ? new Types.ObjectId(String(body.brandId))
        : undefined,
      images:
        Array.isArray(body.images) && body.images.length
          ? body.images
          : [{ url: '/images/categories/organic-ghee.svg', alt: name, isPrimary: true }],
    });

    await this.logModel.create({
      userId: new Types.ObjectId(adminId),
      action: 'CREATE_PRODUCT',
      entityType: 'Product',
      entityId: String(product._id),
      details: product.name,
    });
    return { product };
  }

  async getProductById(id: string) {
    const p = await this.productModel
      .findById(id)
      .populate('categoryId', 'name slug')
      .populate('brandId', 'name slug')
      .lean();
    if (!p) throw new NotFoundException('Product not found');
    const cat = p.categoryId as unknown as { _id?: unknown; name?: string } | null;
    const br = p.brandId as unknown as { _id?: unknown; name?: string } | null;
    return {
      product: {
        ...p,
        id: String(p._id),
        category: cat ? { id: String(cat._id), name: cat.name } : { id: '', name: 'Uncategorized' },
        brand: br ? { id: String(br._id), name: br.name } : null,
        variants: (p.variants || []).map((v) => ({ ...v, id: String(v._id) })),
      },
    };
  }

  async updateProduct(id: string, body: Record<string, unknown>, adminId: string) {
    const update: Record<string, unknown> = { ...body };
    delete update.id;

    if (typeof update.imageUrl === 'string' && update.imageUrl.trim()) {
      const existing = await this.productModel.findById(id).lean();
      if (!existing) throw new NotFoundException('Product not found');
      const restImages = (existing.images || []).slice(1);
      update.images = [
        {
          url: update.imageUrl.trim(),
          alt: String(update.name || existing.name || ''),
          sortOrder: 0,
        },
        ...restImages,
      ];
    }
    delete update.imageUrl;

    if (
      typeof update.categoryId === 'string' &&
      Types.ObjectId.isValid(update.categoryId)
    ) {
      update.categoryId = new Types.ObjectId(update.categoryId);
    }

    const updated = await this.productModel.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
    });
    if (!updated) throw new NotFoundException('Product not found');
    await this.logModel.create({
      userId: new Types.ObjectId(adminId),
      action: 'UPDATE_PRODUCT',
      entityType: 'Product',
      entityId: id,
    });
    return updated;
  }

  async archiveProduct(id: string, adminId: string) {
    await this.productModel.findByIdAndUpdate(id, { status: 'ARCHIVED' });
    await this.logModel.create({
      userId: new Types.ObjectId(adminId),
      action: 'ARCHIVE_PRODUCT',
      entityType: 'Product',
      entityId: id,
    });
    return { ok: true };
  }

  async bulkAction(
    body: {
      action: 'BULK_PRICE_UPDATE' | 'BULK_STOCK_UPDATE' | 'BULK_CSV_IMPORT';
      updates?: { sku: string; mrp?: number; sellingPrice?: number; stock?: number }[];
      rows?: {
        name: string;
        categorySlug?: string;
        sku: string;
        variantName?: string;
        mrp?: number;
        sellingPrice?: number;
        stock?: number;
        gstRate?: number;
      }[];
    },
    adminId: string,
  ) {
    if (body.action === 'BULK_PRICE_UPDATE') {
      let count = 0;
      for (const u of body.updates || []) {
        const prod = await this.productModel.findOne({ 'variants.sku': u.sku });
        if (prod) {
          const v = prod.variants.find((item) => item.sku === u.sku);
          if (v) {
            if (u.mrp !== undefined) v.mrp = Number(u.mrp);
            if (u.sellingPrice !== undefined)
              v.sellingPrice = Number(u.sellingPrice);
            await prod.save();
            count++;
          }
        }
      }
      return { updated: count };
    }

    if (body.action === 'BULK_CSV_IMPORT') {
      let created = 0;
      const defaultCat = await this.categoryModel.findOne().lean();
      for (const r of body.rows || []) {
        if (!r.name || !r.sku) continue;
        const cat =
          (r.categorySlug
            ? await this.categoryModel.findOne({ slug: r.categorySlug }).lean()
            : null) || defaultCat;
        if (!cat) continue;
        await this.productModel.create({
          name: r.name,
          slug: `${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`,
          shortDescription: `Certified organic ${r.name}`,
          description: `Pure certified organic ${r.name}.`,
          categoryId: cat._id,
          gstRate: Number(r.gstRate ?? 5),
          images: [{ url: '/images/categories/organic-grocery.svg', isPrimary: true }],
          variants: [
            {
              name: r.variantName || '500g',
              sku: r.sku,
              barcode: `890${Math.floor(100000000 + Math.random() * 900000000)}`,
              mrp: Number(r.mrp || 299),
              sellingPrice: Number(r.sellingPrice || 249),
              stock: Number(r.stock || 25),
              isDefault: true,
            },
          ],
        });
        created++;
      }
      await this.logModel.create({
        userId: new Types.ObjectId(adminId),
        action: 'BULK_CSV_IMPORT',
        entityType: 'Product',
        details: `Imported ${created} products`,
      });
      return { created };
    }

    return { ok: true };
  }

  async createCategory(body: { name: string; description?: string }) {
    const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return this.categoryModel.create({
      name: body.name,
      slug,
      description: body.description,
      imageUrl: '/images/categories/organic-grocery.svg',
    });
  }

  async createBrand(body: { name: string; description?: string }) {
    const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return this.brandModel.create({
      name: body.name,
      slug,
      description: body.description,
    });
  }
}
