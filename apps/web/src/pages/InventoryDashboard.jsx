import { RowsSkeleton } from '../components/LoadingSkeleton';
import loadDashboardList from '../api/loadDashboardList';
import './SellerTools.css';
import './InventoryDashboard.css';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion as Motion } from 'framer-motion';
import { useCurrency } from '../utils/useCurrency';
import { Package, Plus, Minus, Power, AlertTriangle, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import OptimizedImage from '../components/OptimizedImage';

export default function InventoryDashboard({ activeStore }) {
    const [inventory, setInventory] = useState([]);
    const [products, setProducts] = useState([]);
    const [ingredients, setIngredients] = useState([]);
    const [recipes, setRecipes] = useState([]);
    const [activeTab, setActiveTab] = useState('stock'); // 'stock' or 'recipes'
    const [search, setSearch] = useState('');
    const [storeId, setStoreId] = useState(null);
    const [typedValues, setTypedValues] = useState({});
    const { formatPrice } = useCurrency('base');

    const [newIngredient, setNewIngredient] = useState({ name: '', unit_of_measure: '', image: null });
    const [newRecipe, setNewRecipe] = useState({ product: '', ingredient: '', quantity_required: '' });

    const request = useRef(null);
    const [failed, setFailed] = useState(false);
    const fetchData = useCallback(async () => {
        if (activeStore === undefined) return;
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        const { signal } = controller;
        try {
            const store = activeStore ?? (await apiClient.get('/stores/my_store/', { signal })).data;
            if (!store?.id) throw new Error('Store unavailable');
            const [stock, catalog, materials, formulas] = await Promise.all(
                ['/inventory/', '/products/', '/ingredients/', '/recipes/'].map(path =>
                    loadDashboardList(path, { store: store.id, page_size: 100 }, signal))
            );
            if (signal.aborted) return;
            setStoreId(store.id);
            setInventory(stock);
            setProducts(catalog);
            setIngredients(materials);
            setRecipes(formulas);
            setFailed(false);
        } catch {
            if (!signal.aborted) setFailed(true);
        }
    }, [activeStore]);

    useEffect(() => {
        const initial = setTimeout(fetchData, 0);
        const interval = setInterval(fetchData, 45000);
        window.addEventListener('chapuu:orders', fetchData);
        return () => {
            clearTimeout(initial);
            clearInterval(interval);
            request.current?.abort();
            window.removeEventListener('chapuu:orders', fetchData);
        };
    }, [fetchData]);

    const [saving, setSaving] = useState({});
    const handleAdjustStock = async (inv, step) => {
        const draft = typedValues[inv.id];
        if (saving[inv.id] || (draft === undefined && !step)) return;
        const quantity = Number(draft ?? inv.quantity) + step;
        if (draft === '' || !Number.isFinite(quantity) || quantity < 0 || quantity > 99999999.99 ||
            Math.abs(quantity * 100 - Math.round(quantity * 100)) > 0.00001) {
            toast.error('Use a non-negative quantity with up to two decimal places.');
            return;
        }
        const adjustment = Number((quantity - Number(inv.quantity)).toFixed(2));
        setSaving(prev => ({ ...prev, [inv.id]: true }));
        try {
            if (adjustment) {
                const { data } = await apiClient.post('/inventory/' + inv.id + '/adjust/', {
                    adjustment, expected_quantity: inv.quantity,
                });
                setInventory(prev => prev.map(row => row.id === inv.id ? { ...row, quantity: data.new_quantity } : row));
                toast.success('Stock updated to ' + data.new_quantity);
                fetchData();
            }
            setTypedValues(prev => {
                const copy = { ...prev };
                delete copy[inv.id];
                return copy;
            });
        } catch (err) {
            if (err.response?.status === 409) {
                setTypedValues(prev => ({ ...prev, [inv.id]: undefined }));
                fetchData();
            }
            toast.error(err.response?.data?.error || 'Failed to adjust stock');
        } finally {
            setSaving(prev => ({ ...prev, [inv.id]: false }));
        }
    };

    const handleToggleProduct = (productId) => {
        apiClient.post(`/products/${productId}/toggle_status/`)
            .then(res => {
                toast.success(res.data.is_active ? "Product is now Active" : "Product marked Out-of-Stock");
                fetchData();
            })
            .catch(() => toast.error("Failed to toggle product status"));
    };

    const handleCreateIngredient = (e) => {
        e.preventDefault();
        if (!storeId) {
            toast.error("No store active for this user.");
            return;
        }

        const formData = new FormData();
        formData.append('name', newIngredient.name);
        formData.append('unit_of_measure', newIngredient.unit_of_measure);
        formData.append('store', storeId);
        if (newIngredient.image) {
            formData.append('image', newIngredient.image);
        }

        apiClient.post('/ingredients/', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
            .then(() => {
                toast.success('Ingredient created!');
                setNewIngredient({ name: '', unit_of_measure: '', image: null });
                fetchData();
            })
            .catch(() => toast.error('Failed to create ingredient'));
    };

    const handleCreateRecipe = (e) => {
        e.preventDefault();
        apiClient.post('/recipes/', newRecipe)
            .then(() => {
                toast.success('Recipe linked!');
                setNewRecipe({ product: '', ingredient: '', quantity_required: '' });
                fetchData();
            })
            .catch(() => toast.error('Failed to link recipe'));
    };

    const handleDeleteRecipe = (id) => {
        apiClient.delete(`/recipes/${id}/`)
            .then(() => {
                toast.success('Recipe unlinked');
                fetchData();
            })
            .catch(() => toast.error('Failed to unlink recipe'));
    };

    const productsArray = Array.isArray(products) ? products : [];
    const inventoryArray = Array.isArray(inventory) ? inventory : [];
    const recipesArray = Array.isArray(recipes) ? recipes : [];

    const filteredProducts = productsArray.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    const filteredInventory = inventoryArray.filter(i =>
        (i.product_name && i.product_name.toLowerCase().includes(search.toLowerCase())) ||
        (i.ingredient_name && i.ingredient_name.toLowerCase().includes(search.toLowerCase()))
    );
    const filteredIngredients = ingredients.filter(ingredient => ingredient.name.toLowerCase().includes(search.toLowerCase()));
    const filteredRecipesProducts = productsArray.filter(p =>
        recipesArray.some(r => r.product === p.id) &&
        (p.name.toLowerCase().includes(search.toLowerCase()) || recipesArray.some(r => r.product === p.id && r.ingredient_name && r.ingredient_name.toLowerCase().includes(search.toLowerCase())))
    );
    return (
        <div className="seller-tool seller-tool-stock w-full">
            <div className="stock-header">
                <h1>Stock Management</h1>
                {failed && <p role="alert" className="text-sm text-ui-error-text">Stock could not refresh. <button className="font-semibold underline" onClick={fetchData}>Retry</button></p>}

                <div className="stock-filters">
                    <div className="relative min-w-0">
                        <Search className="absolute left-3 top-3 text-ui-muted" size={18} />
                        <input type="search" placeholder="Search" value={search}
                            onChange={e => setSearch(e.target.value)} aria-label="Search stock"
                            className="stock-search" />
                    </div>
                    <select aria-label="Inventory view" value={activeTab} onChange={e => setActiveTab(e.target.value)}
                        className="stock-view">
                        <option value="stock">Overview</option>
                        <option value="counts">Stock counts</option>
                        <option value="recipes">Ingredients &amp; recipes</option>
                    </select>
                </div>
            </div>

            {!storeId && !failed ? (
                <div className="stock-layout">
                    {['Availability', 'Stock counts'].map(heading => <div key={heading} className="stock-section">
                        <h2 className="stock-section-title">{heading}</h2>
                        <RowsSkeleton label={'Loading ' + heading.toLowerCase()} />
                    </div>)}
                </div>
            ) : activeTab !== 'recipes' ? (
                <div className={activeTab === 'stock' ? 'stock-layout' : 'mx-auto max-w-3xl'}>

                    {activeTab === 'stock' && (
                    <div className="stock-section">
                        <h2 className="stock-section-title">
                            Availability
                        </h2>

                        <div className="stock-list">
                            {filteredProducts.map(p => (
                                <Motion.div layout key={p.id} className="stock-row stock-availability-row">
                                    <div>
                                        <h3 className="font-semibold">{p.name}</h3>
                                        <p className="text-sm text-ui-muted">{formatPrice(p.price)}</p>
                                    </div>

                                    <button
                                        onClick={() => handleToggleProduct(p.id)} aria-label={`Availability for ${p.name}`} aria-pressed={p.is_active}
                                        className={`stock-button stock-toggle ${p.is_active ? 'bg-ui-success-bg text-ui-success-text' : 'bg-ui-error-bg text-ui-error-text'}`}
                                    >
                                        <Power size={18} />
                                        {p.is_active ? 'Active' : 'Disabled'}
                                    </button>
                                </Motion.div>
                            ))}
                            {filteredProducts.length === 0 && <p className="stock-empty">No matching products.</p>}
                        </div>
                    </div>

                    )}
                    {/* Raw Inventory Counts */}
                    <div className="stock-section">
                        <h2 className="stock-section-title">
                            Stock counts
                        </h2>

                        <div className="stock-list">
                            {filteredInventory.map(inv => {
                                const isLow = inv.low_stock_threshold != null && Number(inv.quantity) <= Number(inv.low_stock_threshold);
                                return (
                                    <Motion.div layout key={inv.id} className="stock-row stock-count-row">
                                        <div className="min-w-0">
                                            <h3 className="font-semibold">{inv.product_name || inv.ingredient_name}</h3>
                                            <p className="stock-type">
                                                {inv.product ? 'Product' : 'Ingredient'}
                                                {isLow && <span className="stock-low"><AlertTriangle size={12} aria-hidden="true" /> Low stock</span>}
                                            </p>
                                        </div>

                                        <fieldset disabled={saving[inv.id]} className="stock-controls disabled:opacity-60">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                aria-label={`Stock quantity for ${inv.product_name || inv.ingredient_name}`}
                                                value={typedValues[inv.id] !== undefined ? typedValues[inv.id] : Number(inv.quantity)}
                                                onChange={(e) => setTypedValues({ ...typedValues, [inv.id]: e.target.value })}
                                                onBlur={e => {
                                                    if (!e.currentTarget.parentElement.contains(e.relatedTarget)) {
                                                        handleAdjustStock(inv, 0);
                                                    }
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') e.currentTarget.blur();
                                                }}
                                                className="stock-quantity"
                                            />

                                            <div className="seller-tool-stepper stock-stepper">
                                                <button onClick={() => handleAdjustStock(inv, -1)} aria-label="Decrease stock by 1" className="stock-step"><Minus size={16} /></button>
                                                <button onClick={() => handleAdjustStock(inv, -10)} aria-label="Decrease stock by 10" className="stock-step">-10</button>
                                                <button onClick={() => handleAdjustStock(inv, 10)} aria-label="Increase stock by 10" className="stock-step">+10</button>
                                                <button onClick={() => handleAdjustStock(inv, 1)} aria-label="Increase stock by 1" className="stock-step"><Plus size={16} /></button>
                                            </div>
                                        </fieldset>
                                    </Motion.div>
                                );
                            })}
                            {filteredInventory.length === 0 && (
                                <div className="stock-empty">No matching tracked stock.</div>
                            )}
                        </div>
                    </div>

                </div>
            ) : (
                <div className={activeTab === 'stock' ? 'stock-layout' : 'mx-auto max-w-3xl'}>
                    {/* Ingredients Column */}
                    <div className="flex flex-col gap-6">
                        <div className="stock-section">
                            <h2 className="stock-section-title">Create Ingredient</h2>
                            <form onSubmit={handleCreateIngredient} className="flex flex-col gap-4">
                                <div className="stock-form-row">
                                    <input
                                        type="text"
                                        aria-label="Ingredient name"
                                        placeholder="Name (e.g. Flour)"
                                        required
                                        value={newIngredient.name}
                                        onChange={e => setNewIngredient({ ...newIngredient, name: e.target.value })}
                                        className="flex-1 bg-ui-inset border border-ui-border rounded-xl px-4 py-2 text-ui-text focus:outline-none focus:border-ui-focus"
                                    />
                                    <input
                                        type="text"
                                        aria-label="Unit of measure"
                                        placeholder="Unit (e.g. kg)"
                                        required
                                        value={newIngredient.unit_of_measure}
                                        onChange={e => setNewIngredient({ ...newIngredient, unit_of_measure: e.target.value })}
                                        className="w-full sm:w-32 bg-ui-inset border border-ui-border rounded-xl px-4 py-2 text-ui-text focus:outline-none focus:border-ui-focus"
                                    />
                                </div>
                                <div className="flex flex-col sm:flex-row items-start gap-3">
                                    <input
                                        type="file"
                                        aria-label="Ingredient image"
                                        accept="image/*"
                                        onChange={e => setNewIngredient({ ...newIngredient, image: e.target.files[0] })}
                                        className="w-full min-w-0 flex-1 bg-ui-inset border border-ui-border rounded-xl p-2 text-ui-text cursor-pointer file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-ui-inset file:text-ui-muted hover:file:bg-ui-inset text-sm"
                                    />
                                    <button type="submit" className="seller-tool-primary px-6 py-2 rounded-full transition-colors font-medium h-full min-h-[44px]">Add</button>
                                </div>
                            </form>
                        </div>

                        <div className="stock-section">
                            <h2 className="stock-section-title">Ingredient Database</h2>
                            <div className="stock-list">
                                {filteredIngredients.map(ing => (
                                    <div key={ing.id} className="stock-row flex items-center gap-3">
                                        {ing.image ? (
                                            <OptimizedImage src={ing.image} alt={ing.name} className="w-10 h-10 rounded-lg object-cover" wrapperClassName="w-10 h-10 shrink-0 rounded-lg" eager />
                                        ) : (
                                            <div className="w-10 h-10 shrink-0 rounded-lg bg-ui-inset flex items-center justify-center">
                                                <Package size={16} className="text-ui-muted" />
                                            </div>
                                        )}
                                        <div className="flex min-w-0 flex-1 justify-between items-center gap-2">
                                            <span className="font-semibold break-words min-w-0">{ing.name}</span>
                                            <span className="text-sm text-ui-muted">{ing.unit_of_measure}</span>
                                        </div>
                                    </div>
                                ))}
                                {filteredIngredients.length === 0 && <p className="stock-empty">No ingredients match search.</p>}
                            </div>
                        </div>
                    </div>

                    {/* Recipes Column */}
                    <div className="flex flex-col gap-6">
                        <div className="stock-section">
                            <h2 className="stock-section-title">Link Ingredient to Product</h2>
                            <form onSubmit={handleCreateRecipe} className="flex flex-col gap-4">
                                <div className="stock-form-row">
                                    <select aria-label="Recipe product" required value={newRecipe.product} onChange={e => setNewRecipe({ ...newRecipe, product: e.target.value })} className="flex-1 bg-ui-inset border border-ui-border rounded-xl px-4 py-3 text-ui-text focus:outline-none focus:border-ui-focus">
                                        <option value="" disabled>Select Product...</option>
                                        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                </div>
                                <div className="stock-form-row">
                                    <select aria-label="Recipe ingredient" required value={newRecipe.ingredient} onChange={e => setNewRecipe({ ...newRecipe, ingredient: e.target.value })} className="flex-1 bg-ui-inset border border-ui-border rounded-xl px-4 py-3 text-ui-text focus:outline-none focus:border-ui-focus">
                                        <option value="" disabled>Select Ingredient...</option>
                                        {ingredients.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit_of_measure})</option>)}
                                    </select>
                                    <input
                                        type="number"
                                        step="0.01"
                                        aria-label="Quantity required"
                                        placeholder="Qty"
                                        required
                                        value={newRecipe.quantity_required}
                                        onChange={e => setNewRecipe({ ...newRecipe, quantity_required: e.target.value })}
                                        className="w-full sm:w-24 bg-ui-inset border border-ui-border rounded-xl px-4 py-3 text-ui-text focus:outline-none focus:border-ui-focus"
                                    />
                                    <button type="submit" className="seller-tool-primary px-6 py-3 rounded-full transition-colors font-medium">Link</button>
                                </div>
                            </form>
                        </div>

                        <div className="stock-section">
                            <h2 className="stock-section-title">Active Product Recipes</h2>
                            <div className="stock-list">
                                {filteredRecipesProducts.map(product => (
                                    <div key={product.id} className="stock-row stock-recipe">
                                        <h3 className="font-semibold mb-1">{product.name}</h3>
                                        <div className="divide-y divide-ui-border">
                                            {recipes.filter(r => r.product === product.id).map(recipe => (
                                                <div key={recipe.id} className="flex justify-between items-center gap-2 text-sm">
                                                    <span className="text-ui-text">{recipe.quantity_required} {recipe.unit_of_measure} of {recipe.ingredient_name}</span>
                                                    <button onClick={() => handleDeleteRecipe(recipe.id)} aria-label={`Remove ${recipe.ingredient_name} from the recipe`} className="stock-button text-ui-error-text hover:bg-ui-error-bg px-3"><Minus size={14} /></button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                                {filteredRecipesProducts.length === 0 && <p className="stock-empty">No matching recipes mapped.</p>}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
