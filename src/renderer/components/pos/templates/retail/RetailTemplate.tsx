import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { Product, Category } from '../../../../hooks/usePosDb';
import type { PosState, PosAction, CartItem } from '../../../../hooks/usePosStore';
import CategoryTabs from '../../CategoryTabs';
import SearchBar from '../../SearchBar';
import ProductGrid from '../../ProductGrid';
import Cart from '../../Cart';
import PaymentModal from '../../PaymentModal';
import QuickActions from './QuickActions';

interface RetailTemplateProps {
  state: PosState;
  dispatch: (action: PosAction) => void;
  t: (key: string) => string;
  session: PosState['session'];
}

export default function RetailTemplate({ state, dispatch, t, session }: RetailTemplateProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [heldCarts, setHeldCarts] = useState<Array<{
    id: string;
    items: CartItem[];
    total: number;
    createdAt: string;
  }>>([]);
  const [showHeld, setShowHeld] = useState(false);

  const cart = state.cart;
  const quickProducts = products.slice(0, 8);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('pos.heldCarts');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHeldCarts(parsed);
      }
    } catch (err) {
      console.warn('[RetailTemplate] Failed to load held carts:', err);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('pos.heldCarts', JSON.stringify(heldCarts));
    } catch (err) {
      console.warn('[RetailTemplate] Failed to save held carts:', err);
    }
  }, [heldCarts]);

  // Load categories once
  useEffect(() => {
    window.electronAPI.pos.categories.getAll().then(setCategories);
  }, []);

  // Load products when category or search changes (debounced for search)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let result: Product[];
      if (searchQuery) {
        result = await window.electronAPI.pos.products.search(searchQuery);
        if (activeCategoryId) {
          result = result.filter((p) => p.category_id === activeCategoryId);
        }
      } else if (activeCategoryId) {
        result = await window.electronAPI.pos.products.getByCategory(activeCategoryId);
      } else {
        result = await window.electronAPI.pos.products.getAll();
      }
      if (!cancelled) setProducts(result);
    };

    if (searchQuery) {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      searchTimerRef.current = setTimeout(load, 250);
    } else {
      load();
    }

    return () => {
      cancelled = true;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [activeCategoryId, searchQuery]);

  // Refresh products when sync completes
  useEffect(() => {
    const unsub = window.electronAPI.pos.sync.onProductsSynced(() => {
      window.electronAPI.pos.products.getAll().then(setProducts);
      window.electronAPI.pos.categories.getAll().then(setCategories);
    });
    return unsub;
  }, []);

  const handleAddProduct = useCallback((product: Product) => {
    dispatch({
      type: 'cart/addItem',
      payload: {
        id: crypto.randomUUID(),
        variantId: product.id,
        name: product.name,
        sku: product.sku || '',
        price: product.retail_price,
        quantity: 1,
        total: product.retail_price,
        imageUrl: product.image_url || undefined,
        vatRate: product.vat_rate,
      },
    });
  }, [dispatch]);

  const handleBarcodeScanned = useCallback(async (barcode: string) => {
    const product = await window.electronAPI.pos.products.getByBarcode(barcode);
    if (product) {
      handleAddProduct(product);
    }
  }, [handleAddProduct]);

  const handleHoldCart = useCallback(() => {
    if (cart.items.length === 0) return;
    const held = {
      id: crypto.randomUUID(),
      items: cart.items,
      total: cart.total,
      createdAt: new Date().toISOString(),
    };
    setHeldCarts((prev) => [held, ...prev].slice(0, 6));
    dispatch({ type: 'cart/clear' });
    dispatch({ type: 'display/setMode', payload: { mode: 'idle' } });
  }, [cart.items, cart.total, dispatch]);

  const handleRecallCart = useCallback((heldId: string) => {
    const held = heldCarts.find((c) => c.id === heldId);
    if (!held) return;
    dispatch({ type: 'cart/clear' });
    held.items.forEach((item) => {
      dispatch({
        type: 'cart/addItem',
        payload: {
          ...item,
          id: crypto.randomUUID(),
          total: item.price * item.quantity,
        },
      });
    });
    setHeldCarts((prev) => prev.filter((c) => c.id !== heldId));
    setShowHeld(false);
  }, [dispatch, heldCarts]);

  const handleDiscardHeld = useCallback((heldId: string) => {
    setHeldCarts((prev) => prev.filter((c) => c.id !== heldId));
  }, []);

  // Track customer display open state
  const [isCustomerDisplayOpen, setIsCustomerDisplayOpen] = useState(false);

  useEffect(() => {
    window.electronAPI.window.list().then((ids: string[]) => {
      setIsCustomerDisplayOpen(ids.includes('customer'));
    });
  }, []);

  const handleOpenCustomerDisplay = () => {
    window.electronAPI.window.open('customer').then((result: any) => {
      if (result?.success) setIsCustomerDisplayOpen(true);
    });
  };

  const handleCloseCustomerDisplay = () => {
    window.electronAPI.window.close('customer').then((result: any) => {
      if (result?.success) setIsCustomerDisplayOpen(false);
    });
  };

  return (
    <>
      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Products */}
        <div className="flex-1 flex flex-col p-3 gap-3 overflow-hidden">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onBarcodeScanned={handleBarcodeScanned}
            placeholder={t('pos.search')}
          />
          <CategoryTabs
            categories={categories}
            activeId={activeCategoryId}
            onSelect={setActiveCategoryId}
            allLabel={t('pos.allCategories')}
          />
          {quickProducts.length > 0 && (
            <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-2">
              <div className="text-xs text-slate-400 mb-2">{t('pos.quickPick') || 'Quick Picks'}</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {quickProducts.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => handleAddProduct(product)}
                    className="px-2 py-2 bg-slate-800 rounded text-left hover:bg-slate-700 transition-colors"
                  >
                    <div className="text-xs text-slate-300 truncate">{product.name}</div>
                    <div className="text-[11px] text-slate-500">{(product.retail_price / 100).toFixed(2)} {t('pos.currency')}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          <ProductGrid
            products={products}
            onAddProduct={handleAddProduct}
            t={t}
          />
        </div>

        {/* Right: Cart sidebar */}
        <div className="w-80 xl:w-96 border-l border-slate-700 flex flex-col bg-slate-850 shrink-0">
          <Cart
            cart={cart}
            dispatch={dispatch}
            onPay={() => setShowPayment(true)}
            t={t}
          />
        </div>
      </div>

      {(cart.items.length > 0 || heldCarts.length > 0) && (
        <div className="px-3 py-2 border-t border-slate-800 bg-slate-900/60 flex items-center gap-2">
          <button
            onClick={handleHoldCart}
            disabled={cart.items.length === 0}
            className="px-3 py-1.5 text-xs rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
          >
            {t('pos.holdCart') || 'Hold'}
          </button>
          <button
            onClick={() => setShowHeld((prev) => !prev)}
            disabled={heldCarts.length === 0}
            className="px-3 py-1.5 text-xs rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
          >
            {t('pos.recallCart') || 'Recall'} {heldCarts.length > 0 ? `(${heldCarts.length})` : ''}
          </button>
          {showHeld && heldCarts.length > 0 && (
            <div className="flex items-center gap-2 ml-auto overflow-x-auto">
              {heldCarts.map((held) => (
                <div key={held.id} className="px-2 py-1 bg-slate-800 rounded flex items-center gap-2">
                  <span className="text-xs text-slate-300">{(held.total / 100).toFixed(2)} {t('pos.currency')}</span>
                  <button
                    onClick={() => handleRecallCart(held.id)}
                    className="text-xs text-green-400 hover:text-green-300"
                  >
                    {t('pos.recall') || 'Use'}
                  </button>
                  <button
                    onClick={() => handleDiscardHeld(held.id)}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    {t('pos.remove') || 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick actions bar */}
      <QuickActions
        dispatch={dispatch}
        hasItems={cart.items.length > 0}
        onOpenCustomerDisplay={handleOpenCustomerDisplay}
        onCloseCustomerDisplay={handleCloseCustomerDisplay}
        isCustomerDisplayOpen={isCustomerDisplayOpen}
        displayMode={state.display?.mode || 'idle'}
        t={t}
      />

      {/* Payment modal */}
      {showPayment && (
        <PaymentModal
          cart={cart}
          dispatch={dispatch}
          onClose={() => setShowPayment(false)}
          t={t}
          shiftId={session.shiftId}
          staffId={session.staffId}
          staffName={session.staffName}
        />
      )}
    </>
  );
}
