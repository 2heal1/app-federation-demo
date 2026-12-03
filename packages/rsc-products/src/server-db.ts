export type ProductItem = {
  id: string;
  name: string;
  section: 'clothing' | 'electronics' | 'sports';
  category: string;
  price: number;
  rating: number;
  badge?: string;
  accent: string;
  icon:
    | 'top'
    | 'shorts'
    | 'shoes'
    | 'phone'
    | 'laptop'
    | 'tablet'
    | 'ball'
    | 'weights'
    | 'pack';
};

export const SERVER_ONLY_RSC_SECRET =
  'RSC_SERVER_ONLY_DB_SECRET_NEVER_SHIP_TO_BROWSER_9310';

export const PRODUCTS: ProductItem[] = [
  {
    id: '1',
    name: 'Aero Knit Top',
    section: 'clothing',
    category: 'Tops',
    price: 29.99,
    rating: 4.8,
    badge: 'Popular',
    accent: '#60a5fa',
    icon: 'top',
  },
  {
    id: '2',
    name: 'Flex Tech Shorts',
    section: 'clothing',
    category: 'Shorts',
    price: 39.99,
    rating: 4.6,
    accent: '#818cf8',
    icon: 'shorts',
  },
  {
    id: '3',
    name: 'CloudRunner Shoes',
    section: 'clothing',
    category: 'Shoes',
    price: 89.99,
    rating: 4.9,
    badge: 'New',
    accent: '#34d399',
    icon: 'shoes',
  },
  {
    id: '4',
    name: 'Edge Phone Pro',
    section: 'electronics',
    category: 'Phones',
    price: 699.99,
    rating: 4.9,
    badge: 'Top Rated',
    accent: '#38bdf8',
    icon: 'phone',
  },
  {
    id: '5',
    name: 'StudioBook 14"',
    section: 'electronics',
    category: 'Laptops',
    price: 1299.99,
    rating: 4.9,
    badge: 'Best Seller',
    accent: '#a78bfa',
    icon: 'laptop',
  },
  {
    id: '6',
    name: 'Slate Tablet Air',
    section: 'electronics',
    category: 'Tablets',
    price: 499.99,
    rating: 4.7,
    accent: '#f472b6',
    icon: 'tablet',
  },
  {
    id: '7',
    name: 'Pro Court Ball',
    section: 'sports',
    category: 'Balls',
    price: 24.99,
    rating: 4.7,
    accent: '#fb923c',
    icon: 'ball',
  },
  {
    id: '8',
    name: 'Carbon Dumbbells',
    section: 'sports',
    category: 'Equipment',
    price: 74.99,
    rating: 4.8,
    accent: '#2dd4bf',
    icon: 'weights',
  },
  {
    id: '9',
    name: 'Trail Pack 24L',
    section: 'sports',
    category: 'Accessories',
    price: 64.99,
    rating: 4.8,
    badge: 'Edge Pick',
    accent: '#facc15',
    icon: 'pack',
  },
];

export async function queryProductsServer(options: {
  category?: string;
  delayMs?: number;
}): Promise<{
  items: ProductItem[];
  serverQueryMs: number;
  serverSecretDigestLen: number;
  renderedAtIso: string;
}> {
  const start = performance.now();
  const delayMs = Math.min(Math.max(Number(options.delayMs) || 0, 0), 2500);
  if (delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  const normalized = (options.category || 'all').toLowerCase();
  const items =
    normalized === 'all' || !normalized
      ? PRODUCTS
      : PRODUCTS.filter(
          item =>
            item.section === normalized ||
            item.category.toLowerCase() === normalized,
        );
  return {
    items,
    serverQueryMs: Math.round((performance.now() - start) * 10) / 10,
    serverSecretDigestLen: SERVER_ONLY_RSC_SECRET.length,
    renderedAtIso: new Date().toISOString(),
  };
}
