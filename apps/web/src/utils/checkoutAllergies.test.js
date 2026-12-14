import test from 'node:test';
import assert from 'node:assert/strict';
import { allergyPreview, allergyFields } from './checkoutAllergies.js';

const preferences = { configured: true, allergies: ['tree_nuts', 'milk'], other_allergy: 'Kiwi' };

test('checkout shares exactly the preview with explicit consent for the current order', () => {
    const note = allergyPreview(preferences);
    assert.equal(note, 'Allergic to: Tree nuts, Milk, Kiwi');
    const scope = 'customer/store/reservation';
    const selection = { scope, note };
    assert.deepEqual(allergyFields(selection, scope), {});
    assert.deepEqual(allergyFields({ ...selection, checked: false }, scope), {});
    const checked = { ...selection, checked: true };
    assert.deepEqual(allergyFields(checked, scope), { allergy_note: note });
    assert.deepEqual(allergyFields(checked, 'other/store/reservation'), {});
    assert.deepEqual(allergyFields(checked, 'customer/other/reservation'), {});
    assert.deepEqual(allergyFields(checked, null), {});
    assert.deepEqual(allergyFields(null, scope), {});
});

test('missing or empty preferences produce no note, free text alone is supported', () => {
    assert.equal(allergyPreview({ configured: false }), '');
    assert.equal(allergyPreview({ ...preferences, allergies: [], other_allergy: '' }), '');
    assert.equal(allergyPreview({ ...preferences, allergies: [] }), 'Allergic to: Kiwi');
});

test('all nine categories fit with 60 more characters and invalid responses never become partial notes', () => {
    const allergies = ['peanuts', 'tree_nuts', 'milk', 'eggs', 'fish', 'shellfish', 'wheat', 'soy', 'sesame'];
    const other_allergy = 'x'.repeat(60);
    assert.equal(allergyPreview({ configured: true, allergies, other_allergy }),
        'Allergic to: Peanuts, Tree nuts, Milk, Eggs, Fish, Shellfish, Wheat, Soy, Sesame, ' + other_allergy);
    assert.equal(allergyPreview({ ...preferences, allergies: ['milk', 'unknown'] }), null);
    assert.equal(allergyPreview({ ...preferences, other_allergy: 'x'.repeat(200) }), null);
    assert.equal(allergyPreview(null), null);
});
