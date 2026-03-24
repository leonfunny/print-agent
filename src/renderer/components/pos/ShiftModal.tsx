import React, { useState } from 'react';

interface ShiftModalProps {
  mode: 'open' | 'close';
  shiftId?: string | null;
  onSubmit: (data: { staffName?: string; openingCash?: number; closingCash?: number }) => void;
  onClose: () => void;
  t: (key: string) => string;
}

export default function ShiftModal({ mode, onSubmit, onClose, t }: ShiftModalProps) {
  const [staffName, setStaffName] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);

    const amount = Math.round(parseFloat(cashAmount || '0') * 100);

    if (mode === 'open') {
      onSubmit({ staffName: staffName || t('pos.cashier'), openingCash: amount });
    } else {
      onSubmit({ closingCash: amount });
    }
  };

  const canSubmit = !saving && (mode === 'close' || staffName.trim().length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-slate-800 rounded-xl w-full max-w-sm mx-4 shadow-2xl border border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">
            {mode === 'open' ? t('pos.shift.open') : t('pos.shift.close')}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {mode === 'open' && (
            <div>
              <label className="text-xs text-slate-400 block mb-1">{t('pos.shift.staffName')}</label>
              <input
                type="text"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder={t('pos.namePlaceholder')}
                autoFocus
                className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                onKeyDown={(e) => e.key === 'Enter' && canSubmit && handleSubmit()}
              />
            </div>
          )}

          <div>
            <label className="text-xs text-slate-400 block mb-1">
              {mode === 'open' ? t('pos.shift.openingCash') : t('pos.shift.closingCash')}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="0.00"
                step="0.01"
                min="0"
                autoFocus={mode === 'close'}
                className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-lg text-white text-right focus:outline-none focus:border-purple-500"
                onKeyDown={(e) => e.key === 'Enter' && canSubmit && handleSubmit()}
              />
              <span className="text-slate-400">{t('pos.currency')}</span>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-slate-700">
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="w-full py-3 rounded-lg font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {mode === 'open' ? t('pos.shift.open') : t('pos.shift.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
