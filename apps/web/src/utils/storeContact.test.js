import test from 'node:test';
import assert from 'node:assert/strict';
import { sellerContact, storeDirections, storePoint } from './storeContact.js';

test('store pins support decimal strings and zero without turning missing coordinates into a pin', () => {
    const store = { latitude: '-6.8', longitude: '0', name: 'Tea & Co', location: 'Market' };
    assert.deepEqual(storePoint(store), { lat: -6.8, lng: 0 });
    assert.match(storeDirections(store), /destination=-6.8,0$/);
    for (const latitude of [null, undefined, ' ', 'invalid', 91]) {
        assert.equal(storePoint({ ...store, latitude }), null);
        assert.match(storeDirections({ ...store, latitude }), /Tea%20%26%20Co%20Market$/);
    }
    assert.equal(storeDirections({ longitude: 181, latitude: 0 }), null);
});

test('both drafts target the published store number and include only the public product link', () => {
    const text = encodeURIComponent('I want this!\nhttps://chapuu.com/products/42');
    for (const contact_phone of ['0712 345 678', '712345678', '+255 (712) 345-678', '255712345678', '00255712345678']) {
        assert.deepEqual(sellerContact({ contact_phone }, 42), {
            sms: 'sms:+255712345678?body=' + text,
            whatsapp: 'https://wa.me/255712345678?text=' + text,
        });
    }
});

test('international numbers retain the country code and iOS SMS uses the body separator', () => {
    const contact = sellerContact({ contact_phone: '+1 (202) 555-0123' }, 84, true);
    assert.ok(contact.sms.startsWith('sms:+12025550123&body='));
    assert.equal(decodeURIComponent(contact.whatsapp), 'https://wa.me/12025550123?text=I want this!\nhttps://chapuu.com/products/84');
});

test('do not open a composer with no recipient or an invalid product', () => {
    for (const contact_phone of [null, '', 'bad', '123', '255700000', '0712345678;0712345679']) {
        assert.equal(sellerContact({ contact_phone, contact_email: 'shop@example.org' }, 42), null);
    }
    assert.equal(sellerContact({ contact_phone: '0712345678' }, undefined), null);
});
