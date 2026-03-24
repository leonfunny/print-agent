import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { Product, Category } from '../../../../hooks/usePosDb';
import type { PosState, PosAction } from '../../../../hooks/usePosStore';
import type { BooksyBookingSummary } from '@shared/types';
import CategoryTabs from '../../CategoryTabs';
import SearchBar from '../../SearchBar';
import ProductGrid from '../../ProductGrid';
import Cart from '../../Cart';
import PaymentModal from '../../PaymentModal';
import StaffPicker from './StaffPicker';

interface StaffMember {
  id: string;
  name: string;
  commission_rate: number;
  is_active: number;
}

interface CustomerRequest {
  id: string;
  serviceName: string;
  timestamp: number;
}

interface CheckInNotification {
  id: string;
  customerName: string;
  serviceName?: string;
  staffName?: string;
  bookingTime?: string;
  isWalkIn: boolean;
  timestamp: number;
}

interface SalonTemplateProps {
  state: PosState;
  dispatch: (action: PosAction) => void;
  t: (key: string) => string;
  session: PosState['session'];
}

const BOOKING_STATUS_COLORS: Record<string, string> = {
  BOOKED: 'bg-blue-500',
  CHECKED_IN: 'bg-green-500',
  IN_SERVICE: 'bg-orange-500',
  COMPLETED: 'bg-slate-500',
  PENDING: 'bg-yellow-500',
  CANCELLED: 'bg-red-500',
};

const TIP_PERCENTAGES = [0, 10, 15, 20];

export default function SalonTemplate({ state, dispatch, t, session }: SalonTemplateProps) {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'walkin' | 'bookings'>('walkin');
  const [bookings, setBookings] = useState<BooksyBookingSummary[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BooksyBookingSummary | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [showTipInput, setShowTipInput] = useState(false);
  const [tipValue, setTipValue] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerRequests, setCustomerRequests] = useState<CustomerRequest[]>([]);
  const [checkInNotifications, setCheckInNotifications] = useState<CheckInNotification[]>([]);

  const cart = state.cart;
  const tip = state.tip ?? 0;

  // Listen for customer service requests from display
  const requestTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const unsub = window.electronAPI?.pos?.onCustomerRequest?.((data: { id: string; serviceName: string }) => {
      setCustomerRequests((prev) => [...prev, { ...data, timestamp: Date.now() }]);
      // Auto-dismiss after 15s
      const timer = setTimeout(() => {
        setCustomerRequests((prev) => prev.filter((r) => r.id !== data.id));
        requestTimersRef.current.delete(timer);
      }, 15000);
      requestTimersRef.current.add(timer);
    });
    return () => {
      unsub?.();
      requestTimersRef.current.forEach(clearTimeout);
      requestTimersRef.current.clear();
    };
  }, []);

  // Listen for customer check-in from display
  const checkinTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const unsub = window.electronAPI?.pos?.onCustomerCheckIn?.((data: any) => {
      const notif: CheckInNotification = {
        id: `checkin-${Date.now()}`,
        customerName: data.customerName,
        serviceName: data.serviceName,
        staffName: data.staffName,
        bookingTime: data.bookingTime,
        isWalkIn: data.isWalkIn,
        timestamp: Date.now(),
      };
      setCheckInNotifications((prev) => [...prev, notif]);
      // Auto-dismiss after 30s
      const timer = setTimeout(() => {
        setCheckInNotifications((prev) => prev.filter((n) => n.id !== notif.id));
        checkinTimersRef.current.delete(timer);
      }, 30000);
      checkinTimersRef.current.add(timer);
    });
    return () => {
      unsub?.();
      checkinTimersRef.current.forEach(clearTimeout);
      checkinTimersRef.current.clear();
    };
  }, []);

  const bookingStaff = useMemo(() => {
    if (!selectedBooking) return null;
    const target = selectedBooking.staffName?.toLowerCase();
    if (!target) return null;
    return staffList.find((s) => s.name.toLowerCase() === target) || null;
  }, [selectedBooking, staffList]);

  // Load staff
  useEffect(() => {
    window.electronAPI.pos.staff.getAll().then(setStaffList);
  }, []);

  // Load bookings (Booksy)
  useEffect(() => {
    setBookingsLoading(true);
    window.electronAPI.booksy.getBookings()
      .then((data: BooksyBookingSummary[]) => setBookings(data || []))
      .catch((err: any) => {
        console.error('[SalonTemplate] Failed to load bookings:', err);
        setBookings([]);
      })
      .finally(() => setBookingsLoading(false));
  }, []);

  // Load categories + products
  useEffect(() => {
    window.electronAPI.pos.categories.getAll().then(setCategories);
  }, []);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let result: Product[];
      if (searchQuery) {
        result = await window.electronAPI.pos.products.search(searchQuery);
        if (activeCategoryId) result = result.filter((p) => p.category_id === activeCategoryId);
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
    return () => { cancelled = true; if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [activeCategoryId, searchQuery]);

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
        staffId: bookingStaff?.id,
        staffName: bookingStaff?.name,
      },
    });
  }, [dispatch, bookingStaff]);

  const handleBarcodeScanned = useCallback(async (barcode: string) => {
    const product = await window.electronAPI.pos.products.getByBarcode(barcode);
    if (product) {
      handleAddProduct(product);
    }
  }, [handleAddProduct]);

  const handleStaffAssign = useCallback((itemId: string, staffId: string, staffName: string) => {
    dispatch({ type: 'cart/setItemStaff', payload: { id: itemId, staffId, staffName } });
  }, [dispatch]);

  const handleAddTip = useCallback(() => {
    const amount = Math.round(parseFloat(tipValue) * 100);
    if (amount > 0) {
      dispatch({ type: 'tip/set', payload: { amount } });
      setShowTipInput(false);
      setTipValue('');
    }
  }, [tipValue, dispatch]);

  const formatTime = (iso: string) => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Services + Products */}
        <div className="flex-1 flex flex-col p-3 gap-3 overflow-hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('walkin')}
              className={`px-3 py-1.5 text-xs rounded ${activeTab === 'walkin'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t('pos.salon.walkIn') || 'Walk-in'}
            </button>
            <button
              onClick={() => setActiveTab('bookings')}
              className={`px-3 py-1.5 text-xs rounded ${activeTab === 'bookings'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t('pos.salon.bookings') || 'Bookings'}
            </button>
            {selectedBooking && (
              <span className="ml-auto text-xs text-emerald-400">
                {t('pos.salon.bookingSelected') || 'Booking selected'}
              </span>
            )}
          </div>

          {activeTab === 'bookings' ? (
            <div className="flex-1 overflow-y-auto border border-slate-800 rounded-lg">
              {bookingsLoading ? (
                <div className="p-4 text-sm text-slate-500">{t('pos.loading') || 'Loading...'}</div>
              ) : bookings.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">{t('pos.salon.noBookings') || 'No bookings found'}</div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {bookings.map((b) => (
                    <div key={b.id} className="p-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{b.customerName}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {b.serviceName}  -  {b.staffName}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5">
                          {formatTime(b.from)} - {formatTime(b.till)}
                          <span className={`inline-block w-1.5 h-1.5 rounded-full ${BOOKING_STATUS_COLORS[b.status] || 'bg-slate-500'}`} />
                          <span className="capitalize">{b.status?.toLowerCase().replace('_', ' ')}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedBooking(b);
                          setActiveTab('walkin');
                        }}
                        className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-200 hover:bg-slate-600"
                      >
                        {t('pos.salon.useBooking') || 'Use'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {selectedBooking && (
                <div className="p-2 border border-emerald-700/40 bg-emerald-900/20 rounded-lg flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-emerald-300">{t('pos.salon.booking') || 'Booking'}</div>
                    <div className="text-sm text-white truncate">{selectedBooking.customerName}  -  {selectedBooking.serviceName}</div>
                    <div className="text-xs text-emerald-400">
                      {formatTime(selectedBooking.from)} - {formatTime(selectedBooking.till)}  -  {selectedBooking.staffName}
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedBooking(null)}
                    className="text-xs text-emerald-200 hover:text-white"
                  >
                    {t('pos.clear') || 'Clear'}
                  </button>
                </div>
              )}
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
              <ProductGrid products={products} onAddProduct={handleAddProduct} t={t} />
            </>
          )}
        </div>

        {/* Right: Cart sidebar */}
        <div className="w-80 xl:w-96 border-l border-slate-700 flex flex-col bg-slate-850 shrink-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-3 border-b border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {activeTab === 'bookings' ? (t('pos.salon.bookings') || 'Bookings') : (t('pos.salon.walkIn') || 'Walk-in')}
                </span>
                {selectedBooking && (
                  <span className="text-[11px] text-emerald-300 truncate">
                    {selectedBooking.customerName}
                  </span>
                )}
              </div>
            </div>
            {/* Cart items with staff picker */}
            {cart.items.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-sm">{t('pos.cart.empty')}</div>
            ) : (
              <div className="divide-y divide-slate-700/50">
                {cart.items.map((item) => (
                  <div key={item.id} className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{item.name}</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {(item.price / 100).toFixed(2)} {t('pos.currency')} x {item.quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-2">
                        <span className="text-sm font-semibold">{(item.total / 100).toFixed(2)} {t('pos.currency')}</span>
                        <button
                          onClick={() => dispatch({ type: 'cart/removeItem', payload: { id: item.id } })}
                          className="text-red-400 hover:text-red-300 text-xs"
                        >
                          x
                        </button>
                      </div>
                    </div>
                    <StaffPicker
                      staffList={staffList}
                      selectedStaffId={item.staffId || null}
                      onSelect={(staffId, staffName) => handleStaffAssign(item.id, staffId, staffName)}
                      t={t}
                    />
                    {(() => {
                      const staff = staffList.find((s) => s.id === item.staffId);
                      if (!staff || !staff.commission_rate) return null;
                      const commission = Math.round(item.total * staff.commission_rate / 10000);
                      return (
                        <div className="mt-1 text-xs text-slate-500">
                          {(t('pos.salon.commission') || 'Commission')}: {(commission / 100).toFixed(2)} {t('pos.currency')}
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totals + Tip */}
          <div className="border-t border-slate-700 p-3 space-y-2 shrink-0">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">{t('pos.cart.subtotal')}</span>
              <span>{(cart.subtotal / 100).toFixed(2)} {t('pos.currency')}</span>
            </div>
            {tip > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-green-400">{t('pos.salon.tip')}</span>
                <span className="text-green-400">{(tip / 100).toFixed(2)} {t('pos.currency')}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold">
              <span>{t('pos.cart.total')}</span>
              <span>{((cart.total + tip) / 100).toFixed(2)} {t('pos.currency')}</span>
            </div>
          </div>

          {/* Customer check-in notifications */}
          {checkInNotifications.length > 0 && (
            <div className="border-t border-slate-700 p-2 space-y-1.5 shrink-0">
              {checkInNotifications.map((notif) => (
                <div key={notif.id} className="flex items-center gap-2 p-2.5 bg-blue-900/30 border border-blue-700/40 rounded-lg animate-fadeIn">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs text-blue-200 font-medium">
                      {notif.isWalkIn
                        ? `${t('checkin.walkinArrived') || 'Walk-in arrived'}: ${notif.customerName}`
                        : `${notif.customerName} ${t('checkin.imHere') || "checked in"}`}
                    </span>
                    {notif.serviceName && (
                      <span className="text-xs text-blue-300/70 ml-1.5">
                        &middot; {notif.serviceName}
                      </span>
                    )}
                    {notif.staffName && (
                      <span className="text-xs text-blue-300/60 ml-1">
                        &middot; {notif.staffName}
                      </span>
                    )}
                    {notif.bookingTime && (
                      <span className="text-xs text-blue-300/50 ml-1">
                        &middot; {notif.bookingTime}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setCheckInNotifications((prev) => prev.filter((n) => n.id !== notif.id))}
                    className="text-xs text-blue-400 hover:text-blue-200 shrink-0"
                  >
                    &#10005;
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Customer request notifications */}
          {customerRequests.length > 0 && (
            <div className="border-t border-slate-700 p-2 space-y-1.5 shrink-0">
              {customerRequests.map((req) => (
                <div key={req.id} className="flex items-center gap-2 p-2 bg-amber-900/30 border border-amber-700/40 rounded-lg animate-fadeIn">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  <span className="flex-1 text-xs text-amber-200 truncate">
                    {t('pos.salon.customerRequested') || 'Customer requested'}: {req.serviceName}
                  </span>
                  <button
                    onClick={() => setCustomerRequests((prev) => prev.filter((r) => r.id !== req.id))}
                    className="text-xs text-amber-400 hover:text-amber-200"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="border-t border-slate-700 p-2 flex gap-2 shrink-0">
            <button
              onClick={() => setShowTipInput(!showTipInput)}
              className={`px-3 py-2 text-xs rounded ${
                showTipInput ? 'bg-green-700 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {t('pos.salon.addTip')}
            </button>
            <button
              onClick={() => cart.items.length > 0 && setShowPayment(true)}
              disabled={cart.items.length === 0}
              className="flex-1 py-2 bg-purple-600 text-white rounded font-semibold text-sm hover:bg-purple-500 disabled:opacity-40 disabled:hover:bg-purple-600"
            >
              {t('pos.pay')} {cart.items.length > 0 ? `${((cart.total + tip) / 100).toFixed(2)} ${t('pos.currency')}` : ''}
            </button>
          </div>

          {/* Tip input with quick percentages */}
          {showTipInput && (
            <div className="border-t border-slate-700 p-2 space-y-2">
              <div className="flex gap-1.5">
                {TIP_PERCENTAGES.map((pct) => {
                  const tipAmount = Math.round(cart.subtotal * pct / 100);
                  const isActive = tip === tipAmount && pct > 0;
                  return (
                    <button
                      key={pct}
                      onClick={() => dispatch({ type: 'tip/set', payload: { amount: tipAmount } })}
                      className={`flex-1 py-1.5 rounded text-center ${
                        isActive
                          ? 'bg-green-600 text-white'
                          : pct === 0
                            ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                      }`}
                    >
                      <span className="text-xs font-medium">{pct}%</span>
                      {pct > 0 && (
                        <span className="block text-[10px] opacity-60">{(tipAmount / 100).toFixed(0)} PLN</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={tipValue}
                  onChange={(e) => setTipValue(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                />
                <button
                  onClick={handleAddTip}
                  className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-500"
                >
                  {t('pos.ok')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showPayment && (
        <PaymentModal
          cart={cart}
          dispatch={dispatch}
          onClose={() => setShowPayment(false)}
          t={t}
          shiftId={session.shiftId}
          staffId={session.staffId}
          staffName={session.staffName}
          extraOrderFields={{
            tip: tip,
            mode: 'salon',
          }}
        />
      )}
    </>
  );
}
