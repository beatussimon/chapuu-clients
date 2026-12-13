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

test('seller drafts use published contacts, with encoded text and platform SMS separators', () => {
    const store = { contact_phone: '+1 (202) 555-0123', contact_email: 'shop@example.org' };
    assert.deepEqual(sellerContact(store, 'A & B?'), {
        sms: 'sms:+12025550123?body=A%20%26%20B%3F', email: 'mailto:shop@example.org?body=A%20%26%20B%3F',
    });
    assert.equal(sellerContact(store, 'Hi', true).sms, 'sms:+12025550123&body=Hi');
    assert.deepEqual(sellerContact({}, 'Hi'), { sms: null, email: null });
});
