export const CATEGORIES = [
  {
    id: 1,
    name: 'Electronics',
    slug: 'electronics',
    image:
      'https://images.unsplash.com/photo-1541625602330-2277a4c46182?w=800&q=80',
  },
  {
    id: 2,
    name: 'Fashion',
    slug: 'fashion',
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  },
  {
    id: 3,
    name: 'Beauty',
    slug: 'beauty',
    image:
      'https://images.unsplash.com/photo-1469504512102-900f29606341?w=800&q=80',
  },
] as const;


export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export interface Product {
  id: number;
  name: string;
  brand: string;
  image: string;
  category: CategorySlug;
  featured: boolean;
  price: number;
  description: string;
  specs: string[];
  images: string[];
  rating?: number;
  reviews?: number;
}


type ProductRecord = Omit<Product, "image">;

const records: ProductRecord[] = [
  {
    "id": 1,
    "name": "Premium Wireless Headphones",
    "price": 299.99,
    "description": "Experience crystal-clear sound with our premium wireless headphones. Featuring active noise cancellation, 30-hour battery life, and premium materials for ultimate comfort.",
    "specs": [
      "Active Noise Cancellation",
      "30-hour battery life",
      "Bluetooth 5.0",
      "Touch controls",
      "Voice assistant support"
    ],
    "images": [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
      "https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&q=80",
      "https://images.unsplash.com/photo-1524678606370-a47ad25cb82a?w=800&q=80"
    ],
    "rating": 4.8,
    "reviews": 128,
    "brand": "SoundTech",
    "category": "electronics",
    "featured": true
  },
  {
    "id": 2,
    "name": "Modern Minimalist Watch",
    "price": 199.99,
    "description": "A timepiece that combines elegance with functionality. This minimalist watch features a scratch-resistant sapphire crystal, premium leather strap, and water resistance up to 50m.",
    "specs": [
      "Sapphire crystal glass",
      "Genuine leather strap",
      "Water resistant 50m",
      "Japanese quartz movement",
      "Stainless steel case"
    ],
    "images": [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
      "https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?w=800&q=80",
      "https://images.unsplash.com/photo-1434056886845-dac89ffe9b56?w=800&q=80"
    ],
    "rating": 4.6,
    "reviews": 89,
    "brand": "TimeStyle",
    "category": "fashion",
    "featured": true
  },
  {
    "id": 3,
    "name": "Designer Sunglasses",
    "price": 159.99,
    "description": "Protect your eyes in style with these designer sunglasses. Featuring UV400 protection, polarized lenses, and a lightweight yet durable frame.",
    "specs": [
      "UV400 protection",
      "Polarized lenses",
      "Lightweight frame",
      "Anti-reflective coating",
      "Premium case included"
    ],
    "images": [
      "https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80",
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80",
      "https://images.unsplash.com/photo-1473496169904-658ba7c44d8a?w=800&q=80"
    ],
    "rating": 4.7,
    "reviews": 156,
    "brand": "VisionStyle",
    "category": "beauty",
    "featured": true
  },
  {
    "id": 4,
    "name": "Smart Watch Pro",
    "price": 249.99,
    "description": "Stay connected and track your fitness goals with this smart watch. Featuring a 1.69-inch AMOLED display, GPS tracking, and a heart rate monitor.",
    "specs": [
      "1.69-inch AMOLED display",
      "GPS tracking",
      "Heart rate monitor",
      "Water resistant 50m",
      "Bluetooth 5.0"
    ],
    "images": [
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=80",
      "https://images.unsplash.com/photo-1544117519-31a4b719223d?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NHx8c21hcnQlMjB3YXRjaHxlbnwwfHwwfHx8MA%3D%3D",
      "https://images.unsplash.com/photo-1617043786394-f977fa12eddf?q=80&w=1470&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
    ],
    "brand": "TechWear",
    "category": "electronics",
    "featured": false
  },
  {
    "id": 5,
    "name": "Wireless Bluetooth Speaker",
    "price": 99.99,
    "description": "Experience high-quality sound with this wireless Bluetooth speaker. Featuring a built-in microphone, voice assistant support, and a rechargeable battery.",
    "specs": [
      "Built-in microphone",
      "Voice assistant support",
      "Rechargeable battery",
      "Bluetooth 5.0",
      "Water resistant IPX7"
    ],
    "images": [
      "https://images.unsplash.com/photo-1507878566509-a0dbe19677a5?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      "https://images.unsplash.com/photo-1589001181560-a8df1800e501?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      "https://images.unsplash.com/photo-1632073383420-01461da1e082?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTl8fGJsdWV0b290aCUyMHNwZWFrZXJ8ZW58MHx8MHx8fDA%3D"
    ],
    "brand": "",
    "category": "electronics",
    "featured": false
  },
  {
    "id": 6,
    "name": "Wireless Earbuds",
    "price": 79.99,
    "description": "Enjoy your music without wires with these wireless earbuds. Featuring noise-canceling technology, touch controls, and a rechargeable battery.",
    "specs": [
      "Noise-canceling technology",
      "Touch controls",
      "Rechargeable battery",
      "Bluetooth 5.0",
      "Water resistant IPX7"
    ],
    "images": [
      "https://images.unsplash.com/photo-1564632516501-16af063d382f?q=80&w=1524&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      "https://images.unsplash.com/photo-1606763106198-4ffc663c2419?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      "https://images.unsplash.com/photo-1604214684476-2ecbacbb477e?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
    ],
    "brand": "",
    "category": "electronics",
    "featured": false
  },
  {
    "id": 7,
    "name": "Leather Wallet",
    "price": 79.99,
    "description": "A LuxLeather wallet for carrying cards and cash.",
    "specs": [],
    "images": [
      "https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=80"
    ],
    "brand": "LuxLeather",
    "category": "fashion",
    "featured": false
  },
  {
    "id": 11,
    "name": "Luxury Perfume",
    "price": 189.99,
    "description": "A fragrance from Essence.",
    "specs": [],
    "images": [
      "https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&q=80"
    ],
    "brand": "Essence",
    "category": "beauty",
    "featured": false
  }
];

export const PRODUCTS: Product[] = records.map((product) => ({
  ...product,
  image: product.images[0],
}));

export const FEATURED_PRODUCTS = PRODUCTS.filter((product) => product.featured);

export function getProductById(id: string | undefined): Product | undefined {
  return PRODUCTS.find((product) => product.id === Number(id));
}

export function getProductsByCategory(category: string | undefined): Product[] {
  return PRODUCTS.filter((product) => product.category === category);
}
