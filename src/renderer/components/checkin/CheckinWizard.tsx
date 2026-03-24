import React from 'react';
import { useConfig } from '../../hooks/useConfig';
import { useTranslation } from '../../i18n/useTranslation';
import { Language } from '../../i18n/translations';
import { useCheckinWizard } from '../../hooks/useCheckinWizard';
import EntryScreen from './EntryScreen';
import BookingListScreen from './BookingListScreen';
import BookingDetailScreen from './BookingDetailScreen';
import PhoneEntryScreen from './PhoneEntryScreen';
import CustomerProfileScreen from './CustomerProfileScreen';
import NewCustomerScreen from './NewCustomerScreen';
import ServiceSelectionScreen from './ServiceSelectionScreen';
import ConfirmationScreen from './ConfirmationScreen';

const STATUS_COLORS: Record<string, string> = {
  waiting: 'bg-amber-100 text-amber-700',
  in_service: 'bg-blue-100 text-blue-700',
  completed: 'bg-emerald-100 text-emerald-700',
  no_show: 'bg-red-100 text-red-700',
};

export default function CheckinWizard() {
  const { config } = useConfig();
  const { t } = useTranslation((config?.language as Language) || 'en');
  const wizard = useCheckinWizard();
  const { state } = wizard;

  return (
    <div className="max-w-7xl mx-auto flex flex-col h-[calc(100vh-2rem)]">
      {/* Stats bar */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">{t('wizard.title')}</h1>
          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
            <span>{state.stats.total} {t('wizard.total')}</span>
            <span className="text-amber-600">{state.stats.waiting} {t('wizard.waiting')}</span>
            <span className="text-blue-600">{state.stats.inService} {t('wizard.inService')}</span>
            <span className="text-emerald-600">{state.stats.completed} {t('wizard.completed')}</span>
          </div>
        </div>
        {state.step !== 'entry' && (
          <button
            onClick={wizard.reset}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {t('wizard.backToStart')}
          </button>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 min-h-0 flex gap-4">
        {/* Wizard area */}
        <div className="flex-1 min-w-0">
          {state.step === 'entry' && (
            <EntryScreen
              t={t}
              onBooking={wizard.selectBookingFlow}
              onWalkIn={wizard.selectWalkInFlow}
              bookingCount={state.todayBookings.filter((b) => b.status === 'BOOKED' || b.status === 'PENDING').length}
            />
          )}
          {state.step === 'booking-list' && (
            <BookingListScreen
              t={t}
              bookings={state.todayBookings}
              checkins={state.checkins}
              onSelect={wizard.selectBooking}
              onBack={wizard.reset}
            />
          )}
          {state.step === 'booking-detail' && state.selectedBooking && (
            <BookingDetailScreen
              t={t}
              booking={state.selectedBooking}
              staffList={state.staffList}
              onConfirm={wizard.confirmBookingCheckin}
              onBack={() => wizard.goTo('booking-list')}
            />
          )}
          {state.step === 'phone-entry' && (
            <PhoneEntryScreen
              t={t}
              onSubmit={wizard.lookupPhone}
              onSkip={wizard.skipPhone}
              onBack={wizard.reset}
              isLoading={state.isLoading}
            />
          )}
          {state.step === 'customer-found' && state.customer && (
            <CustomerProfileScreen
              t={t}
              customer={state.customer}
              recommendations={state.recommendations}
              todayBookings={state.todayBookings}
              onContinue={wizard.goToServiceSelect}
              onBack={() => wizard.goTo('phone-entry')}
            />
          )}
          {state.step === 'new-customer' && (
            <NewCustomerScreen
              t={t}
              initialPhone={state.phoneNumber}
              onSubmit={wizard.createCustomer}
              onBack={() => wizard.goTo('phone-entry')}
            />
          )}
          {state.step === 'service-select' && (
            <ServiceSelectionScreen
              t={t}
              services={state.services}
              categories={state.categories}
              staffList={state.staffList}
              selectedServices={state.selectedServices}
              selectedStaff={state.selectedStaff}
              recommendations={state.recommendations}
              bestsellers={state.bestsellers}
              customer={state.customer}
              onAddService={wizard.addService}
              onRemoveService={wizard.removeService}
              onSelectStaff={wizard.selectStaff}
              onConfirm={wizard.goToConfirm}
              onBack={() => {
                if (state.isNewCustomer) wizard.goTo('new-customer');
                else if (state.customer) wizard.goTo('customer-found');
                else wizard.goTo('phone-entry');
              }}
            />
          )}
          {state.step === 'confirm' && (
            <ConfirmationScreen
              t={t}
              customer={state.customer}
              selectedServices={state.selectedServices}
              selectedStaff={state.selectedStaff}
              onConfirm={wizard.confirmWalkIn}
              onBack={() => wizard.goTo('service-select')}
            />
          )}
          {state.step === 'done' && (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center">
                <svg className="w-10 h-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-slate-800">{t('wizard.done')}</h2>
              <p className="text-sm text-slate-500">{t('wizard.doneMessage')}</p>
              <button
                onClick={wizard.reset}
                className="mt-4 px-6 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
              >
                {t('wizard.newCheckin')}
              </button>
            </div>
          )}
        </div>

        {/* Right: Active checkin log (compact) */}
        <div className="w-72 shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
              {t('wizard.activeQueue')} ({state.checkins.filter((c: any) => c.status === 'waiting' || c.status === 'in_service').length})
            </h3>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
            {state.checkins
              .filter((c: any) => c.status === 'waiting' || c.status === 'in_service')
              .map((c: any) => (
                <div key={c.id} className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${STATUS_COLORS[c.status] || 'bg-slate-100 text-slate-600'}`}>
                      {c.status === 'waiting' ? t('wizard.waiting') : t('wizard.inService')}
                    </span>
                    {c.is_walkin === 1 && (
                      <span className="text-[10px] text-purple-600 font-medium">W</span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-800 mt-1 truncate">{c.customer_name}</div>
                  {c.service_name && (
                    <div className="text-[10px] text-slate-400 truncate">{c.service_name}</div>
                  )}
                  <div className="flex gap-1 mt-1">
                    {c.status === 'waiting' && (
                      <button
                        onClick={() => wizard.startService(c.id)}
                        className="px-2 py-0.5 text-[10px] font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                      >
                        {t('wizard.start')}
                      </button>
                    )}
                    {c.status === 'in_service' && (
                      <button
                        onClick={() => wizard.completeCheckin(c.id)}
                        className="px-2 py-0.5 text-[10px] font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700"
                      >
                        {t('wizard.complete')}
                      </button>
                    )}
                    {c.status === 'waiting' && (
                      <button
                        onClick={() => wizard.markNoShow(c.id)}
                        className="px-2 py-0.5 text-[10px] font-medium text-red-500 hover:bg-red-50 rounded"
                      >
                        {t('wizard.noShow')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            {state.checkins.filter((c: any) => c.status === 'waiting' || c.status === 'in_service').length === 0 && (
              <div className="px-3 py-6 text-center text-xs text-slate-400">
                {t('wizard.noActive')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
