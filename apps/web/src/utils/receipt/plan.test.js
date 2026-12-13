import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, fitReceipt, RETAKE } from './plan.js';

test('preserves aspect, orientation and text width without enlarging', () => {
    for (const [w, h] of [[720, 960], [3264, 2448], [1080, 4800], [240, 360]]) {
        for (const { width, height } of dimensions(w, h)) {
            assert.ok(width <= w && height <= h);
            assert.ok(Math.abs(width * h - height * w) <= Math.max(w, h));
            assert.ok(Math.min(width, height) >= Math.min(640, w, h));
        }
    }
    assert.throws(() => dimensions(200, 250));
    assert.throws(() => dimensions(240, 5000));
    assert.throws(() => dimensions(6000, 5000));
    assert.throws(() => dimensions(0, 360));
});

test('small lossless screenshots stay small', async () => {
    const kept = await fitReceipt(480, 640, async (_, quality) => {
        assert.equal(quality, 1);
        return { size: 45000 };
    }, undefined, true);
    assert.equal(kept.size, 45000);
});

test('tries less compression first, releases rejected files and prefers 200 KB', async () => {
    const sizes = [380000, 266000, 247000, 200000];
    const removed = [];
    const kept = await fitReceipt(2400, 3200, async ({ height }, quality) =>
        ({ height, size: sizes.shift(), quality }), file => removed.push(file.size));
    assert.deepEqual(kept, { size: 200000, quality: 0.92, height: 1408 });
    assert.deepEqual(removed.sort(), [247000, 266000, 380000]);
});

test('keeps a readable fallback at exactly 300 KB and rejects 300001', async () => {
    const kept = await fitReceipt(900, 1200,
        async (_, quality) => ({ size: quality === 0.92 ? 300000 : 270000, quality }));
    assert.equal(kept.size, 300000);
    await assert.rejects(fitReceipt(900, 1200, async () => ({ size: 300001 })), { message: RETAKE });
});

test('a failed encoder disposes of generated files and never returns the original', async () => {
    const removed = [];
    await assert.rejects(fitReceipt(720, 960, async (_, q) => ({ size: q === 0.92 ? 225000 : 0 }),
        f => removed.push(f.size)));
    assert.deepEqual(removed, [0, 225000]);
});
