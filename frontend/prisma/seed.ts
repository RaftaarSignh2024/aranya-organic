import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createOrganicSvg(
  filePath: string,
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  iconType: "jar" | "leaf" | "honey"
) {
  const shapes: Record<string, string> = {
    jar: `<rect x="145" y="110" width="110" height="22" rx="6" fill="${accentHex}" opacity="0.9"/>
          <rect x="135" y="132" width="130" height="150" rx="22" fill="#FFFFFF" stroke="${accentHex}" stroke-width="4"/>
          <rect x="150" y="165" width="100" height="75" rx="8" fill="${bgHex}" stroke="${accentHex}" stroke-width="1.5"/>
          <circle cx="200" cy="195" r="14" fill="${accentHex}" opacity="0.25"/>
          <path d="M192 198 Q200 182 208 198 Q200 206 192 198Z" fill="${accentHex}"/>`,
    honey: `<rect x="150" y="108" width="100" height="22" rx="6" fill="${accentHex}" opacity="0.9"/>
            <path d="M145 130 L255 130 L265 255 Q265 282 238 282 L162 282 Q135 282 135 255 Z" fill="#FFFFFF" stroke="${accentHex}" stroke-width="4"/>
            <polygon points="200,165 224,179 224,207 200,221 176,207 176,179" fill="${bgHex}" stroke="${accentHex}" stroke-width="2"/>`,
    leaf: `<path d="M200 95 C265 120 275 210 200 275 C125 210 135 120 200 95 Z" fill="#FFFFFF" stroke="${accentHex}" stroke-width="4"/>
           <path d="M200 115 L200 265 M200 165 L230 145 M200 195 L170 175 M200 225 L228 205" stroke="${accentHex}" stroke-width="3" stroke-linecap="round"/>`,
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <defs>
    <radialGradient id="g" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="${bgHex}" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="400" height="400" rx="24" fill="url(#g)"/>
  <circle cx="200" cy="195" r="120" fill="#FFFFFF" opacity="0.45"/>
  ${shapes[iconType] || shapes.leaf}
  <text x="200" y="332" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="bold" fill="#26352B">${title.replace(/&/g, "&amp;")}</text>
  <text x="200" y="354" text-anchor="middle" font-family="sans-serif" font-size="11" letter-spacing="1.5" fill="${accentHex}">${subtitle.toUpperCase().replace(/&/g, "&amp;")}</text>
</svg>`;
  fs.writeFileSync(filePath, svg, "utf8");
}

async function main() {
  console.log("Seeding Aranya Organics (Ghee, Turmeric Ghee, Teas & Honey)...");

  const imgProdDir = path.join(process.cwd(), "public", "images", "products");
  const imgCatDir = path.join(process.cwd(), "public", "images", "categories");
  ensureDir(imgProdDir);
  ensureDir(imgCatDir);

  // Clean old catalog data so only Ghee, Tea, and Honey exist
  await prisma.orderItem.deleteMany();
  await prisma.orderTimeline.deleteMany();
  await prisma.returnRequest.deleteMany();
  await prisma.order.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.inventoryMovement.deleteMany();
  await prisma.inventoryBatch.deleteMany();
  await prisma.review.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();

  // 1. Users
  const adminPass = await bcrypt.hash("Admin@123", 10);
  const custPass = await bcrypt.hash("Customer@123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@aranyaorganics.in" },
    update: {},
    create: {
      email: "admin@aranyaorganics.in",
      passwordHash: adminPass,
      name: "Sahdev Verma",
      phone: "+91 98765 43210",
      role: "ADMIN",
      segment: "VIP",
    },
  });

  const cust1 = await prisma.user.upsert({
    where: { email: "ananya@example.com" },
    update: {},
    create: {
      email: "ananya@example.com",
      passwordHash: custPass,
      name: "Ananya Deshmukh",
      phone: "+91 98201 11223",
      role: "CUSTOMER",
      segment: "VIP",
      notes: "Orders Normal A2 Ghee, Turmeric Ghee, and Himalayan Tea monthly.",
    },
  });

  const cust2 = await prisma.user.upsert({
    where: { email: "rohan@example.com" },
    update: {},
    create: {
      email: "rohan@example.com",
      passwordHash: custPass,
      name: "Rohan Kulkarni",
      phone: "+91 98450 22334",
      role: "CUSTOMER",
      segment: "REGULAR",
    },
  });

  // 2. Focused 3 Categories: Organic Ghee, Variety of Tea, Organic Honey
  const categoryDefs = [
    {
      name: "Organic Ghee",
      slug: "organic-ghee",
      desc: "Pure Vedic Bilona A2 Ghee & Lakadong Turmeric Infused Ghee.",
      icon: "jar" as const,
      bg: "#F4ECD8",
      acc: "#285943",
    },
    {
      name: "Tea & Herbal Infusions",
      slug: "tea-herbal-tea",
      desc: "Single-estate Darjeeling, Kangra Green, Masala Chai, Tulsi & Kashmiri Kahwa.",
      icon: "leaf" as const,
      bg: "#E5EFE6",
      acc: "#285943",
    },
    {
      name: "Organic Honey",
      slug: "organic-honey",
      desc: "Raw, unfiltered wild forest, multiflora & Himalayan Acacia honey.",
      icon: "honey" as const,
      bg: "#F6E9CE",
      acc: "#9A6B2F",
    },
  ];

  const categories: Record<string, string> = {};
  for (let i = 0; i < categoryDefs.length; i++) {
    const c = categoryDefs[i];
    const imgPath = `/images/categories/${c.slug}.jpg`;
    createOrganicSvg(
      path.join(imgCatDir, `${c.slug}.svg`),
      c.name,
      "Certified Organic",
      c.bg,
      c.acc,
      c.icon
    );
    const cat = await prisma.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        description: c.desc,
        imageUrl: imgPath,
        sortOrder: i + 1,
        seoTitle: `${c.name} | Aranya Organics`,
        seoDescription: c.desc,
      },
    });
    categories[c.slug] = cat.id;
  }

  // 3. Brands
  const brandDefs = [
    { name: "Aranya Reserve", slug: "aranya-reserve", desc: "Flagship single-origin organic harvest." },
    { name: "Himalaya Apiary", slug: "himalaya-apiary", desc: "High-altitude raw honey & Himalayan teas." },
    { name: "Satvik Farms", slug: "satvik-farms", desc: "Regenerative A2 Bilona dairy & turmeric ghee." },
  ];
  const brands: Record<string, string> = {};
  for (const b of brandDefs) {
    const br = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, description: b.desc },
      create: { name: b.name, slug: b.slug, description: b.desc },
    });
    brands[b.slug] = br.id;
  }

  // 4. Suppliers
  const sup1 = await prisma.supplier.upsert({
    where: { id: "sup-satvik-1" },
    update: {},
    create: {
      id: "sup-satvik-1",
      name: "Gir Gau Seva Cooperative",
      contactName: "Maheshbhai Patel",
      email: "supply@girgauseva.org",
      phone: "+91 98250 11001",
      gstin: "24AABCG1234F1Z5",
      city: "Junagadh",
      state: "Gujarat",
      paymentTerms: "Net 15",
    },
  });

  // 5. Products: Normal Ghee, Turmeric Ghee, Variety of Teas, and Honey ONLY
  const productDefs = [
    {
      name: "Normal A2 Gir Cow Bilona Ghee",
      slug: "normal-a2-gir-cow-bilona-ghee",
      short: "Classic hand-churned Vedic Bilona A2 ghee from free-grazing Gir cows.",
      desc: "Our signature Normal A2 Ghee crafted in small batches by slow-churning whole-milk curd in wooden Bilona churns. Rich, granular, and deeply nourishing for daily cooking.",
      cat: "organic-ghee",
      brand: "satvik-farms",
      featured: true,
      bestseller: true,
      newArrival: false,
      origin: "Junagadh, Gujarat",
      sourcing: "Sourced from ethical pastoral cooperatives practicing free-range A2 grazing.",
      ingredients: "100% Pure A2 Gir Cow Milk Fat",
      nutrition: '{"Energy":"898 kcal","Total Fat":"99.7g","Saturated Fat":"62g","Vitamin A":"680 mcg"}',
      storage: "Store in a cool, dry place. Always use a dry spoon.",
      mfg: "Churned fresh in small batches.",
      shelf: "12 Months",
      certs: "USDA Organic, India Organic, FSSAI, Jaivik Bharat",
      tags: "normal-ghee,ghee,a2,bilona,dairy",
      hsn: "0405",
      gst: 12,
      icon: "jar" as const,
      bg: "#F4ECD8",
      acc: "#285943",
      variants: [
        { name: "250ml Glass Jar", sku: "ARN-GHEE-250", bc: "890100100101", mrp: 799, price: 699, cost: 420, g: 250, stock: 45, min: 10, def: false },
        { name: "500ml Glass Jar", sku: "ARN-GHEE-500", bc: "890100100102", mrp: 1499, price: 1299, cost: 780, g: 500, stock: 62, min: 15, def: true },
        { name: "1 Litre Glass Jar", sku: "ARN-GHEE-1L", bc: "890100100103", mrp: 2899, price: 2499, cost: 1520, g: 1000, stock: 8, min: 10, def: false },
      ],
    },
    {
      name: "Turmeric Infused A2 Bilona Ghee",
      slug: "turmeric-infused-a2-bilona-ghee",
      short: "Golden A2 Bilona ghee slow-infused with high-curcumin Lakadong turmeric & black pepper.",
      desc: "Combines our pure A2 Gir Cow Bilona Ghee with 7.5%+ curcumin Lakadong turmeric and crushed Tellicherry black pepper for maximum bioavailability and daily immunity.",
      cat: "organic-ghee",
      brand: "satvik-farms",
      featured: true,
      bestseller: true,
      newArrival: true,
      origin: "Junagadh & Meghalaya",
      sourcing: "A2 Bilona Ghee infused with single-origin Lakadong turmeric.",
      ingredients: "A2 Gir Cow Bilona Ghee (95%), Organic Lakadong Turmeric (4.5%), Black Pepper (0.5%)",
      nutrition: '{"Energy":"880 kcal","Total Fat":"96g","Curcumin":"320 mg"}',
      storage: "Keep tightly sealed away from moisture.",
      mfg: "Low-heat Ayurvedic infusion.",
      shelf: "12 Months",
      certs: "India Organic, FSSAI, Jaivik Bharat",
      tags: "turmeric-ghee,golden-ghee,haldi-ghee,a2,immunity",
      hsn: "0405",
      gst: 12,
      icon: "jar" as const,
      bg: "#F8E5B8",
      acc: "#9A6B2F",
      variants: [
        { name: "250ml Glass Jar", sku: "ARN-TGHEE-250", bc: "890100100201", mrp: 899, price: 799, cost: 470, g: 250, stock: 38, min: 10, def: false },
        { name: "500ml Glass Jar", sku: "ARN-TGHEE-500", bc: "890100100202", mrp: 1699, price: 1499, cost: 880, g: 500, stock: 42, min: 12, def: true },
      ],
    },
    {
      name: "Himalayan Tulsi & Chamomile Tea",
      slug: "himalayan-tulsi-chamomile-tea",
      short: "Caffeine-free calming herbal tea of Rama Tulsi & whole chamomile blossoms.",
      desc: "Hand-picked whole-leaf Rama, Krishna, and Vana Tulsi blended with sun-dried Himalayan chamomile flowers for restful evenings.",
      cat: "tea-herbal-tea",
      brand: "himalaya-apiary",
      featured: true,
      bestseller: false,
      newArrival: true,
      origin: "Kumaon Hills, Uttarakhand",
      sourcing: "Grown at 5,500 ft in terraced organic herb gardens.",
      ingredients: "Organic Rama Tulsi (45%), Krishna Tulsi (25%), Whole Chamomile (30%)",
      nutrition: '{"Energy":"0 kcal","Caffeine":"0mg"}',
      storage: "Store in an airtight tin.",
      mfg: "Shade-dried whole leaves.",
      shelf: "18 Months",
      certs: "USDA Organic, India Organic",
      tags: "tea,herbal-tea,tulsi,chamomile,caffeine-free",
      hsn: "0902",
      gst: 5,
      icon: "leaf" as const,
      bg: "#E5EFE6",
      acc: "#285943",
      variants: [
        { name: "100g Loose Leaf Tin", sku: "ARN-TEA-TUL100", bc: "890100300101", mrp: 449, price: 389, cost: 200, g: 100, stock: 38, min: 10, def: true },
        { name: "250g Refill Pouch", sku: "ARN-TEA-TUL250", bc: "890100300102", mrp: 899, price: 799, cost: 420, g: 250, stock: 22, min: 8, def: false },
      ],
    },
    {
      name: "Darjeeling First Flush Organic Black Tea",
      slug: "darjeeling-first-flush-black-tea",
      short: "Single-estate spring harvest whole-leaf black tea with floral muscatel notes.",
      desc: "Hand-plucked two-leaves-and-a-bud from a certified biodynamic Darjeeling estate. Light golden liquor with delicate floral aroma.",
      cat: "tea-herbal-tea",
      brand: "aranya-reserve",
      featured: true,
      bestseller: true,
      newArrival: false,
      origin: "Kurseong, Darjeeling",
      sourcing: "Single-estate spring flush harvest.",
      ingredients: "100% Organic Whole-Leaf Darjeeling Black Tea",
      nutrition: '{"Energy":"0 kcal","Antioxidants":"High"}',
      storage: "Keep in an airtight container away from strong odors.",
      mfg: "Orthodox withered and rolled.",
      shelf: "24 Months",
      certs: "India Organic, Fairtrade",
      tags: "tea,darjeeling,black-tea,first-flush",
      hsn: "0902",
      gst: 5,
      icon: "leaf" as const,
      bg: "#EDE7DC",
      acc: "#4E3A24",
      variants: [
        { name: "100g Tin", sku: "ARN-TEA-DRJ100", bc: "890100300201", mrp: 549, price: 479, cost: 250, g: 100, stock: 50, min: 12, def: true },
        { name: "250g Pouch", sku: "ARN-TEA-DRJ250", bc: "890100300202", mrp: 1199, price: 1049, cost: 560, g: 250, stock: 24, min: 8, def: false },
      ],
    },
    {
      name: "Kangra Valley Whole-Leaf Green Tea",
      slug: "kangra-valley-green-tea",
      short: "Crisp Himalayan green tea rich in natural EGCG catechins with zero bitterness.",
      desc: "Steamed whole green tea leaves from the Dhauladhar foothills of Kangra. Clean, grassy, and refreshing with natural antioxidants.",
      cat: "tea-herbal-tea",
      brand: "himalaya-apiary",
      featured: false,
      bestseller: true,
      newArrival: false,
      origin: "Palampur, Himachal Pradesh",
      sourcing: "Smallholder organic tea gardens in Kangra Valley.",
      ingredients: "100% Organic Kangra Green Tea Leaves",
      nutrition: '{"Energy":"0 kcal","Polyphenols":"28%"}',
      storage: "Store in a cool dry tin.",
      mfg: "Pan-fired and gently rolled.",
      shelf: "18 Months",
      certs: "India Organic, GI Tagged",
      tags: "tea,green-tea,kangra,antioxidant",
      hsn: "0902",
      gst: 5,
      icon: "leaf" as const,
      bg: "#E2EFE0",
      acc: "#285943",
      variants: [
        { name: "100g Tin", sku: "ARN-TEA-KNG100", bc: "890100300301", mrp: 399, price: 349, cost: 180, g: 100, stock: 64, min: 15, def: true },
        { name: "250g Pouch", sku: "ARN-TEA-KNG250", bc: "890100300302", mrp: 849, price: 749, cost: 390, g: 250, stock: 30, min: 10, def: false },
      ],
    },
    {
      name: "Assam CTC Spiced Masala Chai",
      slug: "assam-ctc-spiced-masala-chai",
      short: "Malted Assam CTC tea blended with green cardamom, ginger, cinnamon & clove.",
      desc: "Full-bodied organic Assam CTC crafted for traditional Indian milk chai, infused with freshly crushed Malabar spices.",
      cat: "tea-herbal-tea",
      brand: "aranya-reserve",
      featured: false,
      bestseller: true,
      newArrival: true,
      origin: "Upper Assam & Kerala",
      sourcing: "Direct-trade Assam tea + Idukki spices.",
      ingredients: "Organic Assam CTC (82%), Ginger, Green Cardamom, Cinnamon, Clove",
      nutrition: '{"Energy":"2 kcal"}',
      storage: "Keep tightly sealed.",
      mfg: "Small-batch spice blended.",
      shelf: "12 Months",
      certs: "India Organic, FSSAI",
      tags: "tea,masala-chai,assam-tea,chai",
      hsn: "0902",
      gst: 5,
      icon: "leaf" as const,
      bg: "#F2E5D5",
      acc: "#7D4E2D",
      variants: [
        { name: "250g Pack", sku: "ARN-TEA-MSC250", bc: "890100300401", mrp: 379, price: 329, cost: 175, g: 250, stock: 75, min: 15, def: true },
        { name: "500g Family Pack", sku: "ARN-TEA-MSC500", bc: "890100300402", mrp: 699, price: 599, cost: 320, g: 500, stock: 40, min: 10, def: false },
      ],
    },
    {
      name: "Kashmiri Saffron Kahwa Green Tea",
      slug: "kashmiri-saffron-kahwa-tea",
      short: "Traditional Kashmiri green tea infused with Pampore saffron, cardamom & almonds.",
      desc: "Warming ceremonial Kashmiri Kahwa combining whole green tea leaves with Mogra saffron strands, crushed almonds, and cinnamon.",
      cat: "tea-herbal-tea",
      brand: "aranya-reserve",
      featured: true,
      bestseller: false,
      newArrival: true,
      origin: "Pampore, Kashmir",
      sourcing: "GI-tagged Pampore saffron + Himalayan green tea.",
      ingredients: "Organic Green Tea, Kashmiri Saffron, Cardamom, Cinnamon, Almond Slivers",
      nutrition: '{"Energy":"5 kcal"}',
      storage: "Store in an airtight glass jar.",
      mfg: "Hand-blended in small batches.",
      shelf: "12 Months",
      certs: "India Organic, FSSAI",
      tags: "tea,kahwa,kashmiri-tea,saffron",
      hsn: "0902",
      gst: 5,
      icon: "leaf" as const,
      bg: "#F6E7D8",
      acc: "#9A4A2D",
      variants: [
        { name: "100g Glass Jar", sku: "ARN-TEA-KHW100", bc: "890100300501", mrp: 649, price: 549, cost: 310, g: 100, stock: 28, min: 10, def: true },
      ],
    },
    {
      name: "Wild Forest Multiflora Raw Honey",
      slug: "wild-forest-multiflora-raw-honey",
      short: "Unheated, unfiltered raw honey harvested from Himalayan foothills.",
      desc: "Ethically harvested from wild bee colonies without heat pasteurization, preserving live enzymes, pollen, and natural antioxidants.",
      cat: "organic-honey",
      brand: "himalaya-apiary",
      featured: true,
      bestseller: true,
      newArrival: false,
      origin: "Jim Corbett & Almora, Uttarakhand",
      sourcing: "Collected by certified forest honey gatherers.",
      ingredients: "100% Raw Unfiltered Forest Honey",
      nutrition: '{"Energy":"304 kcal","Carbohydrates":"82g","Natural Sugars":"80g"}',
      storage: "Store at room temperature. Crystallization is natural.",
      mfg: "Cold-extracted and NMR-tested.",
      shelf: "24 Months",
      certs: "India Organic, NMR Tested, FSSAI",
      tags: "honey,raw-honey,wild-forest,multiflora",
      hsn: "0409",
      gst: 5,
      icon: "honey" as const,
      bg: "#F6E9CE",
      acc: "#9A6B2F",
      variants: [
        { name: "250g", sku: "ARN-HNY-250", bc: "890100200101", mrp: 399, price: 349, cost: 190, g: 250, stock: 80, min: 15, def: false },
        { name: "500g", sku: "ARN-HNY-500", bc: "890100200102", mrp: 749, price: 649, cost: 350, g: 500, stock: 54, min: 12, def: true },
        { name: "1kg", sku: "ARN-HNY-1KG", bc: "890100200103", mrp: 1399, price: 1199, cost: 660, g: 1000, stock: 0, min: 8, def: false },
      ],
    },
    {
      name: "Kashmiri White Acacia Raw Honey",
      slug: "kashmiri-white-acacia-raw-honey",
      short: "Delicate, slow-crystallizing monofloral Acacia honey from Kashmir valleys.",
      desc: "Light, floral, and naturally low-glycemic monofloral honey harvested during the brief spring Acacia bloom in Kashmir.",
      cat: "organic-honey",
      brand: "himalaya-apiary",
      featured: true,
      bestseller: false,
      newArrival: true,
      origin: "Pulwama, Kashmir",
      sourcing: "Single-bloom spring Acacia apiaries.",
      ingredients: "100% Pure Raw Kashmiri Acacia Honey",
      nutrition: '{"Energy":"302 kcal","Carbohydrates":"81g"}',
      storage: "Store in a cool, dry place.",
      mfg: "Unheated and unblended.",
      shelf: "24 Months",
      certs: "India Organic, NMR Tested, FSSAI",
      tags: "honey,acacia-honey,kashmiri-honey,raw",
      hsn: "0409",
      gst: 5,
      icon: "honey" as const,
      bg: "#FBF3DC",
      acc: "#8A6D3B",
      variants: [
        { name: "250g", sku: "ARN-HNY-ACA250", bc: "890100200201", mrp: 549, price: 479, cost: 270, g: 250, stock: 35, min: 10, def: true },
        { name: "500g", sku: "ARN-HNY-ACA500", bc: "890100200202", mrp: 999, price: 899, cost: 510, g: 500, stock: 20, min: 8, def: false },
      ],
    },
  ];

  const createdVariants: { id: string; productId: string; productName: string; variantName: string; sku: string; mrp: number; price: number; gstRate: number }[] = [];

  for (const p of productDefs) {
    const photoMap: Record<string, string> = {
      "normal-a2-gir-cow-bilona-ghee": "/images/products/normal-a2-gir-cow-bilona-ghee.jpg",
      "turmeric-infused-a2-bilona-ghee": "/images/products/turmeric-infused-a2-bilona-ghee.jpg",
      "wild-forest-multiflora-raw-honey": "/images/products/wild-forest-honey.jpg",
      "kashmiri-white-acacia-raw-honey": "/images/products/wild-forest-honey.jpg",
    };
    const imgPath = photoMap[p.slug] || "/images/products/tea-collection.jpg";
    createOrganicSvg(
      path.join(imgProdDir, `${p.slug}.svg`),
      p.name.slice(0, 26),
      p.origin,
      p.bg,
      p.acc,
      p.icon
    );

    const prod = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        shortDescription: p.short,
        description: p.desc,
        categoryId: categories[p.cat],
        brandId: brands[p.brand],
        status: "PUBLISHED",
        isFeatured: p.featured,
        isBestseller: p.bestseller,
        isNewArrival: p.newArrival,
        isOrganicCertified: true,
        origin: p.origin,
        sourcingStory: p.sourcing,
        ingredients: p.ingredients,
        nutritionalInfo: p.nutrition,
        storageInstructions: p.storage,
        manufacturingInfo: p.mfg,
        shelfLife: p.shelf,
        certifications: p.certs,
        tags: p.tags,
        hsnCode: p.hsn,
        gstRate: p.gst,
        seoTitle: `${p.name} | Aranya Organics`,
        seoDescription: p.short,
        ratingAvg: 4.9,
        reviewCount: 2,
        images: { create: [{ url: imgPath, alt: p.name, sortOrder: 0, isPrimary: true }] },
        variants: {
          create: p.variants.map((v) => ({
            name: v.name,
            sku: v.sku,
            barcode: v.bc,
            mrp: v.mrp,
            sellingPrice: v.price,
            costPrice: v.cost,
            weightGrams: v.g,
            stock: v.stock,
            minStockLevel: v.min,
            isDefault: v.def,
          })),
        },
      },
      include: { variants: true },
    });

    for (const v of prod.variants) {
      createdVariants.push({
        id: v.id,
        productId: prod.id,
        productName: prod.name,
        variantName: v.name,
        sku: v.sku,
        mrp: v.mrp,
        price: v.sellingPrice,
        gstRate: prod.gstRate,
      });

      if (v.stock > 0) {
        const batch = await prisma.inventoryBatch.create({
          data: {
            variantId: v.id,
            batchNumber: `BATCH-${v.sku}-26A`,
            quantity: v.stock,
            remainingQty: v.stock,
            costPrice: v.costPrice,
            manufacturedAt: new Date(Date.now() - 20 * 86400000),
            expiresAt: new Date(Date.now() + 330 * 86400000),
            supplierId: sup1.id,
          },
        });
        await prisma.inventoryMovement.create({
          data: {
            variantId: v.id,
            batchId: batch.id,
            type: "INWARD",
            quantity: v.stock,
            previousStock: 0,
            newStock: v.stock,
            unitCost: v.costPrice,
            referenceType: "MANUAL",
            reason: "Opening stock seed",
            performedById: admin.id,
          },
        });
      }
    }

    await prisma.review.createMany({
      data: [
        {
          productId: prod.id,
          userId: cust1.id,
          rating: 5,
          title: "Pure & authentic",
          comment: `Loved the ${p.name}. Fresh batch aroma and clean glass packaging.`,
          isVerifiedPurchase: true,
        },
        {
          productId: prod.id,
          userId: cust2.id,
          rating: 5,
          title: "Worth every rupee",
          comment: "Consistent organic quality across every order.",
          isVerifiedPurchase: true,
        },
      ],
    });
  }

  // Sample Orders
  if (createdVariants.length >= 4) {
    const sampleOrders = [
      { num: "ARN-2026-1001", user: cust1, status: "DELIVERED", pm: "UPI", ps: "PAID", daysAgo: 12, vIdx: 1, qty: 1 },
      { num: "ARN-2026-1002", user: cust2, status: "DELIVERED", pm: "ONLINE", ps: "PAID", daysAgo: 6, vIdx: 4, qty: 2 },
      { num: "ARN-2026-1003", user: cust1, status: "PACKED", pm: "COD", ps: "PENDING", daysAgo: 1, vIdx: 7, qty: 1 },
    ];
    for (const so of sampleOrders) {
      const v = createdVariants[so.vIdx % createdVariants.length];
      const total = v.price * so.qty;
      const gstAmt = Number(((total * v.gstRate) / (100 + v.gstRate)).toFixed(2));
      const createdAt = new Date(Date.now() - so.daysAgo * 86400000);
      await prisma.order.create({
        data: {
          orderNumber: so.num,
          userId: so.user.id,
          shippingName: so.user.name,
          shippingPhone: so.user.phone || "+91 98000 00000",
          shippingLine1: "402 Banyan Grove, Bandra West",
          shippingCity: "Mumbai",
          shippingState: "Maharashtra",
          shippingPincode: "400001",
          status: so.status,
          paymentMethod: so.pm,
          paymentStatus: so.ps,
          subtotal: total,
          gstAmount: gstAmt,
          cgstAmount: Number((gstAmt / 2).toFixed(2)),
          sgstAmount: Number((gstAmt / 2).toFixed(2)),
          totalAmount: total,
          createdAt,
          items: {
            create: [
              {
                productId: v.productId,
                variantId: v.id,
                productName: v.productName,
                variantName: v.variantName,
                sku: v.sku,
                quantity: so.qty,
                mrp: v.mrp,
                unitPrice: v.price,
                gstRate: v.gstRate,
                gstAmount: gstAmt,
                totalPrice: total,
              },
            ],
          },
          timeline: {
            create: [{ status: so.status, note: `Order ${so.status}`, notifiedCustomer: true, createdAt }],
          },
        },
      });
    }
  }

  console.log("Focused Prisma seed completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
