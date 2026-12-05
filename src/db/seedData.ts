import type {
  ProductColorVariant,
  ProductComponentItem,
} from './schema.ts';

export const IMG_HERO_STITCHING =
  '/src/assets/images/hero_artisan_stitching_1796393414027.jpg';
export const IMG_KURTI_EARRINGS =
  '/src/assets/images/set_kurti_earrings_1796393405998.jpg';
export const IMG_KURTI_PALAZZO =
  '/src/assets/images/set_kurti_palazzo_1796393406617.jpg';
export const IMG_TOP_OFFICIAL =
  '/src/assets/images/set_top_official_earrings_1796393407715.jpg';
export const IMG_EARRINGS_BANGLES =
  '/src/assets/images/set_earrings_bangles_1796393408850.jpg';
export const IMG_KURTI_BANGLES_DUO =
  '/src/assets/images/set_kurti_bangles_duo_1796393408561.jpg';

export interface SeedCategory {
  slug: string;
  name: string;
  kind: 'set' | 'collection';
  shortDescription: string;
  imageUrl: string;
  displayOrder: number;
}

export interface SeedProduct {
  slug: string;
  sku: string;
  name: string;
  subtitle: string;
  description: string;
  setCategorySlug: string;
  collectionSlug: string;
  collectionSlugs: string[];
  occasion: 'Official' | 'Casual' | 'Ethnic' | 'Festive';
  pricePaise: number;
  originalPricePaise: number | null;
  priceInr: number;
  originalPriceInr: number | null;
  badge: string | null;
  fabric: string;
  craftsmanship: string;
  careInstructions: string;
  colorName: string;
  colorHex: string;
  colorVariants: ProductColorVariant[];
  imageUrl: string;
  galleryUrls: string[];
  sizes: string[];
  bangleSizes: string[];
  components: ProductComponentItem[];
  stockCount: number;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isKurtiBanglePair: boolean;
  showroomChamber: 'atelier' | 'festive' | 'everyday' | 'jewels' | null;
}

export interface SeedCoupon {
  code: string;
  description: string;
  discountType: 'percent' | 'flat_paise';
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  active: boolean;
}

export interface SeedReview {
  productSlug: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
}

function comp(
  name: string,
  type: ProductComponentItem['type'],
  material: string,
  individualPriceInr: number,
  detail: string,
  imageUrl: string,
): ProductComponentItem {
  return {
    name,
    type,
    material,
    individualPricePaise: Math.round(individualPriceInr * 100),
    detail,
    imageUrl,
    canBuyIndividually: true,
  };
}

function makeProduct(
  raw: Omit<SeedProduct, 'pricePaise' | 'originalPricePaise'>,
): SeedProduct {
  return {
    ...raw,
    pricePaise: Math.round(raw.priceInr * 100),
    originalPricePaise:
      raw.originalPriceInr != null ? Math.round(raw.originalPriceInr * 100) : null,
  };
}

export const SEED_CATEGORIES: SeedCategory[] = [
  // Shop by Set (6)
  {
    slug: 'kurti-earrings',
    name: 'Kurti + Earrings',
    kind: 'set',
    shortDescription:
      'Hand-embroidered silk and cotton kurtis thoughtfully matched with handcrafted antique-gold earrings.',
    imageUrl: IMG_KURTI_EARRINGS,
    displayOrder: 1,
  },
  {
    slug: 'kurti-palazzo',
    name: 'Kurti + Palazzo',
    kind: 'set',
    shortDescription:
      'Fluid silhouettes paired in tonal harmony — tailored kurtis with graceful wide-leg palazzos.',
    imageUrl: IMG_KURTI_PALAZZO,
    displayOrder: 2,
  },
  {
    slug: 'kurti-palazzo-dupatta',
    name: 'Kurti + Palazzo + Dupatta',
    kind: 'set',
    shortDescription:
      'Complete three-piece heirloom ensembles finished with gossamer zari-edged organza dupattas.',
    imageUrl: IMG_KURTI_PALAZZO,
    displayOrder: 3,
  },
  {
    slug: 'top-official-earrings',
    name: 'Top + Official Earrings',
    kind: 'set',
    shortDescription:
      'Wrinkle-resistant tailored ethnic tops paired with understated brushed-gold and pearl office drops.',
    imageUrl: IMG_TOP_OFFICIAL,
    displayOrder: 4,
  },
  {
    slug: 'earrings-bangles',
    name: 'Earrings + Bangles',
    kind: 'set',
    shortDescription:
      'Artisanal kundan jhumkas and chandbalis curated alongside matching silk-thread and gold bangles.',
    imageUrl: IMG_EARRINGS_BANGLES,
    displayOrder: 5,
  },
  {
    slug: 'kurti-bangles',
    name: 'Kurti + Bangles',
    kind: 'set',
    shortDescription:
      'Two signature details, one effortless look — heritage kurtis paired with gleaming wrist stacks.',
    imageUrl: IMG_KURTI_BANGLES_DUO,
    displayOrder: 6,
  },

  // Shop by Collection (6)
  {
    slug: 'everyday-elegance',
    name: 'Everyday Elegance',
    kind: 'collection',
    shortDescription:
      'Breathable Chanderi cottons and weightless pairings made for unhurried daily grace.',
    imageUrl: IMG_KURTI_EARRINGS,
    displayOrder: 11,
  },
  {
    slug: 'festive-edit',
    name: 'Festive Edit',
    kind: 'collection',
    shortDescription:
      'Luminous zari embroidery, antique kundan, and champagne silk hues crafted for evening celebrations.',
    imageUrl: IMG_KURTI_BANGLES_DUO,
    displayOrder: 12,
  },
  {
    slug: 'office-wear',
    name: 'Office Wear',
    kind: 'collection',
    shortDescription:
      'Poised architectural necklines paired with refined minimalist pearl and brass studs.',
    imageUrl: IMG_TOP_OFFICIAL,
    displayOrder: 13,
  },
  {
    slug: 'wedding-collection',
    name: 'Wedding Collection',
    kind: 'collection',
    shortDescription:
      'Heirloom three-piece silhouettes and handcrafted bridal accents steeped in royal craft.',
    imageUrl: IMG_KURTI_PALAZZO,
    displayOrder: 14,
  },
  {
    slug: 'traditional-classics',
    name: 'Traditional Classics',
    kind: 'collection',
    shortDescription:
      'Timeless Indian motifs — paisley zari, gota patti, and pearl jhumkas passed down through generations.',
    imageUrl: IMG_EARRINGS_BANGLES,
    displayOrder: 15,
  },
  {
    slug: 'modern-ethnic',
    name: 'Modern Ethnic',
    kind: 'collection',
    shortDescription:
      'Contemporary neutral palettes and clean tailoring infused with subtle handcrafted Indian detailing.',
    imageUrl: IMG_HERO_STITCHING,
    displayOrder: 16,
  },
];

export const SEED_COUPONS: SeedCoupon[] = [
  {
    code: 'ZARI10',
    description: '10% off on orders above ₹1,500 (max discount ₹600)',
    discountType: 'percent',
    discountValue: 10,
    minOrderPaise: 150000,
    maxDiscountPaise: 60000,
    active: true,
  },
  {
    code: 'FESTIVE500',
    description: 'Flat ₹500 off on festive ensembles above ₹3,500',
    discountType: 'flat_paise',
    discountValue: 50000,
    minOrderPaise: 350000,
    maxDiscountPaise: null,
    active: true,
  },
  {
    code: 'WELCOME15',
    description: '15% welcome privilege on your first order above ₹999 (max ₹750)',
    discountType: 'percent',
    discountValue: 15,
    minOrderPaise: 99900,
    maxDiscountPaise: 75000,
    active: true,
  },
];

export const SEED_PRODUCTS: SeedProduct[] = [
  makeProduct({
    slug: 'gulab-chanderi-kurti-chandbali-set',
    sku: 'ZL-KE-101',
    name: 'Gulab Chanderi Kurti & Pearl Chandbali Set',
    subtitle: 'Blush Rose Chanderi Silk · Hand-Embroidered Neckline + Chandbalis',
    description:
      'Woven from featherlight blush Chanderi silk and traced with antique gold zari paisley motifs along the neckline and cuffs. Delivered ready-paired with hand-set pearl and kundan chandbali earrings that echo the exact warm gold tone of the threadwork.',
    setCategorySlug: 'kurti-earrings',
    collectionSlug: 'everyday-elegance',
    collectionSlugs: ['everyday-elegance', 'festive-edit', 'traditional-classics'],
    occasion: 'Ethnic',
    priceInr: 2299,
    originalPriceInr: 2799,
    badge: 'New Arrival',
    fabric: 'Pure Chanderi Silk-Cotton Blend with Mulmul Lining',
    craftsmanship: 'Hand-guided Resham & Antique Zari Aari Embroidery',
    careInstructions: 'Dry clean recommended; store jewelry in velvet pouch.',
    colorName: 'Soft Blush Rose',
    colorHex: '#E5BEB8',
    colorVariants: [
      { name: 'Soft Blush Rose', hex: '#E5BEB8', productSlug: 'gulab-chanderi-kurti-chandbali-set' },
      { name: 'Kora Ivory & Gold', hex: '#EFE4D0', productSlug: 'vaidehi-zari-artisan-kurti-earrings-set' },
      { name: 'Soft Petal Pink', hex: '#EBCBC6', productSlug: 'ananya-cotton-kurti-jhumka-casual-set' },
    ],
    imageUrl: IMG_KURTI_EARRINGS,
    galleryUrls: [IMG_KURTI_EARRINGS, IMG_HERO_STITCHING, IMG_EARRINGS_BANGLES],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Gulab Zari Embroidered Chanderi Kurti',
        'kurti',
        'Chanderi Silk-Cotton, Mulmul Lining',
        1999,
        'Straight-cut calf-length kurti with artisanal paisley yoke and scalloped cuffs.',
        IMG_KURTI_EARRINGS,
      ),
      comp(
        'Noor Freshwater Pearl Chandbalis',
        'earrings',
        '22k Antique Gold-Plated Brass & Shell Pearls',
        800,
        'Featherweight crescent chandbalis hand-strung with clustered ivory pearl drops.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 22,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: true,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'everyday',
  }),
  makeProduct({
    slug: 'noor-ivory-zari-three-piece-ensemble',
    sku: 'ZL-KPD-201',
    name: 'Noor Ivory Zari Kurti, Palazzo & Organza Dupatta',
    subtitle: 'Warm Ivory Tissue Silk · Complete Three-Piece Couture Set',
    description:
      'Our signature celebration silhouette. An intricately embroidered warm ivory tissue-silk kurti meets fluid champagne pleated palazzos and a weightless zari-bordered organza dupatta — every undertone calibrated under natural daylight so the ensemble reads as one uninterrupted sculpture.',
    setCategorySlug: 'kurti-palazzo-dupatta',
    collectionSlug: 'wedding-collection',
    collectionSlugs: ['wedding-collection', 'festive-edit', 'traditional-classics'],
    occasion: 'Festive',
    priceInr: 4499,
    originalPriceInr: 5299,
    badge: 'Bestseller',
    fabric: 'Handloom Ivory Tissue Silk & Sheer Silk Organza',
    craftsmanship: '48 Hours of Hand Marodi Zari & Sequined Gota Patti Trim',
    careInstructions: 'Dry clean only; steam iron on reverse.',
    colorName: 'Warm Ivory & Champagne',
    colorHex: '#EFE6D8',
    colorVariants: [
      { name: 'Warm Ivory & Champagne', hex: '#EFE6D8', productSlug: 'noor-ivory-zari-three-piece-ensemble' },
      { name: 'Champagne Gold', hex: '#DFC9A6', productSlug: 'ruhika-heritage-three-piece-bridal-edit' },
    ],
    imageUrl: IMG_KURTI_PALAZZO,
    galleryUrls: [IMG_KURTI_PALAZZO, IMG_HERO_STITCHING, IMG_KURTI_EARRINGS],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Noor Paisley Zari Tissue Kurti',
        'kurti',
        'Ivory Tissue Silk with Pure Cotton Lining',
        2899,
        'Heirloom paisley border and fine antique gold yoke embroidery.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Champagne Flared Silk Palazzo',
        'palazzo',
        'Crushed Champagne Chanderi Silk',
        1450,
        'High-waisted wide drape with concealed side zip and pockets.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Gossamer Zari-Edged Organza Dupatta',
        'dupatta',
        'Pure Silk Organza with Buti Motifs',
        950,
        '2.5-metre airy organza drape finished with fine antique gota border.',
        IMG_HERO_STITCHING,
      ),
    ],
    stockCount: 14,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: true,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'festive',
  }),
  makeProduct({
    slug: 'meher-champagne-workwear-top-pearl-drops',
    sku: 'ZL-TO-301',
    name: 'Meher Champagne Raw Silk Top & Baroque Pearl Drops',
    subtitle: 'Tailored Mandarin Collar · Paired with Matte Gold Office Earrings',
    description:
      'Designed for boardrooms that appreciate quiet luxury. Tailored in crease-resistant champagne raw silk with tonal resham placket embroidery and fabric-covered buttons, effortlessly completed by brushed antique-gold studs suspending luminous baroque pearls.',
    setCategorySlug: 'top-official-earrings',
    collectionSlug: 'office-wear',
    collectionSlugs: ['office-wear', 'modern-ethnic', 'everyday-elegance'],
    occasion: 'Official',
    priceInr: 1699,
    originalPriceInr: 2099,
    badge: 'New Arrival',
    fabric: 'Breathable Champagne Raw Silk-Linen Weave',
    craftsmanship: 'Tonal Chikankari-Inspired Placket Threadwork',
    careInstructions: 'Gentle cold hand wash or dry clean.',
    colorName: 'Champagne Beige',
    colorHex: '#E1CEB5',
    colorVariants: [
      { name: 'Champagne Beige', hex: '#E1CEB5', productSlug: 'meher-champagne-workwear-top-pearl-drops' },
      { name: 'Warm Alabaster', hex: '#F3ECE1', productSlug: 'diya-minimalist-office-top-stud-set' },
      { name: 'Warm Sandstone', hex: '#DFCBB2', productSlug: 'shreya-sandstone-office-kurti-bangles' },
    ],
    imageUrl: IMG_TOP_OFFICIAL,
    galleryUrls: [IMG_TOP_OFFICIAL, IMG_HERO_STITCHING],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    bangleSizes: [],
    components: [
      comp(
        'Meher Tonal Embroidered Mandarin Top',
        'top',
        'Champagne Raw Silk-Linen',
        1450,
        'Structured collar, fine potli buttons, and tailored cuffs.',
        IMG_TOP_OFFICIAL,
      ),
      comp(
        'Saira Brushed Gold & Baroque Pearl Drops',
        'earrings',
        'Hypoallergenic Matte Gold Brass & Freshwater Pearls',
        649,
        'Ultralight 6g office drops crafted for all-day comfort.',
        IMG_TOP_OFFICIAL,
      ),
    ],
    stockCount: 28,
    deliveryDaysMin: 2,
    deliveryDaysMax: 4,
    isNewArrival: true,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'everyday',
  }),
  makeProduct({
    slug: 'zoya-dusty-rose-kundan-jhumka-bangle-set',
    sku: 'ZL-EB-401',
    name: 'Zoya Kundan Jhumkas & Dusty Rose Silk Bangle Stack',
    subtitle: '10-Piece Handcrafted Bangle Stack + Matching Pearl Jhumkas',
    description:
      'An heirloom jewelry pairing that eliminates hours of matching. Hand-wrapped dusty rose mulberry silk bangles alternate with antique gold kundan-studded kadas, partnered with tiered pearl-fringed jhumkas finished in the same warm matte gold patina.',
    setCategorySlug: 'earrings-bangles',
    collectionSlug: 'traditional-classics',
    collectionSlugs: ['traditional-classics', 'festive-edit', 'wedding-collection'],
    occasion: 'Festive',
    priceInr: 1499,
    originalPriceInr: 1899,
    badge: 'Bestseller',
    fabric: 'Mulberry Silk Thread, Hand-Cut Polki Kundan & Brass',
    craftsmanship: 'Jaipur Kundan Meenakari Setting & Silk Wrapping',
    careInstructions: 'Keep away from perfume and moisture; store flat in box.',
    colorName: 'Dusty Rose & Antique Gold',
    colorHex: '#B77C83',
    colorVariants: [
      { name: 'Dusty Rose & Antique Gold', hex: '#B77C83', productSlug: 'zoya-dusty-rose-kundan-jhumka-bangle-set' },
      { name: 'Champagne Gold', hex: '#C8AE7E', productSlug: 'tara-pearl-stud-silk-bangle-mini-set' },
    ],
    imageUrl: IMG_EARRINGS_BANGLES,
    galleryUrls: [IMG_EARRINGS_BANGLES, IMG_KURTI_BANGLES_DUO],
    sizes: ['One Size'],
    bangleSizes: ['2-2', '2-4', '2-6', '2-8'],
    components: [
      comp(
        'Zoya Tiered Kundan & Pearl Jhumkas',
        'earrings',
        'Antique Matte Gold Brass, Polki Kundan, Pearls',
        949,
        'Architectural crescent top with pearl-fringed bell jhumka.',
        IMG_EARRINGS_BANGLES,
      ),
      comp(
        '10-Piece Dusty Rose & Kundan Bangle Stack',
        'bangles',
        'Silk-Wrapped Alloy & Kundan Pearl Kadas',
        950,
        'Ready-stacked set of 10 bangles in balanced gold and rose proportions.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 31,
    deliveryDaysMin: 2,
    deliveryDaysMax: 4,
    isNewArrival: true,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'jewels',
  }),
  makeProduct({
    slug: 'aaradhya-mauve-silk-kurti-kundan-bangles',
    sku: 'ZL-KB-501',
    name: 'Aaradhya Mauve Zari Kurti & Pearl Kundan Bangle Set',
    subtitle: 'Signature Kurti + Bangles Pairing · Complete Festive Duo',
    description:
      'Two refined details united in effortless harmony. Our muted rose-mauve raw silk kurti features dense antique gold zari florals framing a sculpted notched neckline, paired directly with a gleaming 4-piece kundan and seed-pearl kada bangle set.',
    setCategorySlug: 'kurti-bangles',
    collectionSlug: 'festive-edit',
    collectionSlugs: ['festive-edit', 'wedding-collection', 'traditional-classics'],
    occasion: 'Festive',
    priceInr: 2699,
    originalPriceInr: 3398,
    badge: 'New Arrival',
    fabric: 'Pure Mauve Raw Silk with Breathable Cotton Voile Lining',
    craftsmanship: 'Hand Zardozi Neckline + Jaipur Kundan & Pearl Kadas',
    careInstructions: 'Dry clean kurti; wipe bangles with soft dry cloth.',
    colorName: 'Muted Rose Mauve',
    colorHex: '#A7727A',
    colorVariants: [
      { name: 'Muted Rose Mauve', hex: '#A7727A', productSlug: 'aaradhya-mauve-silk-kurti-kundan-bangles' },
      { name: 'Blush Petal', hex: '#E8C5BE', productSlug: 'kashish-blush-kurti-silk-thread-bangles' },
      { name: 'Antique Ivory', hex: '#F0E6D5', productSlug: 'devika-ivory-kurti-heritage-gold-bangles' },
      { name: 'Warm Sandstone', hex: '#DFCBB2', productSlug: 'shreya-sandstone-office-kurti-bangles' },
    ],
    imageUrl: IMG_KURTI_BANGLES_DUO,
    galleryUrls: [IMG_KURTI_BANGLES_DUO, IMG_HERO_STITCHING, IMG_EARRINGS_BANGLES],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: ['2-2', '2-4', '2-6', '2-8'],
    components: [
      comp(
        'Aaradhya Zari-Yoke Rose Mauve Silk Kurti',
        'kurti',
        'Raw Mulberry Silk-Blend with Cotton Lining',
        2299,
        'Intricately embroidered antique gold floral neckline with tailored three-quarter sleeves.',
        IMG_KURTI_BANGLES_DUO,
      ),
      comp(
        'Maharani Pearl & Kundan Kada Set (Set of 4)',
        'bangles',
        'Antique Gold-Plated Brass, Glass Kundan & Seed Pearls',
        1099,
        'Two kundan statement kadas flanked by hand-woven cluster pearl bangles.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 19,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: true,
    isBestseller: true,
    isKurtiBanglePair: true,
    showroomChamber: 'atelier',
  }),
  makeProduct({
    slug: 'kashish-blush-kurti-silk-thread-bangles',
    sku: 'ZL-KB-502',
    name: 'Kashish Blush Chanderi Kurti & Rose Silk Bangles',
    subtitle: 'Signature Kurti + Bangles Pairing · Daytime Elegance Duo',
    description:
      'Delicate blush Chanderi adorned with tonal pink and gold paisley embroidery, custom-paired with our rose silk-thread and matte gold kundan bangle stack for intimate gatherings, pujas, and sunlit luncheons.',
    setCategorySlug: 'kurti-bangles',
    collectionSlug: 'everyday-elegance',
    collectionSlugs: ['everyday-elegance', 'festive-edit'],
    occasion: 'Ethnic',
    priceInr: 2199,
    originalPriceInr: 2798,
    badge: 'Bestseller',
    fabric: 'Handwoven Blush Chanderi Silk-Cotton',
    craftsmanship: 'Fine Paisley Aari Work & Hand-Spun Silk Bangles',
    careInstructions: 'Dry clean kurti; store bangles away from humidity.',
    colorName: 'Blush Petal',
    colorHex: '#E8C5BE',
    colorVariants: [
      { name: 'Blush Petal', hex: '#E8C5BE', productSlug: 'kashish-blush-kurti-silk-thread-bangles' },
      { name: 'Muted Rose Mauve', hex: '#A7727A', productSlug: 'aaradhya-mauve-silk-kurti-kundan-bangles' },
      { name: 'Antique Ivory', hex: '#F0E6D5', productSlug: 'devika-ivory-kurti-heritage-gold-bangles' },
    ],
    imageUrl: IMG_KURTI_EARRINGS,
    galleryUrls: [IMG_KURTI_EARRINGS, IMG_EARRINGS_BANGLES, IMG_KURTI_BANGLES_DUO],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    bangleSizes: ['2-2', '2-4', '2-6', '2-8'],
    components: [
      comp(
        'Kashish Blush Paisley Chanderi Kurti',
        'kurti',
        'Chanderi Silk-Cotton',
        1899,
        'Softly draped straight silhouette with subtle micro-sequin highlights.',
        IMG_KURTI_EARRINGS,
      ),
      comp(
        'Gulab Silk-Wrapped Gold Bangle Set (Set of 8)',
        'bangles',
        'Mulberry Silk Thread & Antique Gold Spacer Bangles',
        899,
        'Weightless colour-matched rose bangles with pearl-beaded borders.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 24,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: false,
    isBestseller: true,
    isKurtiBanglePair: true,
    showroomChamber: 'festive',
  }),
  makeProduct({
    slug: 'devika-ivory-kurti-heritage-gold-bangles',
    sku: 'ZL-KB-503',
    name: 'Devika Ivory Tissue Kurti & Heritage Pearl Kadas',
    subtitle: 'Signature Kurti + Bangles Pairing · Heirloom Ivory Duo',
    description:
      'Warm ivory tissue silk illuminated with intricate antique-gold paisley work, curated with sculptural pearl-encrusted kadas that mirror the luminous zari gleam at every wrist movement.',
    setCategorySlug: 'kurti-bangles',
    collectionSlug: 'wedding-collection',
    collectionSlugs: ['wedding-collection', 'festive-edit', 'traditional-classics'],
    occasion: 'Festive',
    priceInr: 3199,
    originalPriceInr: 3948,
    badge: 'Atelier Edit',
    fabric: 'Ivory Tissue Chanderi Silk',
    craftsmanship: 'Hand-Embroidered Paisley Zari & Pearl-Cluster Kada Craft',
    careInstructions: 'Dry clean only.',
    colorName: 'Antique Ivory',
    colorHex: '#F0E6D5',
    colorVariants: [
      { name: 'Antique Ivory', hex: '#F0E6D5', productSlug: 'devika-ivory-kurti-heritage-gold-bangles' },
      { name: 'Muted Rose Mauve', hex: '#A7727A', productSlug: 'aaradhya-mauve-silk-kurti-kundan-bangles' },
    ],
    imageUrl: IMG_KURTI_PALAZZO,
    galleryUrls: [IMG_KURTI_PALAZZO, IMG_KURTI_BANGLES_DUO, IMG_HERO_STITCHING],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: ['2-4', '2-6', '2-8'],
    components: [
      comp(
        'Devika Ivory Heirloom Zari Kurti',
        'kurti',
        'Pure Tissue Silk with Cotton Lining',
        2699,
        'Full paisley hemline and refined keyhole neckline.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Chandrika Clustered Pearl & Kundan Kadas (Set of 4)',
        'bangles',
        '22k Matte Gold Plating & Woven Seed Pearls',
        1249,
        'Hand-finished heirloom kadas with screw-free smooth inner rim.',
        IMG_KURTI_BANGLES_DUO,
      ),
    ],
    stockCount: 12,
    deliveryDaysMin: 3,
    deliveryDaysMax: 6,
    isNewArrival: true,
    isBestseller: false,
    isKurtiBanglePair: true,
    showroomChamber: 'atelier',
  }),
  makeProduct({
    slug: 'ira-champagne-kurti-palazzo-set',
    sku: 'ZL-KP-601',
    name: 'Ira Champagne Silk Kurti & Pleated Palazzo Set',
    subtitle: 'Two-Piece Effortless Drape · Matching Tonal Silhouette',
    description:
      'An understated two-piece staple crafted in luminous champagne silk-cotton. The finely embroidered kurti balances the fluid movement of wide-leg pleated palazzos for graceful transitions from day ceremonies to candlelit dinners.',
    setCategorySlug: 'kurti-palazzo',
    collectionSlug: 'modern-ethnic',
    collectionSlugs: ['modern-ethnic', 'everyday-elegance'],
    occasion: 'Ethnic',
    priceInr: 2899,
    originalPriceInr: 3499,
    badge: 'New Arrival',
    fabric: 'Champagne Chanderi Silk & Viscose Modal Lining',
    craftsmanship: 'Delicate Antique Zari Motifs & Knife-Pleated Hem',
    careInstructions: 'Dry clean recommended.',
    colorName: 'Warm Champagne',
    colorHex: '#E5D3BC',
    colorVariants: [
      { name: 'Warm Champagne', hex: '#E5D3BC', productSlug: 'ira-champagne-kurti-palazzo-set' },
      { name: 'Rose Mauve & Ivory', hex: '#B27C84', productSlug: 'kavya-festive-mauve-kurti-palazzo-set' },
      { name: 'Soft Blush & Ivory', hex: '#EED2CC', productSlug: 'mira-everyday-cotton-palazzo-set' },
    ],
    imageUrl: IMG_KURTI_PALAZZO,
    galleryUrls: [IMG_KURTI_PALAZZO, IMG_HERO_STITCHING],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Ira Zari-Hem Champagne Kurti',
        'kurti',
        'Chanderi Silk',
        2099,
        'Relaxed straight cut with artisanal sleeve borders.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Ira Wide-Leg Pleated Palazzo',
        'palazzo',
        'Fluid Champagne Silk-Blend',
        1400,
        'Elasticated back waist for comfort with crisp front belt.',
        IMG_KURTI_PALAZZO,
      ),
    ],
    stockCount: 16,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: true,
    isBestseller: false,
    isKurtiBanglePair: false,
    showroomChamber: 'everyday',
  }),
  makeProduct({
    slug: 'tara-pearl-stud-silk-bangle-mini-set',
    sku: 'ZL-EB-402',
    name: 'Tara Matte Gold Studs & Champagne Silk Bangles',
    subtitle: 'Under ₹999 Everyday Pairing · Lightweight Daily Accents',
    description:
      'Delicate enough for everyday kurtis yet refined enough for office celebrations. Includes our hammered matte-gold baroque pearl drops paired with four slender champagne-gold silk bangles.',
    setCategorySlug: 'earrings-bangles',
    collectionSlug: 'everyday-elegance',
    collectionSlugs: ['everyday-elegance', 'office-wear'],
    occasion: 'Casual',
    priceInr: 899,
    originalPriceInr: 1199,
    badge: 'Bestseller',
    fabric: 'Brushed Brass, Freshwater Shell Pearl & Silk Thread',
    craftsmanship: 'Hand-Hammered Matte Finish',
    careInstructions: 'Wipe clean with dry microfiber cloth.',
    colorName: 'Champagne Gold',
    colorHex: '#C8AE7E',
    colorVariants: [
      { name: 'Champagne Gold', hex: '#C8AE7E', productSlug: 'tara-pearl-stud-silk-bangle-mini-set' },
      { name: 'Dusty Rose & Antique Gold', hex: '#B77C83', productSlug: 'zoya-dusty-rose-kundan-jhumka-bangle-set' },
    ],
    imageUrl: IMG_EARRINGS_BANGLES,
    galleryUrls: [IMG_EARRINGS_BANGLES, IMG_TOP_OFFICIAL],
    sizes: ['One Size'],
    bangleSizes: ['2-2', '2-4', '2-6', '2-8'],
    components: [
      comp(
        'Tara Hammered Gold Pearl Drops',
        'earrings',
        'Anti-Tarnish Matte Brass & Pearl',
        599,
        'Minimalist daily drop earrings.',
        IMG_TOP_OFFICIAL,
      ),
      comp(
        'Champagne Gold Slender Bangles (Set of 4)',
        'bangles',
        'Silk-Wrapped Core with Fine Pearl Trim',
        600,
        'Stackable everyday bangles.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 42,
    deliveryDaysMin: 2,
    deliveryDaysMax: 4,
    isNewArrival: false,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'jewels',
  }),
  makeProduct({
    slug: 'diya-minimalist-office-top-stud-set',
    sku: 'ZL-TO-302',
    name: 'Diya Ivory Linen-Cotton Top & Petite Pearl Studs',
    subtitle: 'Under ₹999 Workwear Set · Effortless Desk-to-Dinner',
    description:
      'Crafted for crisp summer workdays. A breathable warm-ivory linen-cotton ethnic tunic with fine tonal embroidery along the collar, paired with minimalist matte-gold pearl studs.',
    setCategorySlug: 'top-official-earrings',
    collectionSlug: 'office-wear',
    collectionSlugs: ['office-wear', 'everyday-elegance'],
    occasion: 'Official',
    priceInr: 949,
    originalPriceInr: 1299,
    badge: 'New Arrival',
    fabric: 'Handloom Linen-Cotton Slub',
    craftsmanship: 'Fine Tonal Shadow-Stitch Collar Detailing',
    careInstructions: 'Cold gentle machine wash in laundry bag.',
    colorName: 'Warm Alabaster',
    colorHex: '#F3ECE1',
    colorVariants: [
      { name: 'Warm Alabaster', hex: '#F3ECE1', productSlug: 'diya-minimalist-office-top-stud-set' },
      { name: 'Champagne Beige', hex: '#E1CEB5', productSlug: 'meher-champagne-workwear-top-pearl-drops' },
    ],
    imageUrl: IMG_TOP_OFFICIAL,
    galleryUrls: [IMG_TOP_OFFICIAL, IMG_KURTI_EARRINGS],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    bangleSizes: [],
    components: [
      comp(
        'Diya Mandarin Collar Linen Top',
        'top',
        'Linen-Cotton Blend',
        899,
        'Breathable structured silhouette with concealed placket.',
        IMG_TOP_OFFICIAL,
      ),
      comp(
        'Petite Antique Gold Pearl Studs',
        'earrings',
        'Nickel-Free Matte Gold Brass',
        400,
        'Discreet everyday office studs.',
        IMG_TOP_OFFICIAL,
      ),
    ],
    stockCount: 35,
    deliveryDaysMin: 2,
    deliveryDaysMax: 4,
    isNewArrival: true,
    isBestseller: false,
    isKurtiBanglePair: false,
    showroomChamber: 'everyday',
  }),
  makeProduct({
    slug: 'ananya-cotton-kurti-jhumka-casual-set',
    sku: 'ZL-KE-102',
    name: 'Ananya Rose Mulmul Kurti & Mini Pearl Jhumka Set',
    subtitle: 'Everyday Comfort Pairing · Soft Hand-Block & Thread Detail',
    description:
      'Unrivalled softness for everyday Indian living. Woven in whisper-soft rose mulmul cotton with delicate zari-kissed neckline embroidery, matched with featherlight miniature pearl jhumkas.',
    setCategorySlug: 'kurti-earrings',
    collectionSlug: 'everyday-elegance',
    collectionSlugs: ['everyday-elegance', 'modern-ethnic'],
    occasion: 'Casual',
    priceInr: 1499,
    originalPriceInr: 1799,
    badge: null,
    fabric: '100% Combed Mulmul Cotton',
    craftsmanship: 'Artisanal Resham Yoke Embroidery',
    careInstructions: 'Gentle cold hand wash separately.',
    colorName: 'Soft Petal Pink',
    colorHex: '#EBCBC6',
    colorVariants: [
      { name: 'Soft Petal Pink', hex: '#EBCBC6', productSlug: 'ananya-cotton-kurti-jhumka-casual-set' },
      { name: 'Soft Blush Rose', hex: '#E5BEB8', productSlug: 'gulab-chanderi-kurti-chandbali-set' },
    ],
    imageUrl: IMG_KURTI_EARRINGS,
    galleryUrls: [IMG_KURTI_EARRINGS, IMG_EARRINGS_BANGLES],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Ananya Mulmul Embroidered Kurti',
        'kurti',
        'Combed Mulmul Cotton',
        1299,
        'Relaxed breathable fit with side pockets.',
        IMG_KURTI_EARRINGS,
      ),
      comp(
        'Mini Antique Gold Pearl Jhumkas',
        'earrings',
        'Lightweight Brass & Micro Pearls',
        500,
        'Compact everyday jhumkas that never pull on earlobes.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 27,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: false,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'everyday',
  }),
  makeProduct({
    slug: 'kavya-festive-mauve-kurti-palazzo-set',
    sku: 'ZL-KP-602',
    name: 'Kavya Mauve Zari Kurti & Ivory Silk Palazzo Set',
    subtitle: 'Evening Ethnic Two-Piece · Contrast Warm Ivory Drape',
    description:
      'Rich muted rose-mauve silk embroidered with gleaming gold floral vines, contrasted with flowing warm-ivory palazzos for effortless festive grace without heavy layering.',
    setCategorySlug: 'kurti-palazzo',
    collectionSlug: 'festive-edit',
    collectionSlugs: ['festive-edit', 'traditional-classics'],
    occasion: 'Festive',
    priceInr: 2599,
    originalPriceInr: 3199,
    badge: 'Bestseller',
    fabric: 'Mulberry Raw Silk-Blend & Ivory Chanderi',
    craftsmanship: 'Hand-Guided Antique Zari Floral Embroidery',
    careInstructions: 'Dry clean only.',
    colorName: 'Rose Mauve & Ivory',
    colorHex: '#B27C84',
    colorVariants: [
      { name: 'Rose Mauve & Ivory', hex: '#B27C84', productSlug: 'kavya-festive-mauve-kurti-palazzo-set' },
      { name: 'Warm Champagne', hex: '#E5D3BC', productSlug: 'ira-champagne-kurti-palazzo-set' },
    ],
    imageUrl: IMG_KURTI_BANGLES_DUO,
    galleryUrls: [IMG_KURTI_BANGLES_DUO, IMG_KURTI_PALAZZO],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Kavya Embroidered Mauve Kurti',
        'kurti',
        'Raw Silk-Blend',
        1999,
        'Intricate V-notched zari neckline.',
        IMG_KURTI_BANGLES_DUO,
      ),
      comp(
        'Warm Ivory Flowing Palazzo',
        'palazzo',
        'Chanderi Silk-Cotton',
        1200,
        'Airy wide-leg cut with satin-finished hemline.',
        IMG_KURTI_PALAZZO,
      ),
    ],
    stockCount: 15,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: false,
    isBestseller: true,
    isKurtiBanglePair: false,
    showroomChamber: 'festive',
  }),
  makeProduct({
    slug: 'ruhika-heritage-three-piece-bridal-edit',
    sku: 'ZL-KPD-202',
    name: 'Ruhika Champagne Heritage Kurti, Palazzo & Zari Dupatta',
    subtitle: 'Wedding Edit Three-Piece · Handcrafted Atelier Couture',
    description:
      'Created for sangeet evenings, engagement luncheons, and family milestones. Rich handloom champagne silk embroidered by master karigars, framed by a hand-tasseled zari organza dupatta.',
    setCategorySlug: 'kurti-palazzo-dupatta',
    collectionSlug: 'wedding-collection',
    collectionSlugs: ['wedding-collection', 'festive-edit', 'traditional-classics'],
    occasion: 'Festive',
    priceInr: 5299,
    originalPriceInr: 6199,
    badge: 'Atelier Edit',
    fabric: 'Pure Banarasi Chanderi & Tissue Organza',
    craftsmanship: 'Master Karigar Marodi Zari & Real Gota Edging',
    careInstructions: 'Dry clean only; fold in muslin cloth.',
    colorName: 'Champagne Gold',
    colorHex: '#DFC9A6',
    colorVariants: [
      { name: 'Champagne Gold', hex: '#DFC9A6', productSlug: 'ruhika-heritage-three-piece-bridal-edit' },
      { name: 'Warm Ivory & Champagne', hex: '#EFE6D8', productSlug: 'noor-ivory-zari-three-piece-ensemble' },
    ],
    imageUrl: IMG_KURTI_PALAZZO,
    galleryUrls: [IMG_KURTI_PALAZZO, IMG_HERO_STITCHING, IMG_KURTI_BANGLES_DUO],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    bangleSizes: [],
    components: [
      comp(
        'Ruhika Banarasi Zari Straight Kurti',
        'kurti',
        'Banarasi Chanderi Silk',
        3299,
        'Detailed paisley border and artisanal zari cuffs.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Ruhika Crushed Gold Silk Palazzo',
        'palazzo',
        'Crushed Tissue Silk',
        1700,
        'Generous couture flare with mulmul lining.',
        IMG_KURTI_PALAZZO,
      ),
      comp(
        'Ruhika Scalloped Gota Organza Dupatta',
        'dupatta',
        'Tissue Organza',
        1200,
        'Hand-sewn scattered zari butis and corner tassels.',
        IMG_HERO_STITCHING,
      ),
    ],
    stockCount: 9,
    deliveryDaysMin: 4,
    deliveryDaysMax: 6,
    isNewArrival: true,
    isBestseller: false,
    isKurtiBanglePair: false,
    showroomChamber: 'festive',
  }),
  makeProduct({
    slug: 'shreya-sandstone-office-kurti-bangles',
    sku: 'ZL-KB-504',
    name: 'Shreya Sandstone Silk Kurti & Minimalist Pearl Kadas',
    subtitle: 'Signature Kurti + Bangles Pairing · Refined Office-to-Evening Duo',
    description:
      'Quietly polished for formal daytime occasions and work celebrations. A structured champagne-sandstone silk-linen kurti paired with two slender antique-gold and seed-pearl kadas.',
    setCategorySlug: 'kurti-bangles',
    collectionSlug: 'modern-ethnic',
    collectionSlugs: ['modern-ethnic', 'office-wear'],
    occasion: 'Official',
    priceInr: 1949,
    originalPriceInr: 2448,
    badge: 'New Arrival',
    fabric: 'Sandstone Raw Silk-Linen',
    craftsmanship: 'Tonal Placket Threadwork & Hand-Set Pearl Kadas',
    careInstructions: 'Gentle hand wash or dry clean.',
    colorName: 'Warm Sandstone',
    colorHex: '#DFCBB2',
    colorVariants: [
      { name: 'Warm Sandstone', hex: '#DFCBB2', productSlug: 'shreya-sandstone-office-kurti-bangles' },
      { name: 'Muted Rose Mauve', hex: '#A7727A', productSlug: 'aaradhya-mauve-silk-kurti-kundan-bangles' },
    ],
    imageUrl: IMG_TOP_OFFICIAL,
    galleryUrls: [IMG_TOP_OFFICIAL, IMG_KURTI_BANGLES_DUO],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    bangleSizes: ['2-2', '2-4', '2-6', '2-8'],
    components: [
      comp(
        'Shreya Tailored Sandstone Ethnic Kurti',
        'kurti',
        'Raw Silk-Linen',
        1599,
        'Mandarin collar with tonal artisanal placket embroidery.',
        IMG_TOP_OFFICIAL,
      ),
      comp(
        'Aurelia Slender Pearl & Gold Kadas (Pair)',
        'bangles',
        'Brushed Brass & Micro Pearls',
        849,
        'Sleek office-friendly bangle pair that never clinks.',
        IMG_KURTI_BANGLES_DUO,
      ),
    ],
    stockCount: 20,
    deliveryDaysMin: 2,
    deliveryDaysMax: 4,
    isNewArrival: true,
    isBestseller: false,
    isKurtiBanglePair: true,
    showroomChamber: 'atelier',
  }),
  makeProduct({
    slug: 'vaidehi-zari-artisan-kurti-earrings-set',
    sku: 'ZL-KE-103',
    name: 'Vaidehi Handloom Ivory Zari Kurti & Kundan Drops',
    subtitle: 'Traditional Classics · Heirloom Zari + Kundan Craft',
    description:
      'Celebrating the steady hand of our master weavers. Handloom ivory fabric embellished with gold zari floral motifs, accompanied by sculptural kundan drop earrings.',
    setCategorySlug: 'kurti-earrings',
    collectionSlug: 'traditional-classics',
    collectionSlugs: ['traditional-classics', 'festive-edit'],
    occasion: 'Ethnic',
    priceInr: 3399,
    originalPriceInr: 3999,
    badge: 'Atelier Edit',
    fabric: 'Handloom Kora Chanderi Silk',
    craftsmanship: 'Hand-Guided Antique Zari Floral Embroidery',
    careInstructions: 'Dry clean only.',
    colorName: 'Kora Ivory & Gold',
    colorHex: '#EFE4D0',
    colorVariants: [
      { name: 'Kora Ivory & Gold', hex: '#EFE4D0', productSlug: 'vaidehi-zari-artisan-kurti-earrings-set' },
      { name: 'Soft Blush Rose', hex: '#E5BEB8', productSlug: 'gulab-chanderi-kurti-chandbali-set' },
    ],
    imageUrl: IMG_HERO_STITCHING,
    galleryUrls: [IMG_HERO_STITCHING, IMG_KURTI_PALAZZO, IMG_EARRINGS_BANGLES],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Vaidehi Kora Silk Zari Kurti',
        'kurti',
        'Handloom Kora Chanderi',
        2999,
        'Rich floral zari embroidery at bodice and sleeve cuffs.',
        IMG_HERO_STITCHING,
      ),
      comp(
        'Vaidehi Antique Kundan Drop Earrings',
        'earrings',
        '22k Gold-Plated Brass & Polki Kundan',
        1000,
        'Classic teardrop kundan framed with fine seed pearls.',
        IMG_EARRINGS_BANGLES,
      ),
    ],
    stockCount: 11,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: false,
    isBestseller: false,
    isKurtiBanglePair: false,
    showroomChamber: 'atelier',
  }),
  makeProduct({
    slug: 'mira-everyday-cotton-palazzo-set',
    sku: 'ZL-KP-603',
    name: 'Mira Blush Mulmul Kurti & Ivory Palazzo Set',
    subtitle: 'Casual Everyday Pairing · Breathable All-Day Comfort',
    description:
      'An airy, relaxed-fit blush cotton kurti with fine floral collar embroidery, effortlessly matched with pleated warm-ivory cotton palazzos for effortless everyday dressing.',
    setCategorySlug: 'kurti-palazzo',
    collectionSlug: 'everyday-elegance',
    collectionSlugs: ['everyday-elegance', 'modern-ethnic'],
    occasion: 'Casual',
    priceInr: 1849,
    originalPriceInr: 2299,
    badge: null,
    fabric: '100% Pure Mulmul & Cotton Cambric',
    craftsmanship: 'Delicate Tonal Resham Embroidery',
    careInstructions: 'Cold gentle hand wash.',
    colorName: 'Soft Blush & Ivory',
    colorHex: '#EED2CC',
    colorVariants: [
      { name: 'Soft Blush & Ivory', hex: '#EED2CC', productSlug: 'mira-everyday-cotton-palazzo-set' },
      { name: 'Warm Champagne', hex: '#E5D3BC', productSlug: 'ira-champagne-kurti-palazzo-set' },
    ],
    imageUrl: IMG_KURTI_EARRINGS,
    galleryUrls: [IMG_KURTI_EARRINGS, IMG_KURTI_PALAZZO],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    bangleSizes: [],
    components: [
      comp(
        'Mira Relaxed Mulmul Kurti',
        'kurti',
        'Pure Mulmul Cotton',
        1299,
        'Lightweight daily wear kurti.',
        IMG_KURTI_EARRINGS,
      ),
      comp(
        'Mira Pleated Cotton Palazzo',
        'palazzo',
        'Breathable Cotton Cambric',
        1000,
        'Comfort waistband with twin deep pockets.',
        IMG_KURTI_PALAZZO,
      ),
    ],
    stockCount: 26,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    isNewArrival: false,
    isBestseller: false,
    isKurtiBanglePair: false,
    showroomChamber: null,
  }),
];

export const SEED_REVIEWS: SeedReview[] = [
  {
    productSlug: 'gulab-chanderi-kurti-chandbali-set',
    authorName: 'Ananya Deshmukh',
    rating: 5,
    title: 'Exact gold undertone match with the chandbalis',
    comment:
      'Usually I spend two weekends hunting for earrings that match antique zari. Here the pearl chandbalis match the Chanderi embroidery down to the exact muted gold shade. Featherlight even after 6 hours at a family puja.',
    verifiedPurchase: true,
  },
  {
    productSlug: 'gulab-chanderi-kurti-chandbali-set',
    authorName: 'Roshni Menon',
    rating: 5,
    title: 'Breathable mulmul lining and crisp tailoring',
    comment:
      'The blush shade is soft and dignified in sunlight, not loud pink. Arrived in a lovely keepsake box with the earrings cushioned in velvet.',
    verifiedPurchase: true,
  },
  {
    productSlug: 'noor-ivory-zari-three-piece-ensemble',
    authorName: 'Kavita Subramanian',
    rating: 5,
    title: 'Wore this to my sister’s engagement luncheon',
    comment:
      'The tissue silk has a luminous warm ivory glow and the organza dupatta drapes effortlessly without slipping. Received endless compliments.',
    verifiedPurchase: true,
  },
  {
    productSlug: 'aaradhya-mauve-silk-kurti-kundan-bangles',
    authorName: 'Nandini Rao',
    rating: 5,
    title: 'The Kurti + Bangles bundle saves so much effort',
    comment:
      'Ordered Kurti size M and bangle size 2-6 — both fit like custom tailoring. The seed-pearl kadas catch warm evening light beautifully alongside the mauve silk neckline.',
    verifiedPurchase: true,
  },
  {
    productSlug: 'meher-champagne-workwear-top-pearl-drops',
    authorName: 'Shruti Kulkarni',
    rating: 5,
    title: 'Quiet luxury for client presentations',
    comment:
      'Zero creasing after a full day at the office, and the baroque pearl drops weigh practically nothing. Bought a second workwear pairing immediately.',
    verifiedPurchase: true,
  },
  {
    productSlug: 'zoya-dusty-rose-kundan-jhumka-bangle-set',
    authorName: 'Meenakshi Iyer',
    rating: 4,
    title: 'Heirloom patina without heavy weight',
    comment:
      'The matte antique gold finish looks genuinely artisanal. Works seamlessly with both ivory and dusty-rose silk kurtis.',
    verifiedPurchase: true,
  },
];
