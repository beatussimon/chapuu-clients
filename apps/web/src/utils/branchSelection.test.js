import test from 'node:test';
import assert from 'node:assert/strict';
import { locationKey, withLocation } from './branchSelection.js';

const storage = { getItem: key => key === locationKey(3) ? '12' : null };
const user = { role: 'SELLER', is_business: true, id: 3 };
const request = { method: 'get', url: '/stores/my_store/', params: { detail: true } };

test('carries the active location across the seller tools in this tab', () => {
    assert.deepEqual(withLocation(request, user, storage).params, { detail: true, store: 12 });
    assert.equal(request.params.store, undefined);
});

test('keeps account switches, ordinary sellers, staff and public requests independent', () => {
    for (const other of [null, { ...user, id: 2 }, { ...user, is_business: false }, { ...user, role: 'CHEF' }]) {
        assert.equal(withLocation(request, other, storage), request);
    }
    for (const config of [{ ...request, method: 'post' }, { ...request, url: '/stores/' },
        { ...request, params: { store: 6 } }]) {
        assert.equal(withLocation(config, user, storage), config);
    }
});
