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
import { Review, ReviewDocument, StoreSetting, StoreSettingDocument } from '../schemas/marketing.schema';
import { Order, OrderDocument } from '../schemas/order.schema';
import { normalizeProduct, withId } from '../common/normalize';

@Injectable()
export class CatalogService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Category.name) private categoryModel: Model<CategoryDocument>,
    @InjectModel(Brand.name) private brandModel: Model<BrandDocument>,
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    @InjectModel(StoreSetting.name)
    private settingModel: Model<StoreSettingDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
  ) {}

  async getPublicSettings() {
    const doc = await this.settingModel
      .findOne({ key: 'store_settings' })
      .lean();
    const defaults = {
      storeName: 'Aranya Organics',
      tagline: 'Pure · Traceable · Organic',
      logoUrl: '',
      supportEmail: 'care@aranyaorganics.in',
      supportPhone: '+91 98200 11223',
      whatsappNumber: '+91 98200 11223',
      address: 'Kala Ghoda, Fort, Mumbai, Maharashtra 400001',
      announcementBarEnabled: true,
      announcementBarText:
        'Free organic shipping on orders above ₹799 · Use code ORGANIC10 for 10% off',
      freeShippingThreshold: 799,
      standardShippingFee: 60,
      codEnabled: true,
      codFee: 0,
      onlinePaymentEnabled: true,
      paymentProvider: 'razorpay',
      paymentMode: 'test',
      paymentKeyId: '',
      upiVpa: '',
      allowGuestCheckout: true,
      estimatedDeliveryDays: 4,
      minOrderAmount: 199,
      metaTitle: 'Aranya Organics — Certified Organic Ghee, Teas & Raw Honey',
      metaDescription:
        'Farm-direct, lab-tested certified organic Normal A2 Bilona ghee, Turmeric ghee, single-estate Himalayan teas, and raw forest honey.',
      instagramUrl: 'https://instagram.com/aranyaorganics',
      facebookUrl: 'https://facebook.com/aranyaorganics',
      youtubeUrl: '',
      themePrimary: '#285943',
      themeSecondary: '#6B9B65',
      themeBackground: '#F8F7F1',
      themeSurface: '#FFFFFF',
      themeAccent: '#E9DDC5',
      themeText: '#26352B',
    };
    if (doc?.value) {
      try {
        const parsed = JSON.parse(doc.value) as Record<string, unknown>;
        delete parsed.paymentKeySecret;
        delete parsed.paymentWebhookSecret;
        return { settings: { ...defaults, ...parsed } };
      } catch {
        // fallback
      }
    }
    return { settings: defaults };
  }

  async getReturnPolicy() {
    const doc = await this.settingModel
      .findOne({ key: 'return_policy' })
      .lean();
    if (doc?.value) {
      try {
        return { policy: JSON.parse(doc.value) };
      } catch {
        // fallback
      }
    }
    return {
      policy: {
        title: 'Return & Refund Policy',
        lastUpdated: 'December 2026',
        summary:
          'Every Aranya Organics jar is lab-tested and packed with care. If your order arrives damaged, leaking, or incorrect, we offer a hassle-free 7-day replacement or full refund.',
        sections: [
          {
            heading: '1. Eligibility for Returns',
            body: 'You may request a return or replacement within 7 days of delivery if you receive a damaged glass jar, broken seal, leaked honey/ghee, expired batch, or an incorrect product.',
          },
          {
            heading: '2. Non-Returnable Items',
            body: 'Because our products are certified organic consumable foods, opened or partially consumed jars cannot be returned unless there is a verified quality or transit issue.',
          },
          {
            heading: '3. Refund Process & Timeline',
            body: 'Once approved, refunds are initiated within 24–48 hours to your original payment method in 5–7 business days.',
          },
          {
            heading: '4. How to Raise a Return Request',
            body: 'Sign in to your Account, open Orders & Tracking, and click Request Return on the delivered order, or email care@aranyaorganics.in.',
          },
        ],
      },
    };
  }

  private defaultTestimonials() {
    return [
      {
        id: 'test-1',
        name: 'Ananya Deshmukh',
        city: 'Mumbai',
        quote:
          'The A2 Gir Cow Bilona Ghee has the exact grainy texture and aroma my grandmother used to make at home.',
        rating: 5,
        visible: true,
      },
      {
        id: 'test-2',
        name: 'Dr. Vikramaditya Rao',
        city: 'Bengaluru',
        quote:
          'Finally a brand that shares real batch traceability and NMR purity data. Lakadong turmeric potency is unmatched.',
        rating: 5,
        visible: true,
      },
      {
        id: 'test-3',
        name: 'Meera Krishnan',
        city: 'Chennai',
        quote:
          'Switched our entire kitchen to Aranya cold-pressed oils and unpolished dals. Delivery is always plastic-free and prompt.',
        rating: 5,
        visible: true,
      },
    ];
  }

  private defaultGuides() {
    return [
      {
        id: 'blog-1',
        category: 'Ayurveda & Ghee',
        title: 'Why Bilona-Churned A2 Ghee Retains More Butyrate',
        excerpt:
          'Slow-culturing whole A2 milk into curd before wooden-churning preserves fat-soluble vitamins and gut-nourishing short-chain fatty acids.',
        visible: true,
      },
      {
        id: 'blog-2',
        category: 'Raw Honey',
        title: 'How to Identify Unheated Multiflora Forest Honey',
        excerpt:
          'Raw, unfiltered honey retains natural pollen, diastase enzymes, and gentle floral aromatics lost during industrial pasteurization.',
        visible: true,
      },
      {
        id: 'blog-3',
        category: 'Himalayan Tea',
        title: 'First Flush vs. Whole-Leaf Green Tea: Brewing Temperatures',
        excerpt:
          'Steeping delicate single-estate Himalayan leaves at 80–85°C unlocks sweet vegetal notes without bitterness.',
        visible: true,
      },
    ];
  }

  async getHomepageSections() {
    const [secDoc, testDoc, guideDoc] = await Promise.all([
      this.settingModel.findOne({ key: 'homepage_sections' }).lean(),
      this.settingModel.findOne({ key: 'homepage_testimonials' }).lean(),
      this.settingModel.findOne({ key: 'homepage_guides' }).lean(),
    ]);

    let sections = [
      { key: 'categories', eyebrow: 'Curated Pantry', title: 'Shop by Organic Category', visible: true, productIds: [] },
      { key: 'bestsellers', eyebrow: 'Customer Favorites', title: 'Best-Selling Organics', visible: true, productIds: [] },
      { key: 'newArrivals', eyebrow: 'Fresh This Season', title: 'New Arrivals', visible: true, productIds: [] },
      { key: 'featured', eyebrow: 'Curated Selection', title: 'Featured Harvests', visible: true, productIds: [] },
    ];
    if (secDoc?.value) {
      try {
        sections = JSON.parse(secDoc.value);
      } catch {
        // fallback
      }
    }

    let testimonials = this.defaultTestimonials();
    if (testDoc?.value) {
      try {
        testimonials = JSON.parse(testDoc.value);
      } catch {
        // fallback
      }
    }

    let guides = this.defaultGuides();
    if (guideDoc?.value) {
      try {
        guides = JSON.parse(guideDoc.value);
      } catch {
        // fallback
      }
    }

    return { sections, testimonials, guides };
  }

  async listCategoriesAndBrands() {
    const [categories, brands] = await Promise.all([
      this.categoryModel.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      this.brandModel.find({ isActive: true }).sort({ name: 1 }).lean(),
    ]);
    return {
      categories: categories.map((c) => withId(c)),
      brands: brands.map((b) => withId(b)),
    };
  }

  async listProducts(query: {
    q?: string;
    category?: string;
    brand?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
    onSale?: boolean;
    minRating?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const filter: Record<string, unknown> = { status: 'PUBLISHED' };
    if (query.q) {
      filter.$or = [
        { name: { $regex: query.q, $options: 'i' } },
        { shortDescription: { $regex: query.q, $options: 'i' } },
        { tags: { $in: [new RegExp(query.q, 'i')] } },
      ];
    }
    if (query.category) {
      const cat = await this.categoryModel
        .findOne({ slug: query.category })
        .lean();
      if (cat) filter.categoryId = cat._id;
    }
    if (query.brand) {
      const br = await this.brandModel.findOne({ slug: query.brand }).lean();
      if (br) filter.brandId = br._id;
    }
    if (query.minRating && query.minRating > 0) {
      filter.ratingAvg = { $gte: query.minRating };
    }

    const products = await this.productModel
      .find(filter)
      .populate('categoryId', 'name slug')
      .populate('brandId', 'name slug')
      .sort(
        query.sort === 'newest'
          ? { createdAt: -1 }
          : query.sort === 'rating'
            ? { ratingAvg: -1 }
            : { isBestseller: -1 },
      )
      .lean();

    let filtered = products.filter((p) => {
      const activeVars = p.variants.filter((v) => v.isActive);
      const def = activeVars.find((v) => v.isDefault) || activeVars[0];
      if (!def) return false;
      if (query.minPrice && def.sellingPrice < query.minPrice) return false;
      if (query.maxPrice && def.sellingPrice > query.maxPrice) return false;
      if (query.inStock && activeVars.every((v) => v.stock <= 0)) return false;
      if (query.onSale && def.mrp <= def.sellingPrice) return false;
      return true;
    });

    if (query.sort === 'price_asc') {
      filtered = filtered.sort(
        (a, b) =>
          (a.variants[0]?.sellingPrice || 0) -
          (b.variants[0]?.sellingPrice || 0),
      );
    } else if (query.sort === 'price_desc') {
      filtered = filtered.sort(
        (a, b) =>
          (b.variants[0]?.sellingPrice || 0) -
          (a.variants[0]?.sellingPrice || 0),
      );
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(query.limit || 12)));
    const total = filtered.length;
    const paginated = filtered.slice((page - 1) * limit, page * limit);

    return {
      products: paginated.map((p) => normalizeProduct(p)),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getBySlug(slug: string) {
    const product = await this.productModel
      .findOne({ slug })
      .populate('categoryId', 'name slug')
      .populate('brandId', 'name slug')
      .lean();
    if (!product) throw new NotFoundException('Product not found');

    const [reviews, related, frequentlyBought] = await Promise.all([
      this.reviewModel
        .find({ productId: product._id, isApproved: true })
        .sort({ createdAt: -1 })
        .lean(),
      this.productModel
        .find({
          status: 'PUBLISHED',
          _id: { $ne: product._id },
          categoryId: product.categoryId,
        })
        .limit(4)
        .lean(),
      this.productModel
        .find({
          status: 'PUBLISHED',
          _id: { $ne: product._id },
          isBestseller: true,
        })
        .limit(3)
        .lean(),
    ]);

    return {
      product: {
        ...normalizeProduct(product),
        reviews: reviews.map((r) => ({
          ...r,
          id: String(r._id),
          user: { name: r.userName },
        })),
      },
      related: related.map((p) => normalizeProduct(p)),
      frequentlyBought: frequentlyBought.map((p) => normalizeProduct(p)),
    };
  }

  async addReview(
    slug: string,
    user: { userId: string; name: string },
    dto: { rating: number; title?: string; comment: string },
  ) {
    const product = await this.productModel.findOne({ slug });
    if (!product) throw new NotFoundException('Product not found');

    const hasPurchased = await this.orderModel.exists({
      userId: new Types.ObjectId(user.userId),
      'items.productId': product._id,
      status: { $ne: 'CANCELLED' },
    });

    const review = await this.reviewModel.create({
      productId: product._id,
      userId: new Types.ObjectId(user.userId),
      userName: user.name,
      rating: dto.rating,
      title: dto.title,
      comment: dto.comment,
      isVerifiedPurchase: Boolean(hasPurchased),
    });

    const agg = await this.reviewModel.aggregate([
      { $match: { productId: product._id, isApproved: true } },
      {
        $group: {
          _id: '$productId',
          avg: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (agg[0]) {
      product.ratingAvg = Number(agg[0].avg.toFixed(1));
      product.reviewCount = agg[0].count;
      await product.save();
    }

    return {
      review: {
        ...review.toObject(),
        id: String(review._id),
        user: { name: user.name },
      },
    };
  }
}
