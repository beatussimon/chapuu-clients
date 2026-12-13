export type Quote<T> = {
    subtotal: number;
    volumeSaving: number;
    itemSaving: number;
    percent: number;
    minimum: number;
    discount: number;
    total: number;
    unitPrice(item: T): number;
};
type Product = {
    price: number | string;
    volume_prices?: { min_quantity: number; unit_price: number | string }[];
};
export function activePercent(offer: unknown, now?: number): number;
export function salePrice(product: Product, quantity?: number, percent?: number): number;
export function tierPrice(product: Product, quantity: number): number;
export function unitPrice(item: unknown, quantity?: number): number;
export function selectedGroups(item: unknown): { title: string; choices: { name: string }[] }[];
export function quoteCart<T>(items: T[], store?: unknown, now?: number, overrides?: Map<T, number>): Quote<T>;
export function quoteStores<T>(items: T[]): {
    groups: { id: string; store: unknown; items: T[]; quote: Quote<T> }[];
    total: number;
    unitPrice(item: T): number;
};
export function itemStoreId(item: unknown): string;
export function remainingCart<T>(items: T[], storeId: string | number): T[];
export function productIds(items: unknown[]): string;
export function currentCart<T>(items: T[], store: unknown): T[] | null;
