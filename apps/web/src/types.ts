export interface Store {
    public_id?: string;
    handle?: string;
    discount_percent?: number;
    discount_starts_at?: string | null;
    discount_ends_at?: string | null;
    discount_minimum?: number;
    id: number;
    owner?: number;
    owner_username?: string;
    is_business?: boolean;
    name: string;
    store_type: string;
    accepts_reservations?: boolean;
    location?: string;
    latitude?: string | number | null;
    longitude?: string | number | null;
    directions?: string | null;
    requires_table_for_dine_in?: boolean;
    contact_phone?: string | null;
    contact_email?: string | null;
    image?: string | null;
    image_url?: string | null;
    is_active?: boolean;
    is_open?: boolean;
    working_hours?: string;
    base_delivery_fee?: string;
    distance_km?: number | null;
    review_count?: number;
    avg_rating?: number | string | null;
    gallery_images?: Array<{
        id: number;
        image?: string;
        image_url: string;
        caption?: string;
    }>;
}

export interface Subcategory {
    id: number | string;
    name: string;
    icon?: string;
    parent?: number | null;
    is_system?: boolean;
    product_count?: number;
    image_url?: string | null;
}

export interface Category {
    id: number | string;
    name: string;
    parent?: number | null;
    icon?: string;
    is_system?: boolean;
    product_count?: number;
    store?: number | null;
    slug?: string;
    image_url?: string | null;
    subcategories?: Subcategory[];
}

export interface Advertisement {
    id: number;
    title: string;
    media: string;
    is_active: boolean;
    created_at?: string;
    store?: number | null;
}

export interface TrendingItem {
    id: number;
    name: string;
    store_id: number;
    store_name?: string;
    store_is_business?: boolean;
    price: string | number;
    times_ordered: number;
    distance_km?: number | null;
    image_url?: string | null;
    thumbnail_url?: string | null;
}

export interface FoodItemStat {
    thumbnail_url?: string | null;
    id: number;
    name: string;
    store_id: number;
    store_name?: string;
    store_is_business?: boolean;
    price: string | number;
    times_ordered?: number;
    estimated_prep_time_minutes?: number;
    rating?: number;
    review_count?: number;
    distance_km?: number | null;
    image_url?: string | null;
}

export interface BillboardStats {
    metrics: {
        total_stores: number;
        total_meals_served: number;
    };
    top_stores: Array<{
        id: number;
        name: string;
        location?: string;
        completed_orders?: number;
        distance_km?: number | null;
        image_url?: string | null;
        avg_rating?: number | string;
    }>;
    trending_items: FoodItemStat[];
    popular_dishes?: FoodItemStat[];
    quick_bites?: FoodItemStat[];
    highly_rated?: FoodItemStat[];
}

export interface ProductOptionChoice {
    id: string;
    name: string;
    price_delta?: number;
    is_default?: boolean;
}

export interface ProductOptionGroup {
    id: string;
    title: string;
    kind?: 'variation' | 'preparation' | 'seasoning' | 'side' | 'extra';
    min_selection?: number;
    max_selection?: number;
    required?: boolean;
    type: 'single' | 'multiple';
    choices: ProductOptionChoice[];
}

export interface CartProduct {
    id: number;
    name: string;
    price: number | string;
    image_url?: string | null;
    requires_inventory?: boolean;
    stock_quantity?: number | null;
    options?: ProductOptionGroup[];
}

export interface CartItem {
    product: CartProduct;
    quantity: number;
    store?: Store | null;
    selected_options?: Record<string, string | string[]>;
    custom_price?: number;
}

export interface UserLocation {
    lat: number;
    lng: number;
    name: string;
    address?: string;
    street?: string;
    district?: string;
    region?: string;
    country?: string;
    subtitle?: string;
    accuracy?: number;
}

export interface Product {
    public_id?: string;
    slug?: string;
    discount_percent?: number;
    discount_starts_at?: string | null;
    discount_ends_at?: string | null;
    volume_prices?: { min_quantity: number; unit_price: string | number }[];
    has_options?: boolean;
    avg_rating?: number | null;
    review_count?: number;
    rating?: number | null;
    distance_km?: number | null;
    id: number;
    name: string;
    description?: string | null;
    price: number | string;
    image?: string | null;
    image_url?: string | null;
    thumbnail_url?: string | null;
    image2_url?: string | null;
    category?: number | null;
    category_name?: string | null;
    requires_inventory?: boolean;
    stock_quantity?: number | null;
    is_active?: boolean;
    computed_is_available?: boolean;
    store?: number;
    store_name?: string;
    store_is_business?: boolean;
    prep_time_minutes?: number;
    estimated_prep_time_minutes?: number;
    options?: ProductOptionGroup[];
}

export interface Review {
    id?: number;
    store?: number;
    customer?: number;
    customer_name?: string;
    customer_username?: string;
    customer_profile_picture?: string | null;
    product?: number;
    product_name?: string;
    rating: number;
    comment?: string;
    created_at: string;
    items_reviewed?: string[];
}

export interface OrderItem {
    id: number;
    product_name?: string;
    product_price?: string | number;
    quantity: number;
    product?: CartProduct;
    selected_options?: CartItem['selected_options'];
    option_summary?: { title: string; choices: { name: string; price_delta: number }[] }[];
    unit_price?: string | number;
}

export interface Order {
    public_id?: string;
    code?: string;
    store_handle?: string;
    state?: string;
    reviewed_products?: number[];
    has_review?: boolean;
    store?: number | Store;
    store_phone?: string | null;
    id: number;
    store_id?: number;
    store_name?: string;
    store_is_business?: boolean;
    store_image?: string | null;
    order_type?: string;
    status?: string;
    total_amount: number | string;
    created_at: string;
    items?: OrderItem[];
    estimated_delivery_time?: string | null;
    tracking_code?: string;
    delivery_address?: string;
    table_number?: string | number | null;
}

export interface Reservation {
    public_id?: string;
    store_public_id?: string;
    store_handle?: string;
    id: number;
    store_id?: number;
    store_name?: string;
    store_is_business?: boolean;
    status: string;
    reservation_time: string;
    guest_count: number;
    duration_minutes: number;
    table_number?: string | number | null;
    special_requests?: string | null;
}
