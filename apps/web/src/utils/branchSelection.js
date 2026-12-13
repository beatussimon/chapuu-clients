// Per-tab preference only. The API always scopes the requested store to its owner.
export function locationKey(accountId) {
    return 'chapuu:location:' + accountId;
}

export function withLocation(config, user, storage) {
    if (config.method !== 'get' || config.url !== '/stores/my_store/' ||
        !user?.id || user.role !== 'SELLER' || !user.is_business || config.params?.store != null) {
        return config;
    }
    const id = Number(storage.getItem(locationKey(user.id)));
    if (Number.isSafeInteger(id) && id > 0) {
        return { ...config, params: { ...config.params, store: id } };
    }
    return config;
}
