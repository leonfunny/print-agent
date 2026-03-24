import React, { useState, useCallback } from 'react';

interface Props {
  t: (key: string) => string;
  onSubmit: (phone: string) => void;
  onSkip: () => void;
  onBack: () => void;
  isLoading: boolean;
}

const KEYPAD = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['+', '0', 'DEL'],
];

export default function PhoneEntryScreen({ t, onSubmit, onSkip, onBack, isLoading }: Props) {
  const [phone, setPhone] = useState('');

  const handleKey = useCallback((key: string) => {
    if (key === 'DEL') {
      setPhone((p) => p.slice(0, -1));
    } else {
      setPhone((p) => p + key);
    }
  }, []);

  const handleSubmit = () => {
    if (phone.length >= 3) onSubmit(phone);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <h2 className="text-lg font-semibold text-slate-800">{t('wizard.enterPhone')}</h2>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-80">
          {/* Phone display */}
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-4 mb-4 text-center">
            <div className="text-3xl font-mono font-bold text-slate-800 tracking-wider min-h-[44px]">
              {phone || <span className="text-slate-300">{t('wizard.phonePlaceholder')}</span>}
            </div>
          </div>

          {/* Numeric keypad */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {KEYPAD.flat().map((key) => (
              <button
                key={key}
                onClick={() => handleKey(key)}
                className={`h-14 rounded-xl text-lg font-semibold transition-all ${
                  key === 'DEL'
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300 active:bg-slate-100'
                }`}
              >
                {key === 'DEL' ? (
                  <svg className="w-6 h-6 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9.75L14.25 12m0 0l2.25 2.25M14.25 12l2.25-2.25M14.25 12L12 14.25m-2.58 4.92l-6.374-6.375a1.125 1.125 0 010-1.59L9.42 4.83c.21-.211.497-.33.795-.33H19.5a2.25 2.25 0 012.25 2.25v10.5a2.25 2.25 0 01-2.25 2.25h-9.284c-.298 0-.585-.119-.795-.33z" />
                  </svg>
                ) : (
                  key
                )}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={phone.length < 3 || isLoading}
              className="flex-1 py-3 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? t('wizard.searching') : t('wizard.search')}
            </button>
            <button
              onClick={onSkip}
              className="px-4 py-3 text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              {t('wizard.skipPhone')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
