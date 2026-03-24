import React from 'react';

interface Props {
  t: (key: string) => string;
  onBooking: () => void;
  onWalkIn: () => void;
  bookingCount: number;
}

export default function EntryScreen({ t, onBooking, onWalkIn, bookingCount }: Props) {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="flex gap-6">
        {/* Has Booking */}
        <button
          onClick={onBooking}
          className="group w-64 h-56 bg-white rounded-2xl border-2 border-slate-200 hover:border-brand-400 hover:shadow-lg transition-all flex flex-col items-center justify-center gap-4 p-6"
        >
          <div className="w-16 h-16 rounded-full bg-brand-50 group-hover:bg-brand-100 flex items-center justify-center transition-colors">
            <svg className="w-8 h-8 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
            </svg>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-slate-800">{t('wizard.hasBooking')}</div>
            <div className="text-sm text-slate-500 mt-1">
              {bookingCount} {t('wizard.bookingsToday')}
            </div>
          </div>
        </button>

        {/* Walk-in */}
        <button
          onClick={onWalkIn}
          className="group w-64 h-56 bg-white rounded-2xl border-2 border-slate-200 hover:border-purple-400 hover:shadow-lg transition-all flex flex-col items-center justify-center gap-4 p-6"
        >
          <div className="w-16 h-16 rounded-full bg-purple-50 group-hover:bg-purple-100 flex items-center justify-center transition-colors">
            <svg className="w-8 h-8 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold text-slate-800">{t('wizard.walkIn')}</div>
            <div className="text-sm text-slate-500 mt-1">{t('wizard.walkInDesc')}</div>
          </div>
        </button>
      </div>
    </div>
  );
}
