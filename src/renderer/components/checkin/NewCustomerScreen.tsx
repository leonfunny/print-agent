import React, { useState } from 'react';

interface Props {
  t: (key: string) => string;
  initialPhone: string;
  onSubmit: (form: { name: string; phone: string; birthday?: string; notes?: string }) => void;
  onBack: () => void;
}

export default function NewCustomerScreen({ t, initialPhone, onSubmit, onBack }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState(initialPhone);
  const [birthday, setBirthday] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), phone: phone.trim(), birthday: birthday || undefined, notes: notes || undefined });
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
        <h2 className="text-lg font-semibold text-slate-800">{t('wizard.newCustomer')}</h2>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('wizard.customerName')} *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
                autoFocus
                placeholder={t('wizard.customerNamePlaceholder')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('wizard.phone')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('wizard.birthday')}
              </label>
              <input
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('wizard.notes')}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300 resize-none"
                placeholder={t('wizard.notesPlaceholder')}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full mt-6 py-3 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {t('wizard.createAndContinue')}
          </button>
        </form>
      </div>
    </div>
  );
}
