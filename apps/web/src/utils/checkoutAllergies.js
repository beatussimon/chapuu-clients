const labels = {
    peanuts: 'Peanuts', tree_nuts: 'Tree nuts', milk: 'Milk', eggs: 'Eggs',
    fish: 'Fish', shellfish: 'Shellfish', wheat: 'Wheat', soy: 'Soy', sesame: 'Sesame',
};

// The same string is previewed and sent. Never truncate an allergy or silently
// drop a category introduced by a newer app.
export function allergyPreview(preferences) {
    if (preferences?.configured === false) return '';
    const { configured, allergies, other_allergy: other } = preferences ?? {};
    if (configured !== true || !Array.isArray(allergies) || typeof other !== 'string'
        || allergies.some(key => !Object.hasOwn(labels, key))) return null;
    const parts = [...allergies.map(key => labels[key]), other.trim()].filter(Boolean);
    if (!parts.length) return '';
    const note = 'Allergic to: ' + parts.join(', ');
    return Array.from(note).length <= 200 ? note : null;
}

export function allergyFields(selection, scope) {
    if (!scope || selection?.scope !== scope || selection.checked !== true || !selection.note) return {};
    return { allergy_note: selection.note };
}
