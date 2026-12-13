// An effect can be disposed during initial render or a rapid workspace switch.
// Detach its listeners immediately and let a pending handshake complete before closing.
export function disposeSocket(socket) {
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    if (socket.readyState === 0) {
        socket.onopen = () => socket.close();
    } else if (socket.readyState === 1) {
        socket.close();
    }
}
