import test from 'node:test';
import assert from 'node:assert/strict';
import { productPath, productReference, storePath, storeReference, validReference } from './publicLinks.js';
import { sellerContact } from './storeContact.js';

test('resolve hyphenated product slugs, older names and saved numeric links', () => {
    const key = '312849ae-8b32-45c3-91d0-82fb87542bba';
    const product = { id: 76, public_id: key, slug: 'chapuu-tea-2' };
    assert.equal(productPath(product), '/products/chapuu-tea-2-' + key);
    assert.equal(productReference('old-name-' + key), key);
    assert.equal(productReference(key), key);
    assert.equal(productReference('76'), 76);
    const message = sellerContact({contact_phone:'0712345678'}, product);
    assert.ok(decodeURIComponent(message.whatsapp).endsWith('https://chapuu.com' + productPath(product)));
    for (const segment of ['0', '76abc', '12e4', '-1', 'tea-' + key + 'z', '../tea-' + key]) {
        assert.equal(productReference(segment), null);
    }
});

test('store and table references keep QR compatibility and reject other routes', () => {
    const key = '312849ae-8b32-45c3-91d0-82fb87542bba';
    assert.equal(storePath({ handle: 'tea_ubungo', id: 2 }), '/@tea_ubungo');
    assert.equal(storeReference('@Tea-Ubungo'), '@tea-ubungo');
    assert.equal(storeReference('2'), '2');
    assert.ok(validReference(key));
    for (const invalid of ['@@market', '@', '@../stores', '/orders', '0', 'login', 'a-b']) {
        assert.equal(storeReference(invalid), null);
    }
});
