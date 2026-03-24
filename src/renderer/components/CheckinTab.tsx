import React, { useEffect, useState, useCallback, useRef } from 'react';
import { BooksyBookingSummary } from '../../shared/types';
import { useConfig } from '../hooks/useConfig';
import { useTranslation } from '../i18n/useTranslation';
import { Language } from '../i18n/translations';

interface CheckinRow {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  service_name: string | null;
  staff_name: string | null;
  booking_id: string | null;
  booking_source: string | null;
  is_walkin: number;
  status: string;
  checked_in_at: string;
  started_at: string | null;
  completed_at: string | null;
  upsells_added: string | null;
  notes: string | null;
}

interface CheckinStats {
  total: number;
  waiting: number;
  inService: number;
  completed: number;
  noShow: number;
  walkIns: number;
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const STATUS_COLORS: Record<string, string> = {
  waiting: 'bg-amber-100 text-amber-700 border-amber-200',
  in_service: 'bg-blue-100 text-blue-700 border-blue-200',
  completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  no_show: 'bg-red-100 text-red-700 border-red-200',
};

export default function CheckinTab() {
  const { config } = useConfig();
  const { t } = useTranslation((config?.language as Language) || 'en');

  const [bookings, setBookings] = useState<BooksyBookingSummary[]>([]);
  const [checkins, setCheckins] = useState<CheckinRow[]>([]);
  const [stats, setStats] = useState<CheckinStats>({ total: 0, waiting: 0, inService: 0, completed: 0, noShow: 0, walkIns: 0 });
  const [phoneSearch, setPhoneSearch] = useState('');
  const [nameSearch, setNameSearch] = useState('');
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInService, setWalkInService] = useState('');
  const [walkInStaff, setWalkInStaff] = useState('');
  const [services, setServices] = useState<Array<{ id: string; name: string }>>([]);
  const [staffList, setStaffList] = useState<Array<{ id: string; name: string }>>([]);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesText, setNotesText] = useState('');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load data
  const loadCheckins = useCallback(async () => {
    try {
      const [todayCheckins, todayStats] = await Promise.all([
        window.electronAPI.checkin.getToday(),
        window.electronAPI.checkin.getStats(),
      ]);
      setCheckins(todayCheckins as unknown as CheckinRow[]);
      setStats(todayStats);
    } catch (e) {
      console.error('[CheckinTab] Failed to load checkins:', e);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    try {
      const data = await window.electronAPI.booksy.getBookings();
      setBookings(data || []);
    } catch (e) {
      console.error('[CheckinTab] Failed to load bookings:', e);
    }
  }, []);

  const loadServices = useCallback(async () => {
    try {
      const cats = await window.electronAPI.pos.categories.getAll();
      const prods = await window.electronAPI.pos.products.getAll();
      const svcList = prods.map((p: any) => ({ id: p.id, name: p.name }));
      setServices(svcList);
      const staff = await window.electronAPI.pos.staff.getAll();
      setStaffList(staff.map((s: any) => ({ id: s.id, name: s.name })));
    } catch (e) {
      console.error('[CheckinTab] Failed to load services/staff:', e);
    }
  }, []);

  useEffect(() => {
    loadCheckins();
    loadBookings();
    loadServices();
    // Poll bookings every 30s
    pollRef.current = setInterval(() => {
      loadBookings();
      loadCheckins();
    }, 30000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [loadCheckins, loadBookings, loadServices]);

  // Filter bookings (only pending/booked)
  const activeBookings = bookings.filter(
    (b) => b.status === 'BOOKED' || b.status === 'PENDING',
  );

  const filteredBookings = nameSearch.trim()
    ? activeBookings.filter((b) => b.customerName.toLowerCase().includes(nameSearch.toLowerCase()))
    : activeBookings;

  // Phone search in bookings
  const phoneFilteredBookings = phoneSearch.trim()
    ? activeBookings.filter((b) => {
        // Search in checkins for matching phone
        return b.customerName.toLowerCase().includes(phoneSearch.toLowerCase());
      })
    : null;

  // Check in a booking
  const handleBookingCheckIn = async (booking: BooksyBookingSummary) => {
    const id = `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await window.electronAPI.checkin.create({
      id,
      customer_name: booking.customerName,
      service_name: booking.serviceName,
      staff_name: booking.staffName,
      booking_id: booking.id.toString(),
      booking_source: 'booksy',
      is_walkin: 0,
    });
    await loadCheckins();
  };

  // Mark booking no-show directly
  const handleBookingNoShow = async (booking: BooksyBookingSummary) => {
    const id = `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await window.electronAPI.checkin.create({
      id,
      customer_name: booking.customerName,
      service_name: booking.serviceName,
      staff_name: booking.staffName,
      booking_id: booking.id.toString(),
      booking_source: 'booksy',
      is_walkin: 0,
    });
    await window.electronAPI.checkin.markNoShow(id);
    await loadCheckins();
  };

  // Walk-in submit
  const handleWalkInSubmit = async () => {
    if (!walkInName.trim()) return;
    const id = `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await window.electronAPI.checkin.create({
      id,
      customer_name: walkInName.trim(),
      customer_phone: walkInPhone.trim() || undefined,
      service_name: walkInService || undefined,
      staff_name: walkInStaff || undefined,
      is_walkin: 1,
    });
    setShowWalkInModal(false);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInService('');
    setWalkInStaff('');
    await loadCheckins();
  };

  // Status actions
  const handleStartService = async (id: string) => {
    await window.electronAPI.checkin.startService(id);
    await loadCheckins();
  };

  const handleComplete = async (id: string) => {
    await window.electronAPI.checkin.complete(id);
    await loadCheckins();
  };

  const handleNoShow = async (id: string) => {
    await window.electronAPI.checkin.markNoShow(id);
    await loadCheckins();
  };

  const handleSaveNotes = async (id: string) => {
    await window.electronAPI.checkin.updateNotes(id, notesText);
    setEditingNotes(null);
    setNotesText('');
    await loadCheckins();
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">
            {t('checkinTab.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('checkinTab.stats')}: {stats.total} {t('checkinTab.total')} | {stats.waiting} {t('checkinTab.waiting')} | {stats.inService} {t('checkinTab.inService')} | {stats.completed} {t('checkinTab.completed')}
          </p>
        </div>
        <button
          onClick={() => setShowWalkInModal(true)}
          className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
        >
          + {t('checkinTab.walkInButton')}
        </button>
      </div>

      {/* Search bar */}
      <div className="flex gap-3 mb-4">
        <input
          type="text"
          value={phoneSearch}
          onChange={(e) => setPhoneSearch(e.target.value)}
          placeholder={t('checkinTab.searchPhone')}
          className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <input
          type="text"
          value={nameSearch}
          onChange={(e) => setNameSearch(e.target.value)}
          placeholder={t('checkinTab.searchName')}
          className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
      </div>

      {/* Two-panel layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Today's Appointments (Booksy) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-700">
              {t('checkinTab.todayQueue')} ({filteredBookings.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[calc(100vh-280px)] overflow-y-auto">
            {filteredBookings.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                {t('checkinTab.noBookings')}
              </div>
            ) : (
              filteredBookings.map((b) => {
                // Check if already checked in
                const alreadyCheckedIn = checkins.some(
                  (c) => c.booking_id === b.id.toString(),
                );
                return (
                  <div key={b.id} className={`px-4 py-3 ${alreadyCheckedIn ? 'opacity-50' : ''}`}>
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-800 truncate">
                          {formatTime(b.from)} {b.customerName}
                        </div>
                        <div className="text-xs text-slate-500 truncate mt-0.5">
                          {b.serviceName} &middot; {b.staffName}
                        </div>
                      </div>
                      {!alreadyCheckedIn && (
                        <div className="flex gap-2 shrink-0 ml-3">
                          <button
                            onClick={() => handleBookingCheckIn(b)}
                            className="px-3 py-1.5 text-xs font-medium bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors"
                          >
                            {t('checkinTab.checkIn')}
                          </button>
                          <button
                            onClick={() => handleBookingNoShow(b)}
                            className="px-3 py-1.5 text-xs font-medium bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                          >
                            {t('checkinTab.noShow')}
                          </button>
                        </div>
                      )}
                      {alreadyCheckedIn && (
                        <span className="text-xs text-emerald-600 font-medium shrink-0 ml-3">
                          {t('checkinTab.checkedIn')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Check-in Log (SQLite) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-700">
              {t('checkinTab.history')} ({checkins.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[calc(100vh-280px)] overflow-y-auto">
            {checkins.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                {t('checkinTab.noCheckins')}
              </div>
            ) : (
              checkins.map((c) => (
                <div key={c.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded-full border ${STATUS_COLORS[c.status] || 'bg-slate-100 text-slate-600'}`}>
                          {c.status === 'waiting' && t('checkinTab.waiting')}
                          {c.status === 'in_service' && t('checkinTab.inService')}
                          {c.status === 'completed' && t('checkinTab.completed')}
                          {c.status === 'no_show' && t('checkinTab.noShow')}
                        </span>
                        {c.is_walkin === 1 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-purple-50 text-purple-600">
                            {t('checkinTab.walkIn')}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-medium text-slate-800 mt-1">
                        {formatTime(c.checked_in_at)} {c.customer_name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.service_name && <span>{c.service_name}</span>}
                        {c.staff_name && <span> &middot; {c.staff_name}</span>}
                        {c.customer_phone && <span> &middot; {c.customer_phone}</span>}
                      </div>
                      {c.notes && (
                        <div className="text-xs text-slate-400 mt-1 italic">{c.notes}</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      {c.status === 'waiting' && (
                        <>
                          <button
                            onClick={() => handleStartService(c.id)}
                            className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            {t('checkinTab.start')}
                          </button>
                          <button
                            onClick={() => handleNoShow(c.id)}
                            className="px-3 py-1 text-xs font-medium bg-red-50 text-red-600 rounded hover:bg-red-100 transition-colors"
                          >
                            {t('checkinTab.noShow')}
                          </button>
                        </>
                      )}
                      {c.status === 'in_service' && (
                        <button
                          onClick={() => handleComplete(c.id)}
                          className="px-3 py-1 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700 transition-colors"
                        >
                          {t('checkinTab.complete')}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setEditingNotes(c.id);
                          setNotesText(c.notes || '');
                        }}
                        className="px-3 py-1 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded transition-colors"
                      >
                        {t('checkinTab.addNotes')}
                      </button>
                    </div>
                  </div>
                  {/* Inline notes editor */}
                  {editingNotes === c.id && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={notesText}
                        onChange={(e) => setNotesText(e.target.value)}
                        placeholder={t('checkinTab.addNotes')}
                        className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-brand-300"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveNotes(c.id);
                          if (e.key === 'Escape') setEditingNotes(null);
                        }}
                      />
                      <button
                        onClick={() => handleSaveNotes(c.id)}
                        className="px-2 py-1 text-xs bg-brand-600 text-white rounded hover:bg-brand-700"
                      >
                        OK
                      </button>
                      <button
                        onClick={() => setEditingNotes(null)}
                        className="px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 rounded"
                      >
                        {t('checkinTab.cancel')}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Walk-in Modal */}
      {showWalkInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              {t('checkinTab.walkInModal.title')}
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">
                  {t('checkinTab.walkInModal.name')} *
                </label>
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">
                  {t('checkinTab.walkInModal.phone')}
                </label>
                <input
                  type="tel"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">
                  {t('checkinTab.walkInModal.service')}
                </label>
                <select
                  value={walkInService}
                  onChange={(e) => setWalkInService(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
                >
                  <option value="">--</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">
                  {t('checkinTab.walkInModal.staff')}
                </label>
                <select
                  value={walkInStaff}
                  onChange={(e) => setWalkInStaff(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
                >
                  <option value="">--</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={handleWalkInSubmit}
                disabled={!walkInName.trim()}
                className="flex-1 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {t('checkinTab.walkInModal.submit')}
              </button>
              <button
                onClick={() => {
                  setShowWalkInModal(false);
                  setWalkInName('');
                  setWalkInPhone('');
                  setWalkInService('');
                  setWalkInStaff('');
                }}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {t('checkinTab.walkInModal.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
