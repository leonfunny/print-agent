import React from 'react';
import type { CartState, CartItem, PosAction } from '../../hooks/usePosStore';
import CartItemRow from './CartItem';

interface CartProps {
  cart: CartState;
  dispatch: (action: PosAction) => void;
  onPay: () => void;
  t: (key: string) => string;
  renderItemExtra?: (item: CartItem) => React.ReactNode;
}

export default function Cart({ cart, dispatch, onPay, t, renderItemExtra }: CartProps) {
  const currency = t('pos.currency');

  const handleUpdateQuantity = (id: string, quantity: number) => {
    dispatch({ type: 'cart/updateQuantity', payload: { id, quantity } });
  };

  const handleRemove = (id: string) => {
    dispatch({ type: 'cart/removeItem', payload: { id } });
  };

  const handleClear = () => {
    dispatch({ type: 'cart/clear' });
  };

  const handleSetItemPrice = (id: string, price: number) => {
    dispatch({ type: 'cart/setItemPrice', payload: { id, price } });
  };

  const handleSetItemNotes = (id: string, notes: string) => {
    dispatch({ type: 'cart/setItemNotes', payload: { id, notes } });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
        <h2 className="text-sm font-semibold text-white">
          {t('pos.cart')}
          {cart.items.length > 0 && (
            <span className="ml-2 text-xs text-slate-400">({cart.items.length})</span>
          )}
        </h2>
        {cart.items.length > 0 && (
          <button
            onClick={handleClear}
            className="text-xs text-slate-400 hover:text-red-400 transition-colors"
          >
            {t('pos.cart.clear')}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4">
        {cart.items.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-500">
            <p className="text-sm">{t('pos.cart.empty')}</p>
          </div>
        ) : (
          cart.items.map((item) => (
            <div key={item.id}>
              <CartItemRow
                item={item}
                onUpdateQuantity={handleUpdateQuantity}
                onRemove={handleRemove}
                onSetPrice={handleSetItemPrice}
                onSetNotes={handleSetItemNotes}
                t={t}
              />
              {renderItemExtra?.(item)}
            </div>
          ))
        )}
      </div>

      {cart.items.length > 0 && (
        <div className="border-t border-slate-700 px-4 py-3 space-y-1">
          <div className="flex justify-between text-sm text-slate-400">
            <span>{t('pos.cart.subtotal')}</span>
            <span>{(cart.subtotal / 100).toFixed(2)} {currency}</span>
          </div>
          {cart.discount > 0 && (
            <div className="flex justify-between text-sm text-green-400">
              <span>{t('pos.cart.discount')}</span>
              <span>-{(cart.discount / 100).toFixed(2)} {currency}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-white pt-1">
            <span>{t('pos.cart.total')}</span>
            <span>{(cart.total / 100).toFixed(2)} {currency}</span>
          </div>
        </div>
      )}

      <div className="px-4 pb-4 pt-2">
        <button
          onClick={onPay}
          disabled={cart.items.length === 0}
          className="w-full py-3 rounded-lg font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-purple-600 hover:bg-purple-700 disabled:hover:bg-purple-600"
        >
          {t('pos.pay')} {cart.total > 0 ? `${(cart.total / 100).toFixed(2)} ${currency}` : ''}
        </button>
      </div>
    </div>
  );
}
