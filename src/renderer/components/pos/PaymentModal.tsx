import React, { useState, useEffect, useRef } from 'react';
import type { CartState, PosAction } from '../../hooks/usePosStore';

interface PaymentModalProps {
  cart: CartState;
  dispatch: (action: PosAction) => void;
  onClose: () => void;
  onComplete?: () => void;
  t: (key: string) => string;
  shiftId: string | null;
  staffId: string | null;
  staffName: string | null;
  extraOrderFields?: Record<string, any>;
}

type PaymentMethod = 'CASH' | 'CARD' | 'BLIK' | 'TRANSFER' | 'INVOICE';

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000, 20000]; // grosze

export default function PaymentModal({ cart, dispatch, onClose, onComplete, t, shiftId, staffId, staffName, extraOrderFields }: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashAmount, setCashAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardStatus, setCardStatus] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const tip = extraOrderFields?.tip ?? 0;
  const grandTotal = cart.total + tip;
  const totalZl = grandTotal / 100;
  const parsedCash = parseFloat(cashAmount || '0');
  const cashAmountGrosze = Number.isFinite(parsedCash) ? Math.round(parsedCash * 100) : 0;
  const changeGrosze = method === 'CASH' ? Math.max(0, cashAmountGrosze - grandTotal) : 0;

  const isB2B = extraOrderFields?.mode === 'b2b';
  const canPayInvoice = extraOrderFields?.canPayInvoice ?? false;
  const hasCustomer = !!extraOrderFields?.customer_id;

  const paymentMethods: { id: PaymentMethod; labelKey: string; icon: string; disabled?: boolean }[] = [
    { id: 'CASH', labelKey: 'pos.payment.cash', icon: '$' },
    { id: 'CARD', labelKey: 'pos.payment.card', icon: 'CARD' },
    { id: 'BLIK', labelKey: 'pos.payment.blik', icon: 'BLIK' },
    { id: 'TRANSFER', labelKey: 'pos.payment.transfer', icon: 'BANK' },
    ...(isB2B && hasCustomer ? [{ id: 'INVOICE' as PaymentMethod, labelKey: 'pos.payment.invoice', icon: 'INV', disabled: !canPayInvoice }] : []),
  ];

  // Auto-switch away from disabled INVOICE
  useEffect(() => {
    if (method === 'INVOICE' && !canPayInvoice) {
      setMethod('CASH');
    }
  }, [canPayInvoice, method]);

  useEffect(() => {
    if (method === 'CASH') {
      inputRef.current?.focus();
    }
  }, [method]);

  // Escape to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, saving]);

  // Listen for Elavon status updates
  useEffect(() => {
    if (method !== 'CARD') return;
    const unsub = window.electronAPI.pos.payment.onElavonStatus((data: any) => {
      setCardStatus(data.status);
    });
    return unsub;
  }, [method]);

  const saveOrderAndFinish = async (orderId: string, paymentAmount: number) => {
    const order = {
      id: orderId,
      order_number: null as string | null,
      status: 'COMPLETED',
      subtotal: cart.subtotal,
      discount: cart.discount,
      tax: cart.tax,
      total: cart.total,
      payment_method: method,
      payment_amount: paymentAmount,
      change_amount: method === 'CASH' ? changeGrosze : 0,
      staff_id: staffId,
      staff_name: staffName,
      customer_id: extraOrderFields?.customer_id ?? null,
      customer_name: extraOrderFields?.customer_name ?? null,
      customer_nip: extraOrderFields?.customer_nip ?? null,
      shift_id: shiftId,
      source: 'POS',
      table_id: extraOrderFields?.table_id ?? null,
      covers: extraOrderFields?.covers ?? null,
      order_type: extraOrderFields?.order_type ?? 'standard',
      tip: extraOrderFields?.tip ?? 0,
      mode: extraOrderFields?.mode ?? 'retail',
      synced: 0,
      backend_id: null,
      created_at: new Date().toISOString(),
      synced_at: null,
    };

    const items = cart.items.map((item) => ({
      id: crypto.randomUUID(),
      order_id: orderId,
      variant_id: item.variantId,
      name: item.name,
      sku: item.sku,
      price: item.price,
      quantity: item.quantity,
      total: item.total,
      vat_rate: item.vatRate ?? 23,
      staff_id: item.staffId ?? null,
      staff_name: item.staffName ?? null,
      notes: item.notes ?? null,
      course: item.course ?? null,
    }));

    const result = await window.electronAPI.pos.orders.create(order, items);
    if (result && !result.success) {
      throw new Error(result.error || 'Failed to save order');
    }

    // Print receipt + open drawer for cash
    if (method === 'CASH') {
      window.electronAPI.pos.payment.printReceipt(orderId);
      window.electronAPI.pos.payment.openCashDrawer();
    } else {
      window.electronAPI.pos.payment.printReceipt(orderId);
    }

    // B2B: increase customer debt when paying by invoice
    if (method === 'INVOICE' && extraOrderFields?.customer_id) {
      try {
        await window.electronAPI.pos.customers.increaseDebt(extraOrderFields.customer_id, cart.total);
      } catch (err) {
        console.warn('[PaymentModal] Failed to increase customer debt:', err);
      }
    }

    // Show thank you on customer display, then clear cart
    dispatch({
      type: 'display/setMode',
      payload: { mode: 'thankyou', lastOrderTotal: cart.total },
    });
    dispatch({ type: 'cart/clear' });
    if (onComplete) {
      onComplete();
    } else {
      onClose();
    }
  };

  const handleComplete = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);

    try {
      const orderId = crypto.randomUUID();

      if (method === 'CARD') {
        // Card payment via Elavon terminal
        setCardStatus(t('pos.payment.cardWaiting'));
        const result = await window.electronAPI.pos.payment.cardPayment({
          amount: grandTotal,
          orderId,
        });

        if (!result.success) {
          setError(result.error || t('pos.payment.cardFailed'));
          setSaving(false);
          setCardStatus(null);
          return;
        }

        setCardStatus(t('pos.payment.cardSuccess'));
        await saveOrderAndFinish(orderId, grandTotal);
      } else {
        // Cash / BLIK / Transfer / Invoice
        const paymentAmount = method === 'CASH' ? cashAmountGrosze : grandTotal;
        await saveOrderAndFinish(orderId, paymentAmount);
      }
    } catch (err) {
      console.error('[PaymentModal] Failed to complete payment:', err);
      setError(t('pos.payment.error'));
    } finally {
      setSaving(false);
      setCardStatus(null);
    }
  };

  const canComplete =
    !saving && (method !== 'CASH' || cashAmountGrosze >= grandTotal);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={saving ? undefined : onClose}>
      <div
        className="bg-slate-800 rounded-xl w-full max-w-md mx-4 shadow-2xl border border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">{t('pos.payment')}</h2>
          <button onClick={onClose} disabled={saving} className="text-slate-400 hover:text-white disabled:opacity-30">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Total */}
          <div className="text-center py-2">
            <p className="text-sm text-slate-400">{t('pos.cart.total')}</p>
            <p className="text-3xl font-bold text-white">{totalZl.toFixed(2)} {t('pos.currency')}</p>
          </div>

          {/* Payment method */}
          <div className="grid grid-cols-4 gap-2">
            {paymentMethods.map((pm) => (
              <button
                key={pm.id}
                onClick={() => !pm.disabled && setMethod(pm.id)}
                disabled={saving || pm.disabled}
                className={`py-2 rounded-lg text-center transition-colors ${
                  method === pm.id
                    ? 'bg-purple-600 text-white'
                    : pm.disabled
                      ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                } disabled:opacity-50`}
              >
                <span className="text-lg">{pm.icon}</span>
                <p className="text-xs mt-0.5">{t(pm.labelKey)}</p>
              </button>
            ))}
          </div>

          {/* Cash input */}
          {method === 'CASH' && (
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">{t('pos.payment.received')}</label>
                <input
                  ref={inputRef}
                  type="number"
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder={totalZl.toFixed(2)}
                  step="0.01"
                  min="0"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-lg text-white text-right focus:outline-none focus:border-purple-500"
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setCashAmount(totalZl.toFixed(2))}
                  className="px-3 py-1.5 text-xs bg-purple-600/20 text-purple-400 rounded-lg hover:bg-purple-600/30"
                >
                  {t('pos.payment.exact')}
                </button>
                {QUICK_AMOUNTS.filter((a) => a >= grandTotal).slice(0, 3).map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setCashAmount((amount / 100).toFixed(2))}
                    className="px-3 py-1.5 text-xs bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600"
                  >
                    {(amount / 100).toFixed(0)} {t('pos.currency')}
                  </button>
                ))}
              </div>
              {cashAmountGrosze > 0 && cashAmountGrosze >= grandTotal && (
                <div className="flex justify-between text-lg font-semibold">
                  <span className="text-slate-400">{t('pos.payment.change')}</span>
                  <span className="text-green-400">{(changeGrosze / 100).toFixed(2)} {t('pos.currency')}</span>
                </div>
              )}
            </div>
          )}

          {/* Card status */}
          {method === 'CARD' && cardStatus && (
            <div className="text-center py-3">
              <div className="inline-block animate-pulse">
                <p className="text-sm text-purple-400">{cardStatus}</p>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-700 space-y-2">
          {error && (
            <p className="text-xs text-red-400 text-center">{error}</p>
          )}
          <button
            onClick={handleComplete}
            disabled={!canComplete}
            className="w-full py-3 rounded-lg font-semibold text-white bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? t('pos.payment.saving') : t('pos.payment.complete')}
          </button>
        </div>
      </div>
    </div>
  );
}
