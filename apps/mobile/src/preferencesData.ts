export type Choice = { id: string; name: string };
export type Choices = { foods: Choice[]; drinks: Choice[] };
export const diets = ['any', 'vegetarian', 'vegan'] as const;
export const radii = [2, 5, 10, 15] as const;
export const allergens = [
  'peanuts',
  'tree_nuts',
  'milk',
  'eggs',
  'fish',
  'shellfish',
  'wheat',
  'soy',
  'sesame',
] as const;
export type Diet = (typeof diets)[number];
export type Allergen = (typeof allergens)[number];
export type Preferences = {
  foods: string[];
  drinks: string[];
  radius_km: (typeof radii)[number];
  diet: Diet;
  allergies: Allergen[];
  other_allergy: string;
};
export const defaults: Preferences = {
  foods: [],
  drinks: [],
  radius_km: 5,
  diet: 'any',
  allergies: [],
  other_allergy: '',
};
export function validPreferences(p: any): p is Preferences {
  const list = (items: unknown, options: readonly string[]) =>
    Array.isArray(items) && items.every((v) => options.includes(v));
  const ids = (v: unknown) =>
    Array.isArray(v) &&
    v.length <= 24 &&
    v.every(
      (k) =>
        typeof k === 'string' &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
          k,
        ),
    );
  return (
    !!p &&
    ids(p.foods) &&
    ids(p.drinks) &&
    list(p.allergies, allergens) &&
    diets.includes(p.diet) &&
    radii.includes(p.radius_km) &&
    typeof p.other_allergy === 'string' &&
    p.other_allergy.length <= 60
  );
}
export function fieldsOnly(p: Preferences): Preferences {
  const { foods, drinks, diet, radius_km, allergies, other_allergy } = p;
  return {
    foods,
    drinks,
    diet,
    radius_km,
    allergies,
    other_allergy: other_allergy.trim(),
  };
}
// Only reorder existing recommendations. Never infer dietary or allergy safety from text.
export function rank<
  T extends {
    name: string;
    public_id?: string;
    category_public_id?: string;
    is_vegan?: boolean;
    is_vegetarian?: boolean;
  },
>(items: T[] | undefined, p: Preferences) {
  if (!items) return [];
  const categories = new Set(p.foods),
    products = new Set(p.drinks);
  const score = (item: T) => {
    const match =
      categories.has(item.category_public_id || '') ||
      products.has(item.public_id || '');
    const diet =
      p.diet === 'vegan'
        ? item.is_vegan
        : p.diet === 'vegetarian' && (item.is_vegetarian || item.is_vegan);
    return (diet ? 2 : 0) + (match ? 1 : 0);
  };
  return items
    .map((item) => ({ item, points: score(item) }))
    .sort((a, b) => b.points - a.points)
    .map((x) => x.item);
}
const labels: Record<Allergen, string> = {
  peanuts: 'Peanuts',
  tree_nuts: 'Tree nuts',
  milk: 'Milk',
  eggs: 'Eggs',
  fish: 'Fish',
  shellfish: 'Shellfish',
  wheat: 'Wheat',
  soy: 'Soy',
  sesame: 'Sesame',
};
export function allergyText(p: Preferences) {
  return [...p.allergies.map((k) => labels[k]), p.other_allergy.trim()]
    .filter(Boolean)
    .join(', ');
}
export function orderAllergy(p: Preferences, consent: boolean) {
  const value = allergyText(p);
  return consent && value ? { allergy_note: 'Allergic to: ' + value } : {};
}
