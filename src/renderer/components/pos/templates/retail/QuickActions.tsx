import React, { useState } from 'react';
import type { PosAction } from '../../../../hooks/usePosStore';

interface QuickActionsProps {
  dispatch: (action: PosAction) => void;
  hasItems: boolean;
  onOpenCustomerDisplay: () => void;
  onCloseCustomerDisplay: () => void;
  isCustomerDisplayOpen: boolean;
  displayMode: string;
  t: (key: string) => string;
}

export default function QuickActions({
  dispatch, hasItems, onOpenCustomerDisplay, onCloseCustomerDisplay,
  isCustomerDisplayOpen, displayMode, t,
}: QuickActionsProps) {
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountValue, setDiscountValue] = useState('');

  const handleApplyDiscount = () => {
    const amount = Math.round(parseFloat(discountValue || '0') * 100);
    if (amount > 0) {
      dispatch({ type: 'cart/applyDiscount', payload: { amount } });
    }
    setDiscountValue('');
    setShowDiscount(false);
  };

  const handleToggleAds = () => {
    if (displayMode === 'promo') {
      dispatch({ type: 'display/setMode', payload: { mode: hasItems ? 'cart' : 'idle' } });
    } else {
      dispatch({ type: 'display/setMode', payload: { mode: 'promo' } });
    }
  };

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-t border-slate-700 bg-slate-900/50">
      <button
        onClick={() => setShowDiscount(!showDiscount)}
        disabled={!hasItems}
        className="px-3 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700 disabled:opacity-30 transition-colors"
      >
        % {t('pos.quickDiscount')}
      </button>

      {/* Customer Display toggle */}
      <button
        onClick={isCustomerDisplayOpen ? onCloseCustomerDisplay : onOpenCustomerDisplay}
        className={`px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center gap-1.5 ${
          isCustomerDisplayOpen
            ? 'bg-green-900/50 text-green-400 hover:bg-red-900/50 hover:text-red-400'
            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${isCustomerDisplayOpen ? 'bg-green-400' : 'bg-slate-500'}`} />
        {isCustomerDisplayOpen ? t('pos.displayOff') : t('pos.displayOn')}
      </button>

      {/* Ads toggle - only visible when display is open */}
      {isCustomerDisplayOpen && (
        <button
          onClick={handleToggleAds}
          className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
            displayMode === 'promo'
              ? 'bg-amber-900/50 text-amber-400 hover:bg-amber-900/70'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {displayMode === 'promo' ? t('pos.stopAds') : t('pos.startAds')}
        </button>
      )}

      {showDiscount && (
        <div className="flex items-center gap-1 ml-auto">
          <input
            type="number"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="0.00"
            step="0.01"
            className="w-24 px-2 py-1 bg-slate-800 border border-slate-600 rounded text-xs text-white text-right focus:outline-none focus:border-purple-500"
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleApplyDiscount()}
          />
          <span className="text-xs text-slate-400">{t('pos.currency')}</span>
          <button
            onClick={handleApplyDiscount}
            className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700"
          >
            {t('pos.ok')}
          </button>
        </div>
      )}
    </div>
  );
}
