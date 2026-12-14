import SalePrice from '../../components/SalePrice';
import { MenuSkeleton } from '../../components/LoadingSkeleton';
import { useLocation } from 'react-router-dom';
import loadDashboardList from '../../api/loadDashboardList';
import '../SellerTools.css';
import './MenuBuilder.css';
import { useState, useEffect, useRef } from 'react';
import apiClient from '../../api/client';
import { ArrowLeft, Edit2, Package, Plus, Trash2 } from 'lucide-react';
import { useCurrency } from '../../utils/useCurrency';
import toast from 'react-hot-toast';
import OptimizedImage from '../../components/OptimizedImage';
import { StoreDiscount, VolumePrices, ProductDiscount, offerDraft, serializeOffer } from './SaleEditor';
import ProductModifierEditor from './ProductModifierEditor';
import ProductPhotoInput from './ProductPhotoInput';
import { createModifierDraft, prepareProductModifiers } from './productModifiers';

function loadCatalog(sid, signal) {
    return Promise.all([
        loadDashboardList('/categories/', { store: sid }, signal),
        loadDashboardList('/products/', { store: sid }, signal),
    ]);
}

export default function MenuBuilder({ activeStoreId }) {
    const initialStoreId = useRef(activeStoreId);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const { formatPrice, defaultCurrency } = useCurrency('base');

    // Form logic
    const [editingProduct, setEditingProduct] = useState(null);
    const [productImageFile, setProductImageFile] = useState(null);
    const [productImageFile2, setProductImageFile2] = useState(null);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [saving, setSaving] = useState(false);
    const [optionsEdited, setOptionsEdited] = useState(false);
    const [showModifierErrors, setShowModifierErrors] = useState(false);
    const [modifierSaveError, setModifierSaveError] = useState('');
    const modifierErrorRef = useRef(null);
    const productHeadingRef = useRef(null);
    const catalogRef = useRef(null);
    const modifierErrors = showModifierErrors ? prepareProductModifiers(editingProduct?.options || []).errors : [];

    const [offer, setOffer] = useState(null);
    const [storeId, setStoreId] = useState(null);
    const sharedProductId = useLocation().state?.sharedProductId;
    const sharedRow = useRef(null);

    useEffect(() => {
        if (!loading && sharedRow.current) {
            sharedRow.current.focus({ preventScroll: true });
            sharedRow.current.scrollIntoView({ block: 'center' });
        }
    }, [loading, sharedProductId]);

    const fetchData = (sid) => {
        loadCatalog(sid).then(([categories, products]) => {
            setCategories(categories);
            setProducts(products);
            setLoading(false);
        }).catch(() => {
            toast.error("Failed to load catalog data");
            setLoading(false);
        });
    };

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        async function openMenu() {
            // Fetch current discount settings alongside the catalog when navigating from the dashboard.
            const sid = initialStoreId.current;
            const [{ data: store }, catalog] = await Promise.all([
                apiClient.get('/stores/my_store/', { signal }),
                sid ? loadCatalog(sid, signal) : null,
            ]);
            if (signal.aborted || !store?.id) return;
            const [categories, products] = sid === store.id ? catalog : await loadCatalog(store.id, signal);
            if (signal.aborted) return;
            setStoreId(store.id);
            setOffer(store);
            setCategories(categories);
            setProducts(products);
        }
        openMenu().catch(error => {
            if (signal.aborted) return;
            toast.error("Failed to load store and catalog data");
            console.error("Failed to open menu:", error);
        }).finally(() => {
            if (!signal.aborted) setLoading(false);
        });
        return () => controller.abort();
    }, []);



    const openProductForm = (product = null) => {
        setEditingProduct(product ? {
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            ...offerDraft(product),
            volume_prices: product.volume_prices || [],
            category: product.category || '',
            requires_kitchen: product.requires_kitchen,
            is_vegetarian: Boolean(product.is_vegetarian || product.is_vegan),
            is_vegan: Boolean(product.is_vegan),
            is_active: product.is_active,
            image_url: product.image_url,
            image2_url: product.image2_url,
            initial_stock: product.stock_quantity ?? '',
            originalStock: product.stock_quantity ?? '',
            options: createModifierDraft(product.options),
        } : {
            ...offerDraft(), name: '', description: '', price: '', category: '', volume_prices: [],
            requires_kitchen: true, is_active: true, initial_stock: '', options: [],
            is_vegetarian: false, is_vegan: false,
        });
        setProductImageFile(null);
        setProductImageFile2(null);
        setNewCategoryName('');
        setOptionsEdited(false);
        setShowModifierErrors(false);
        setModifierSaveError('');
        requestAnimationFrame(() => productHeadingRef.current?.focus());
    };

    const closeProductForm = () => {
        setEditingProduct(null);
        const triggerId = editingProduct?.id ? `edit-menu-product-${editingProduct.id}` : 'add-menu-product';
        requestAnimationFrame(() => {
            const trigger = document.getElementById(triggerId);
            if (catalogRef.current?.contains(trigger)) trigger.focus();
        });
    };

    const changeOptions = (options) => {
        setEditingProduct(current => ({ ...current, options }));
        setOptionsEdited(true);
        setModifierSaveError('');
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        if (saving || !editingProduct) return;

        const sale = serializeOffer(editingProduct);
        if (!sale) return;
        const includeOptions = optionsEdited || !editingProduct.id;
        const { options, errors } = includeOptions
            ? prepareProductModifiers(editingProduct.options)
            : { options: null, errors: [] };

        setModifierSaveError('');
        if (errors.length > 0) {
            setShowModifierErrors(true);
            requestAnimationFrame(() => modifierErrorRef.current?.focus());
            return;
        }

        const toastId = toast.loading("Saving product...");
        setSaving(true);

        let categoryId = editingProduct.category;

        if (editingProduct.category === 'NEW_CATEGORY') {
            if (!newCategoryName.trim()) {
                setSaving(false);
                toast.error("Please enter a valid category name", { id: toastId });
                return;
            }
            try {
                const catRes = await apiClient.post('/categories/', { name: newCategoryName.trim() });
                categoryId = catRes.data.id;
            } catch {
                setSaving(false);
                toast.error("Failed to save category.", { id: toastId });
                return;
            }
        }

        const formData = new FormData();
        formData.append('store', storeId);
        formData.append('name', editingProduct.name);
        formData.append('description', editingProduct.description);
        formData.append('price', editingProduct.price);
        for (const [key, value] of Object.entries(sale)) formData.append(key, value ?? '');
        formData.append('volume_prices', JSON.stringify(editingProduct.volume_prices.map(tier => ({
            ...tier, min_quantity: Number(tier.min_quantity),
        }))));
        if (categoryId) {
            formData.append('category', categoryId);
        } else if (editingProduct.id) {
            formData.append('category', '');
        }
        formData.append('requires_kitchen', editingProduct.requires_kitchen);
        formData.append('is_vegetarian', editingProduct.is_vegetarian);
        formData.append('is_vegan', editingProduct.is_vegan);
        formData.append('is_active', editingProduct.is_active);
        if (includeOptions) formData.append('options', JSON.stringify(options));

        // A sale can change stock while the seller is editing names or modifiers.
        const stock = editingProduct.initial_stock;
        if (stock != null && stock !== '' && String(stock) !== String(editingProduct.originalStock)) {
            formData.append('initial_stock', editingProduct.initial_stock);
        }

        if (productImageFile) {
            formData.append('image', productImageFile);
        }
        if (productImageFile2) {
            formData.append('image2', productImageFile2);
        }

        const req = editingProduct.id
            ? apiClient.patch(`/products/${editingProduct.public_id ?? editingProduct.id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
            : apiClient.post(`/products/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });

        req.then(() => {
            toast.success("Product saved!", { id: toastId });
            closeProductForm();
            setProductImageFile(null);
            setProductImageFile2(null);
            setNewCategoryName('');
            if (storeId) fetchData(storeId);
        }).catch(error => {
            const offerError = error.response?.data?.discount_ends_at || error.response?.data?.discount_percent;
            if (offerError) {
                toast.error(Array.isArray(offerError) ? offerError[0] : 'Check your item discount.', { id: toastId });
                return;
            }
            const tierError = error.response?.data?.volume_prices;
            if (tierError) {
                toast.error(Array.isArray(tierError) ? tierError[0] : 'Check your quantity prices.', { id: toastId });
                return;
            }
            const optionError = error.response?.data?.options;
            if (optionError) {
                const details = Array.isArray(optionError) ? optionError.find(item => typeof item === 'string') : optionError;
                setModifierSaveError(typeof details === 'string' ? details : 'The product options could not be saved.');
                requestAnimationFrame(() => modifierErrorRef.current?.focus());
            }
            toast.error("Error saving product.", { id: toastId });
        }).finally(() => setSaving(false));
    };

    const handleDeleteProduct = (id) => {
        if (!window.confirm("Delete this product permanently?")) return;
        apiClient.delete(`/products/${id}/`).then(() => { if (storeId) fetchData(storeId); }).catch(() => toast.error("Failed to delete"));
    };

    if (loading) return <MenuSkeleton />;

    if (editingProduct) {
        return (
            <div className="seller-tool seller-tool-menu menu-builder menu-builder-edit">
                <button type="button" onClick={closeProductForm} disabled={saving} className="menu-builder-button menu-builder-back">
                    <ArrowLeft size={17} aria-hidden="true" /> Menu Builder
                </button>
                <h1 ref={productHeadingRef} tabIndex={-1}>{editingProduct.id ? 'Edit Product' : 'Add Product'}</h1>
                <form onSubmit={handleSaveProduct} aria-busy={saving} className="menu-builder-form">
                    <fieldset disabled={saving} className="min-w-0">
                        <div className="menu-builder-fields">
                            <div>
                                <label className="menu-builder-label" htmlFor="menu-product-name">Name</label>
                                <input id="menu-product-name" type="text" required value={editingProduct.name} onChange={e => setEditingProduct({ ...editingProduct, name: e.target.value })} className="menu-builder-input" />
                            </div>
                            <div>
                                <label className="menu-builder-label" htmlFor="menu-product-price">Price ({defaultCurrency?.symbol || 'TSh'})</label>
                                <input id="menu-product-price" type="number" min="0" step="0.01" required value={editingProduct.price} onChange={e => setEditingProduct({ ...editingProduct, price: e.target.value })} className="menu-builder-input" />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="menu-builder-label" htmlFor="menu-product-description">Description</label>
                                <textarea id="menu-product-description" value={editingProduct.description} onChange={e => setEditingProduct({ ...editingProduct, description: e.target.value })} className="menu-builder-input min-h-18" />
                            </div>
                            <div>
                                <label className="menu-builder-label" htmlFor="menu-product-category">Category</label>
                                <select id="menu-product-category" value={editingProduct.category || ''} onChange={e => setEditingProduct({ ...editingProduct, category: e.target.value })} className="menu-builder-input">
                                    <option value="">No Category</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    <option value="NEW_CATEGORY">+ Add New Category...</option>
                                </select>
                            </div>
                            <div>
                                <label className="menu-builder-label" htmlFor="menu-product-stock">Inventory Quantity</label>
                                <input id="menu-product-stock" type="number" step="0.01" min="0" value={editingProduct.initial_stock ?? ''} onChange={e => setEditingProduct({ ...editingProduct, initial_stock: e.target.value })} className="menu-builder-input" placeholder="Unlimited" />
                            </div>
                            {editingProduct.category === 'NEW_CATEGORY' && (
                                <div className="sm:col-span-2">
                                    <label className="menu-builder-label" htmlFor="menu-product-new-category">New Category Name</label>
                                    <input id="menu-product-new-category"
                                        type="text"
                                        placeholder="Custom category name (e.g. Desserts)"
                                        required
                                        value={newCategoryName}
                                        onChange={e => setNewCategoryName(e.target.value)}
                                        className="menu-builder-input transition-all"
                                    />
                                </div>
                            )}
                            <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
                                <ProductPhotoInput
                                    id="seller-product-image-1"
                                    label="Primary photo"
                                    existingSrc={editingProduct.image_url}
                                    value={productImageFile}
                                    onChange={setProductImageFile}
                                />
                                <ProductPhotoInput
                                    id="seller-product-image-2"
                                    label="Secondary photo (optional)"
                                    existingSrc={editingProduct.image2_url}
                                    value={productImageFile2}
                                    onChange={setProductImageFile2}
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="menu-builder-label" htmlFor="menu-product-diet">Dietary label</label>
                                <select
                                    id="menu-product-diet"
                                    aria-describedby="menu-product-diet-hint"
                                    className="menu-builder-input"
                                    value={editingProduct.is_vegan ? 'vegan' : editingProduct.is_vegetarian ? 'vegetarian' : ''}
                                    onChange={e => setEditingProduct({
                                        ...editingProduct,
                                        is_vegan: e.target.value === 'vegan',
                                        is_vegetarian: e.target.value !== '',
                                    })}
                                >
                                    <option value="">No dietary label</option>
                                    <option value="vegetarian">Vegetarian</option>
                                    <option value="vegan">Vegan</option>
                                </select>
                                <p id="menu-product-diet-hint" className="mt-2 text-sm text-ui-muted">
                                    Vegan items also appear in vegetarian results. Check ingredients and options before labeling. Check allergies separately.
                                </p>
                            </div>
                            <div className="sm:col-span-2 flex flex-wrap items-center gap-x-6 gap-y-3">
                                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                                    <input type="checkbox" checked={editingProduct.requires_kitchen} onChange={e => setEditingProduct({ ...editingProduct, requires_kitchen: e.target.checked })} className="accent-ui-primary w-4 h-4 rounded" />
                                    Send to Kitchen
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                                    <input type="checkbox" checked={editingProduct.is_active} onChange={e => setEditingProduct({ ...editingProduct, is_active: e.target.checked })} className="accent-ui-primary w-4 h-4 rounded" />
                                    Actively Available
                                </label>
                            </div>
                        </div>
                        <ProductDiscount draft={editingProduct} onChange={setEditingProduct} />
                        <VolumePrices tiers={editingProduct.volume_prices}
                            onChange={volume_prices => setEditingProduct({ ...editingProduct, volume_prices })} />
                        <ProductModifierEditor
                            groups={editingProduct.options}
                            currency={defaultCurrency?.symbol || 'TSh'}
                            errors={modifierErrors}
                            saveError={modifierSaveError}
                            onChange={changeOptions}
                            errorRef={modifierErrorRef}
                        />
                        <div className="menu-builder-footer">
                            <button type="button" onClick={closeProductForm} className="menu-builder-button menu-builder-secondary">Cancel</button>
                            <button type="submit" className="menu-builder-button seller-tool-primary">{saving ? "Saving…" : "Save Product"}</button>
                        </div>
                    </fieldset>
                </form>
            </div>
        );
    }

    return (
        <div ref={catalogRef} className="seller-tool seller-tool-menu menu-builder">
            <header className="menu-builder-header">
                <div>
                    <h1>Menu Builder</h1>
                    <p>{products.length} {products.length === 1 ? 'product' : 'products'}</p>
                </div>
                <button type="button" id="add-menu-product" onClick={() => openProductForm()} disabled={!storeId} className="menu-builder-button seller-tool-primary">
                    <Plus size={18} aria-hidden="true" /> Add Product
                </button>
            </header>

            {offer && <StoreDiscount store={offer} onSave={setOffer} />}
            {products.length ? (
                <ul className="menu-builder-products" aria-label="Products">
                    {products.map(product => {
                        const category = categories.find(item => String(item.id) === String(product.category));
                        const stock = product.stock_quantity;

                        return (
                            <li key={product.id} className="menu-builder-product focus:bg-ui-inset"
                                ref={(product.id === sharedProductId || (sharedProductId && product.public_id === sharedProductId)) ? sharedRow : null}
                                tabIndex={(product.id === sharedProductId || (sharedProductId && product.public_id === sharedProductId)) ? -1 : undefined}>
                                <div className="menu-builder-thumbnail">
                                    {product.image_url ? (
                                        <OptimizedImage src={product.image_url} alt="" className="w-full h-full object-cover" wrapperClassName="w-full h-full" />
                                    ) : <Package size={20} aria-hidden="true" />}
                                </div>
                                <div className="menu-builder-product-name">
                                    <h2>{product.name}</h2>
                                    {(category || product.description) && <p className="line-clamp-1">{category?.name || product.description}</p>}
                                </div>
                                <div className="menu-builder-product-meta">
                                    <span className="menu-builder-price"><SalePrice product={product} formatPrice={formatPrice} /></span>
                                    <span>{stock == null || stock === '' ? 'Unlimited stock' : `${Number(stock).toLocaleString(undefined, { maximumFractionDigits: 2 })} in stock`}</span>
                                </div>
                                <div className="menu-builder-product-status">
                                    <span className="menu-builder-status" data-active={Boolean(product.is_active)}>{product.is_active ? 'Active' : 'Hidden'}</span>
                                    {product.requires_kitchen && <span>Kitchen</span>}
                                    {product.is_vegan ? <span>Vegan</span> : product.is_vegetarian && <span>Vegetarian</span>}
                                </div>
                                <div className="menu-builder-actions">
                                    <button type="button" id={`edit-menu-product-${product.id}`} onClick={() => openProductForm(product)} aria-label={`Edit ${product.name}`} className="menu-builder-icon-button"><Edit2 size={16} /></button>
                                    <button type="button" onClick={() => handleDeleteProduct(product.id)} aria-label={`Delete ${product.name}`} className="menu-builder-icon-button menu-builder-delete"><Trash2 size={16} /></button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : <p className="menu-builder-empty">No products have been added.</p>}
        </div>
    );
}
