import type { Product } from './cart';
export type Kind = 'restaurants' | 'stores';
export type Collection = 'quick' | 'popular' | 'rated';
export type Shop = {
  diet?: 'vegetarian' | 'vegan';
  id: number;
  public_id?: string;
  is_business?: boolean;
  name: string;
  image_url?: string;
  distance_km?: number | null;
  is_open?: boolean;
};
export type Dish = Product & {
  times_ordered?: number;
  has_options?: boolean;
  is_active?: boolean;
  store_is_business?: boolean;
  review_count?: number;
  discount_percent?: number;
  discount_starts_at?: string;
  discount_ends_at?: string;
  rating?: number | null;
  avg_rating?: number | null;
  estimated_prep_time_minutes?: number;
  distance_km?: number | null;
};
export type Feed = {
  quick_bites?: Dish[];
  popular_dishes?: Dish[];
  trending_items?: Dish[];
  highly_rated?: Dish[];
  top_stores?: Shop[];
};
export type Category = {
  id: number;
  name: string;
  parent?: number | null;
  image_url?: string;
};
export type Results = { products?: Dish[]; stores?: Shop[] };
export type Page = { results: Results | Dish[]; next?: string | null };
export type Filters = {
  scope?: 'products' | 'stores';
  sort?: 'distance' | 'name' | 'rating' | 'popular';
  budget?: string;
  minutes?: string;
  radius?: string;
  diet?: 'vegetarian' | 'vegan';
  kind?: Kind;
  category?: string;
  open?: boolean;
  rating?: boolean;
};
export const pageSize = 16;
export function discoveryPath(
  geo: string,
  filters: Filters,
  query: string,
  collection?: Collection,
) {
  let params = filters.radius
    ? geo.replace(/radius=\d+/, 'radius=' + filters.radius)
    : geo;
  if (filters.budget) params += '&max_price=' + filters.budget;
  if (filters.minutes) params += '&max_prep=' + filters.minutes;
  if (collection && filters.sort) params += '&sort=' + filters.sort;
  if (filters.diet) params += '&diet=' + filters.diet;
  if (filters.kind)
    params +=
      '&store_type=' + (filters.kind === 'restaurants' ? 'RESTAURANT' : 'SHOP');
  if (filters.category)
    params += '&category_name=' + encodeURIComponent(filters.category);
  if (filters.open) params += '&is_open=true';
  if (filters.rating) params += '&min_rating=4.5';
  if (collection)
    return (
      'stats/billboard/?collection=' +
      collection +
      '&page_size=' +
      pageSize +
      '&' +
      params
    );
  if (query.trim()) params += '&q=' + encodeURIComponent(query.trim());
  return (
    'search/?type=' +
    (filters.scope || 'all') +
    '&limit=' +
    pageSize +
    '&sort=' +
    (filters.sort || 'relevance') +
    '&' +
    params
  );
}
export function mergePage(previous: Results, page: Page): Results {
  const next = Array.isArray(page.results)
    ? { products: page.results }
    : page.results;
  function merge<T extends { id: number }>(a: T[] = [], b: T[] = []) {
    const entries = new Map(a.map((item) => [item.id, item]));
    for (const item of b) entries.set(item.id, item);
    return [...entries.values()];
  }
  return {
    products: merge(previous.products, next.products),
    stores: merge(previous.stores, next.stores),
  };
}
export function topCategories(categories: Category[]) {
  const groups = categories.filter((c) => !c.parent);
  return groups.length ? groups : categories;
}
