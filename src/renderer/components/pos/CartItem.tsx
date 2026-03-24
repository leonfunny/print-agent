import React, { useEffect, useState } from 'react';
import type { CartItem as CartItemType } from '../../hooks/usePosStore';

interface CartItemProps {
  item: CartItemType;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onSetPrice?: (id: string, price: number) => void;
  onSetNotes?: (id: string, notes: string) => void;
  t?: (key: string) => string;
}

export default function CartItemRow({
  item,
  onUpdateQuantity,
  onRemove,
  onSetPrice,
  onSetNotes,
  t,
}: CartItemProps) {
  const currency = t?.('pos.currency') ?? 'PLN';
  const perUnit = t?.('pos.perUnit') ?? '/pc';
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState((item.price / 100).toFixed(2));
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesInput, setNotesInput] = useState(item.notes || '');

  useEffect(() => {
    setPriceInput((item.price / 100).toFixed(2));
  }, [item.price]);

  useEffect(() => {
    setNotesInput(item.notes || '');
  }, [item.notes]);

  const handleSavePrice = () => {
    const value = Math.round(parseFloat(priceInput || '0') * 100);
    if (Number.isFinite(value) && onSetPrice) {
      onSetPrice(item.id, value);
    }
    setEditingPrice(false);
  };

  const handleSaveNotes = () => {
    if (onSetNotes) onSetNotes(item.id, notesInput.trim());
    setEditingNotes(false);
  };

  return (
    <div className="flex items-start gap-2 py-2 border-b border-slate-700 last:border-0 group">
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm text-white truncate">{item.name}</p>
            <p className="text-xs text-slate-400">{(item.price / 100).toFixed(2)} {currency}{perUnit}</p>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {onSetPrice && (
              <button
                onClick={() => {
                  setEditingPrice(true);
                  setEditingNotes(false);
                }}
                className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                {t?.('pos.editPrice') || 'Price'}
              </button>
            )}
            {onSetNotes && (
              <button
                onClick={() => {
                  setEditingNotes(true);
                  setEditingPrice(false);
                }}
                className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                {t?.('pos.note') || 'Note'}
              </button>
            )}
          </div>
        </div>
        {editingPrice && (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className="w-24 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white text-right"
              step="0.01"
              min="0"
              autoFocus
            />
            <button
              onClick={handleSavePrice}
              className="px-2 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-500"
            >
              {t?.('pos.ok') || 'OK'}
            </button>
            <button
              onClick={() => setEditingPrice(false)}
              className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-200 hover:bg-slate-600"
            >
              {t?.('pos.cancel') || 'Cancel'}
            </button>
          </div>
        )}
        {editingNotes && (
          <div className="mt-2">
            <textarea
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              rows={2}
              className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-white"
              placeholder={t?.('pos.addNote') || 'Add note'}
              autoFocus
            />
            <div className="mt-1 flex gap-2">
              <button
                onClick={handleSaveNotes}
                className="px-2 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-500"
              >
                {t?.('pos.ok') || 'OK'}
              </button>
              <button
                onClick={() => setEditingNotes(false)}
                className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-200 hover:bg-slate-600"
              >
                {t?.('pos.cancel') || 'Cancel'}
              </button>
            </div>
          </div>
        )}
        {!editingNotes && item.notes && (
          <div className="mt-1 text-xs text-slate-500">
            {t?.('pos.note') || 'Note'}: {item.notes}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
          className="w-7 h-7 flex items-center justify-center rounded bg-slate-700 hover:bg-slate-600 text-white text-sm"
        >
          -
        </button>
        <span className="w-8 text-center text-sm font-medium text-white">{item.quantity}</span>
        <button
          onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
          className="w-7 h-7 flex items-center justify-center rounded bg-slate-700 hover:bg-slate-600 text-white text-sm"
        >
          +
        </button>
      </div>
      <span className="w-20 text-right text-sm font-medium text-white">
        {(item.total / 100).toFixed(2)} {currency}
      </span>
      <button
        onClick={() => onRemove(item.id)}
        className="w-7 h-7 flex items-center justify-center rounded text-slate-500 hover:text-red-400 hover:bg-red-400/10 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
