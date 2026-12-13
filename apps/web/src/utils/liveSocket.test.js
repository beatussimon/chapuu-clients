import test from 'node:test';
import assert from 'node:assert/strict';
import { disposeSocket } from './liveSocket.js';

test('cleanup before connection does not abort an in-flight handshake or schedule a reconnect', () => {
    let closes = 0;
    const socket = { readyState: 0, close() { closes++; }, onclose() { assert.fail(); } };
    disposeSocket(undefined);
    disposeSocket(socket);
    assert.equal(socket.onclose, null);
    assert.equal(socket.onmessage, null);
    assert.equal(closes, 0);
    socket.onopen();
    assert.equal(closes, 1);
});

test('a connected socket closes immediately and a closed socket stays closed', () => {
    let closes = 0;
    for (const readyState of [1, 2, 3]) disposeSocket({ readyState, close() { closes++; } });
    assert.equal(closes, 1);
});
