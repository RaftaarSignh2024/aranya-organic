import 'dotenv/config';
import mongoose from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { UserSchema } from './schemas/user.schema';
import {
  BrandSchema,
  CategorySchema,
  ProductSchema,
} from './schemas/catalog.schema';
import {
  InventoryBatchSchema,
  InventoryMovementSchema,
} from './schemas/inventory.schema';
import { OrderSchema } from './schemas/order.schema';
import { PurchaseOrderSchema, SupplierSchema } from './schemas/supplier.schema';
import {
  BlogPostSchema,
  CouponSchema,
  ReviewSchema,
  ServiceablePincodeSchema,
  StoreSettingSchema,
} from './schemas/marketing.schema';

async function seed() {
  const uri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/aranya_organics';
  await mongoose.connect(uri);
  console.log('Connected to MongoDB:', uri);

  const User = mongoose.model('User', UserSchema);
  const Category = mongoose.model('Category', CategorySchema);
  const Brand = mongoose.model('Brand', BrandSchema);
  const Product = mongoose.model('Product', ProductSchema);
  const InventoryBatch = mongoose.model('InventoryBatch', InventoryBatchSchema);
  const InventoryMovement = mongoose.model(
    'InventoryMovement',
    InventoryMovementSchema,
  );
  const Supplier = mongoose.model('Supplier', SupplierSchema);
  const PurchaseOrder = mongoose.model('PurchaseOrder', PurchaseOrderSchema);
  const Order = mongoose.model('Order', OrderSchema);
  const Coupon = mongoose.model('Coupon', CouponSchema);
  const Pincode = mongoose.model('ServiceablePincode', ServiceablePincodeSchema);
  const BlogPost = mongoose.model('BlogPost', BlogPostSchema);
  const Review = mongoose.model('Review', ReviewSchema);
  const StoreSetting = mongoose.model('StoreSetting', StoreSettingSchema);

  // Reset catalog collections to match focused catalog: Normal Ghee, Turmeric Ghee, Teas & Honey
  await Promise.all([
    Category.deleteMany({}),
    Product.deleteMany({}),
    InventoryBatch.deleteMany({}),
    InventoryMovement.deleteMany({}),
    Review.deleteMany({}),
  ]);

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const custHash = await bcrypt.hash('Customer@123', 10);

  const admin = await User.findOneAndUpdate(
    { email: 'admin@aranyaorganics.in' },
    {
      email: 'admin@aranyaorganics.in',
      passwordHash: adminHash,
      name: 'Sahdev Verma',
      phone: '+91 98765 43210',
      role: 'ADMIN',
      segment: 'VIP',
    },
    { upsert: true, returnDocument: 'after' },
  );

  const cust1 = await User.findOneAndUpdate(
    { email: 'ananya@example.com' },
    {
      email: 'ananya@example.com',
      passwordHash: custHash,
      name: 'Ananya Deshmukh',
      phone: '+91 98201 11223',
      role: 'CUSTOMER',
      segment: 'VIP',
      addresses: [
        {
          label: 'Home',
          fullName: 'Ananya Deshmukh',
          phone: '+91 98201 11223',
          line1: '402 Banyan Grove, Bandra West',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
          country: 'India',
          isDefault: true,
        },
      ],
    },
    { upsert: true, returnDocument: 'after' },
  );

  const categoryDefs = [
    { name: 'Organic Ghee', slug: 'organic-ghee', desc: 'Normal A2 Bilona Ghee & Turmeric Infused Ghee.' },
    { name: 'Tea & Herbal Infusions', slug: 'tea-herbal-tea', desc: 'Darjeeling, Kangra Green, Masala Chai, Tulsi & Kahwa.' },
    { name: 'Organic Honey', slug: 'organic-honey', desc: 'Raw, unfiltered wild forest & Kashmiri Acacia honey.' },
  ];

  const catMap: Record<string, mongoose.Types.ObjectId> = {};
  for (let i = 0; i < categoryDefs.length; i++) {
    const c = categoryDefs[i];
    const doc = await Category.create({
      name: c.name,
      slug: c.slug,
      description: c.desc,
      imageUrl: `/images/categories/${c.slug}.jpg`,
      sortOrder: i + 1,
      isActive: true,
    });
    catMap[c.slug] = doc._id;
  }

  const brand = await Brand.findOneAndUpdate(
    { slug: 'aranya-reserve' },
    {
      name: 'Aranya Reserve',
      slug: 'aranya-reserve',
      description: 'Flagship single-origin organic harvest.',
    },
    { upsert: true, returnDocument: 'after' },
  );

  const sup1 = await Supplier.findOneAndUpdate(
    { name: 'Gir Gau Seva Cooperative' },
    {
      name: 'Gir Gau Seva Cooperative',
      contactName: 'Maheshbhai Patel',
      phone: '+91 98250 11001',
      gstin: '24AABCG1234F1Z5',
      city: 'Junagadh',
      state: 'Gujarat',
      paymentTerms: 'Net 15',
    },
    { upsert: true, returnDocument: 'after' },
  );

  const catalog = [
    {
      name: 'Normal A2 Gir Cow Bilona Ghee',
      slug: 'normal-a2-gir-cow-bilona-ghee',
      shortDescription: 'Classic hand-churned Vedic Bilona A2 ghee from free-grazing Gir cows.',
      description: 'Crafted in small batches using the traditional curd-churning Bilona method.',
      categoryId: catMap['organic-ghee'],
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      origin: 'Junagadh, Gujarat',
      hsnCode: '0405',
      gstRate: 12,
      image: '/images/products/normal-a2-gir-cow-bilona-ghee.jpg',
      variants: [
        { name: '500ml Glass Jar', sku: 'ARN-GHEE-500', barcode: '890100100102', mrp: 1499, sellingPrice: 1299, costPrice: 780, weightGrams: 500, stock: 62, minStockLevel: 15, isDefault: true },
        { name: '1 Litre Glass Jar', sku: 'ARN-GHEE-1L', barcode: '890100100103', mrp: 2899, sellingPrice: 2499, costPrice: 1520, weightGrams: 1000, stock: 8, minStockLevel: 10, isDefault: false },
      ],
    },
    {
      name: 'Turmeric Infused A2 Bilona Ghee',
      slug: 'turmeric-infused-a2-bilona-ghee',
      shortDescription: 'Golden A2 Bilona ghee slow-infused with Lakadong turmeric & black pepper.',
      description: 'Ayurvedic infusion of A2 Bilona Ghee with 7.5%+ curcumin Lakadong turmeric.',
      categoryId: catMap['organic-ghee'],
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      origin: 'Junagadh & Meghalaya',
      hsnCode: '0405',
      gstRate: 12,
      image: '/images/products/turmeric-infused-a2-bilona-ghee.jpg',
      variants: [
        { name: '500ml Glass Jar', sku: 'ARN-TGHEE-500', barcode: '890100100202', mrp: 1699, sellingPrice: 1499, costPrice: 880, weightGrams: 500, stock: 42, minStockLevel: 12, isDefault: true },
      ],
    },
    {
      name: 'Himalayan Tulsi & Chamomile Tea',
      slug: 'himalayan-tulsi-chamomile-tea',
      shortDescription: 'Caffeine-free calming herbal tea of Rama Tulsi & chamomile.',
      description: 'Shade-dried Himalayan herbs for restful evenings.',
      categoryId: catMap['tea-herbal-tea'],
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      origin: 'Kumaon Hills, Uttarakhand',
      hsnCode: '0902',
      gstRate: 5,
      image: '/images/products/tea-collection.jpg',
      variants: [
        { name: '100g Tin', sku: 'ARN-TEA-TUL100', barcode: '890100300101', mrp: 449, sellingPrice: 389, costPrice: 200, weightGrams: 100, stock: 38, minStockLevel: 10, isDefault: true },
      ],
    },
    {
      name: 'Darjeeling First Flush Organic Black Tea',
      slug: 'darjeeling-first-flush-black-tea',
      shortDescription: 'Single-estate spring harvest whole-leaf black tea.',
      description: 'Hand-plucked two-leaves-and-a-bud from a certified biodynamic estate.',
      categoryId: catMap['tea-herbal-tea'],
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      origin: 'Kurseong, Darjeeling',
      hsnCode: '0902',
      gstRate: 5,
      image: '/images/products/tea-collection.jpg',
      variants: [
        { name: '100g Tin', sku: 'ARN-TEA-DRJ100', barcode: '890100300201', mrp: 549, sellingPrice: 479, costPrice: 250, weightGrams: 100, stock: 50, minStockLevel: 12, isDefault: true },
      ],
    },
    {
      name: 'Kangra Valley Whole-Leaf Green Tea',
      slug: 'kangra-valley-green-tea',
      shortDescription: 'Crisp Himalayan green tea rich in natural EGCG catechins.',
      description: 'Steamed whole green tea leaves from the Dhauladhar foothills.',
      categoryId: catMap['tea-herbal-tea'],
      isFeatured: false,
      isBestseller: true,
      isNewArrival: false,
      origin: 'Palampur, Himachal Pradesh',
      hsnCode: '0902',
      gstRate: 5,
      image: '/images/products/tea-collection.jpg',
      variants: [
        { name: '100g Tin', sku: 'ARN-TEA-KNG100', barcode: '890100300301', mrp: 399, sellingPrice: 349, costPrice: 180, weightGrams: 100, stock: 64, minStockLevel: 15, isDefault: true },
      ],
    },
    {
      name: 'Assam CTC Spiced Masala Chai',
      slug: 'assam-ctc-spiced-masala-chai',
      shortDescription: 'Malted Assam CTC blended with cardamom, ginger, cinnamon & clove.',
      description: 'Full-bodied organic Assam CTC crafted for traditional Indian chai.',
      categoryId: catMap['tea-herbal-tea'],
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      origin: 'Upper Assam & Kerala',
      hsnCode: '0902',
      gstRate: 5,
      image: '/images/products/tea-collection.jpg',
      variants: [
        { name: '250g Pack', sku: 'ARN-TEA-MSC250', barcode: '890100300401', mrp: 379, sellingPrice: 329, costPrice: 175, weightGrams: 250, stock: 75, minStockLevel: 15, isDefault: true },
      ],
    },
    {
      name: 'Kashmiri Saffron Kahwa Green Tea',
      slug: 'kashmiri-saffron-kahwa-tea',
      shortDescription: 'Traditional Kashmiri green tea with Pampore saffron & almonds.',
      description: 'Ceremonial Kashmiri Kahwa with Mogra saffron and green cardamom.',
      categoryId: catMap['tea-herbal-tea'],
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      origin: 'Pampore, Kashmir',
      hsnCode: '0902',
      gstRate: 5,
      image: '/images/products/tea-collection.jpg',
      variants: [
        { name: '100g Glass Jar', sku: 'ARN-TEA-KHW100', barcode: '890100300501', mrp: 649, sellingPrice: 549, costPrice: 310, weightGrams: 100, stock: 28, minStockLevel: 10, isDefault: true },
      ],
    },
    {
      name: 'Wild Forest Multiflora Raw Honey',
      slug: 'wild-forest-multiflora-raw-honey',
      shortDescription: 'Unheated, unfiltered raw honey from Himalayan foothills.',
      description: 'Ethically harvested from wild bee colonies without heat pasteurization.',
      categoryId: catMap['organic-honey'],
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      origin: 'Almora, Uttarakhand',
      hsnCode: '0409',
      gstRate: 5,
      image: '/images/products/wild-forest-honey.jpg',
      variants: [
        { name: '500g', sku: 'ARN-HNY-500', barcode: '890100200102', mrp: 749, sellingPrice: 649, costPrice: 350, weightGrams: 500, stock: 54, minStockLevel: 12, isDefault: true },
      ],
    },
    {
      name: 'Kashmiri White Acacia Raw Honey',
      slug: 'kashmiri-white-acacia-raw-honey',
      shortDescription: 'Delicate, slow-crystallizing monofloral Acacia honey.',
      description: 'Light, floral, and naturally low-glycemic spring Acacia honey.',
      categoryId: catMap['organic-honey'],
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      origin: 'Pulwama, Kashmir',
      hsnCode: '0409',
      gstRate: 5,
      image: '/images/products/wild-forest-honey.jpg',
      variants: [
        { name: '250g', sku: 'ARN-HNY-ACA250', barcode: '890100200201', mrp: 549, sellingPrice: 479, costPrice: 270, weightGrams: 250, stock: 35, minStockLevel: 10, isDefault: true },
      ],
    },
  ];

  let firstProd: any = null;
  for (const item of catalog) {
    const p = await Product.create({
      name: item.name,
      slug: item.slug,
      shortDescription: item.shortDescription,
      description: item.description,
      categoryId: item.categoryId,
      brandId: brand._id,
      status: 'PUBLISHED',
      isFeatured: item.isFeatured,
      isBestseller: item.isBestseller,
      isNewArrival: item.isNewArrival,
      origin: item.origin,
      certifications: 'India Organic, FSSAI',
      tags: item.slug.split('-'),
      hsnCode: item.hsnCode,
      gstRate: item.gstRate,
      ratingAvg: 4.9,
      reviewCount: 1,
      images: [{ url: item.image, alt: item.name, isPrimary: true }],
      variants: item.variants,
    });
    if (!firstProd) firstProd = p;

    for (const v of p.variants) {
      if (v.stock > 0) {
        const batch = await InventoryBatch.create({
          productId: p._id,
          variantId: v._id,
          sku: v.sku,
          batchNumber: `BATCH-${v.sku}-26A`,
          quantity: v.stock,
          remainingQty: v.stock,
          costPrice: v.costPrice,
          expiresAt: new Date(Date.now() + 300 * 86400000),
          supplierId: sup1._id,
        });
        await InventoryMovement.create({
          productId: p._id,
          variantId: v._id,
          sku: v.sku,
          batchId: batch._id,
          type: 'INWARD',
          quantity: v.stock,
          previousStock: 0,
          newStock: v.stock,
          unitCost: v.costPrice,
          referenceType: 'MANUAL',
          reason: 'Focused catalog seed',
          performedById: admin._id,
        });
      }
    }

    await Review.create({
      productId: p._id,
      userId: cust1._id,
      userName: cust1.name,
      rating: 5,
      title: 'Pure & authentic',
      comment: `Loved the ${item.name}!`,
      isVerifiedPurchase: true,
    });
  }

  if ((await Order.countDocuments()) === 0 && firstProd) {
    const v1 = firstProd.variants[0];
    await Order.create({
      orderNumber: 'ARN-2026-900001',
      userId: cust1._id,
      shippingName: cust1.name,
      shippingPhone: cust1.phone,
      shippingLine1: '402 Banyan Grove, Bandra West',
      shippingCity: 'Mumbai',
      shippingState: 'Maharashtra',
      shippingPincode: '400001',
      status: 'DELIVERED',
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      subtotal: v1.sellingPrice,
      gstAmount: 139.18,
      cgstAmount: 69.59,
      sgstAmount: 69.59,
      totalAmount: v1.sellingPrice,
      items: [
        {
          productId: firstProd._id,
          variantId: v1._id,
          productName: firstProd.name,
          variantName: v1.name,
          sku: v1.sku,
          quantity: 1,
          mrp: v1.mrp,
          unitPrice: v1.sellingPrice,
          gstRate: firstProd.gstRate,
          gstAmount: 139.18,
          totalPrice: v1.sellingPrice,
        },
      ],
      timeline: [{ status: 'DELIVERED', note: 'Delivered', notifiedCustomer: true }],
    });
  }

  await Coupon.findOneAndUpdate(
    { code: 'ORGANIC10' },
    {
      code: 'ORGANIC10',
      description: '10% off on orders above ₹999',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscount: 500,
      isActive: true,
    },
    { upsert: true },
  );

  await Pincode.findOneAndUpdate(
    { pincode: '400001' },
    {
      pincode: '400001',
      city: 'Mumbai',
      state: 'Maharashtra',
      deliveryDays: 2,
      codAvailable: true,
      shippingCharge: 0,
    },
    { upsert: true },
  );

  await BlogPost.findOneAndUpdate(
    { slug: 'vedic-bilona-method-a2-ghee' },
    {
      title: 'Why the Vedic Bilona Method Preserves A2 Ghee Nutrients',
      slug: 'vedic-bilona-method-a2-ghee',
      excerpt: 'Slow-churning whole curd preserves fat-soluble vitamins and CLA.',
      content: 'Traditional Bilona ghee begins with boiling raw A2 milk...',
      category: 'Traditional Wisdom',
    },
    { upsert: true },
  );

  await StoreSetting.findOneAndUpdate(
    { key: 'store_gstin' },
    { key: 'store_gstin', value: '27AABCA1234D1Z9' },
    { upsert: true },
  );

  console.log('MongoDB focused seed completed successfully!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
