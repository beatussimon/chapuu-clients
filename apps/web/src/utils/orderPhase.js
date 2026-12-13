const labels = {
    CREATED: ['sent', 'Order placed'],
    PENDING: ['sent', 'Order placed'],
    AWAITING_PAYMENT: ['proof', 'Checking your payment'],
    PAID: ['paid', 'Payment confirmed'],
    CONFIRMED: ['queue', 'Order confirmed'],
    QUEUED: ['queue', 'In queue'],
    PREPARING: ['cook', 'Preparing your order'],
    READY: ['bag', 'Ready for pickup'],
    OUT_FOR_DELIVERY: ['ride', 'Out for delivery'],
    IN_DELIVERY: ['ride', 'Out for delivery'],
    DELIVERED: ['done', 'Delivered'],
    COMPLETED: ['done', 'Order complete'],
};

export function phase(order) {
    const { state, fulfillment_mode: mode, scheduled_time: scheduled } = order;
    if (state === 'READY') {
        if (mode === 'DELIVERY') return ['bag', 'Ready for dispatch'];
        if (mode === 'DINE_IN') return ['serve', 'Ready to serve'];
        if (mode === 'RESERVATION') return ['serve', 'Table and meal ready'];
    }
    if (state === 'PREPARING' && (mode === 'PICKUP' || order.store_type === 'SHOP')) {
        return ['pack', 'Packing your order'];
    }
    if (['PAID', 'QUEUED', 'CONFIRMED'].includes(state)) {
        if (mode === 'RESERVATION') return ['queue', 'Reservation booked'];
        if (scheduled) return ['queue', 'Preorder confirmed'];
    }
    return labels[state] || ['queue', 'Checking order status'];
}

export function featuredOrder(orders) {
    return orders.find(o => o.state === 'READY') ||
        orders.find(o => ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(o.state)) || orders[0];
}
