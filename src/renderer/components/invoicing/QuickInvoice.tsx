import React, { useState, useRef, useEffect } from 'react';
import {
  InvoiceType,
  InvoicePaymentMethod,
  SellerSettingsRow,
  InvoiceCreateDTO,
  InvoiceItemCreateDTO,
  InvoiceCustomerRow,
} from '../../../shared/types';
import CustomerPicker from './CustomerPicker';
import { useTranslation } from '../../i18n/useTranslation';

interface QuickInvoiceProps {
  sellerSettings: SellerSettingsRow;
  language: string;
}

export default function QuickInvoice({ sellerSettings, language }: QuickInvoiceProps) {
  const { t } = useTranslation(language as any);
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('RECEIPT');
  const [customer, setCustomer] = useState<InvoiceCustomerRow | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerNip, setCustomerNip] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [priceNet, setPriceNet] = useState('');
  const [vatRate, setVatRate] = useState(23);
  const [paymentMethod, setPaymentMethod] = useState<InvoicePaymentMethod>('CASH');
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const itemNameRef = useRef<HTMLInputElement>(null);

  // Focus on item name when component mounts
  useEffect(() => {
    itemNameRef.current?.focus();
  }, []);

  // Calculate totals
  const qty = parseFloat(quantity) || 0;
  const netPrice = Math.round((parseFloat(priceNet) || 0) * 100); // Convert to grosze
  const itemNetTotal = Math.round(netPrice * qty);
  const itemVat = vatRate >= 0 ? Math.round(itemNetTotal * vatRate / 100) : 0;
  const itemGrossTotal = itemNetTotal + itemVat;

  const resetForm = () => {
    setItemName('');
    setQuantity('1');
    setPriceNet('');
    setSuccess(null);
    itemNameRef.current?.focus();
  };

  const handleSubmit = async (printFormat: 'thermal' | 'a4' | 'save') => {
    if (!itemName.trim()) {
      setError(t('invoice.error.itemNameRequired'));
      return;
    }
    if (!priceNet || parseFloat(priceNet) <= 0) {
      setError(t('invoice.error.priceRequired'));
      return;
    }

    // For VAT invoices, require customer NIP
    if (invoiceType === 'VAT' && !customerNip) {
      setError(t('invoice.error.nipRequired'));
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const today = new Date().toISOString().split('T')[0];
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (sellerSettings.default_payment_term_days || 14));

      const item: InvoiceItemCreateDTO = {
        name: itemName,
        quantity: qty * 1000, // Store as x1000
        unit_price_net: netPrice,
        vat_rate: vatRate,
      };

      const data: InvoiceCreateDTO = {
        type: invoiceType,
        customer_id: customer?.id,
        customer_name: customer?.name || customerName || (invoiceType === 'RECEIPT' ? 'Klient detaliczny' : ''),
        customer_nip: customerNip || undefined,
        customer_address: customer ? `${customer.street || ''}, ${customer.postal_code || ''} ${customer.city || ''}`.trim() : undefined,
        issue_date: today,
        sale_date: today,
        due_date: paymentMethod === 'BANK_TRANSFER' ? dueDate.toISOString().split('T')[0] : undefined,
        payment_method: paymentMethod,
        items: [item],
      };

      // Create invoice
      const result = await window.electronAPI.invoice.create(data);
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to create invoice');
      }

      const createdInvoice = result.data;

      // Issue immediately for non-drafts
      const issueResult = await window.electronAPI.invoice.issue(createdInvoice.id);
      if (!issueResult.success) {
        throw new Error(issueResult.error);
      }

      // Print if requested
      if (printFormat !== 'save') {
        setPrinting(true);
        try {
          if (printFormat === 'thermal') {
            const printResult = await window.electronAPI.invoice.print(createdInvoice.id);
            if (!printResult.success) {
              throw new Error(printResult.error);
            }
          } else {
            const printResult = await window.electronAPI.invoice.printA4(createdInvoice.id);
            if (!printResult.success) {
              throw new Error(printResult.error);
            }
          }
        } finally {
          setPrinting(false);
        }
      }

      // If cash payment, mark as paid
      if (paymentMethod === 'CASH') {
        await window.electronAPI.invoice.markPaid(createdInvoice.id);
      }

      setSuccess(`${t('invoice.created')}: ${createdInvoice.invoice_number}`);
      resetForm();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCustomerSelect = (c: InvoiceCustomerRow | null) => {
    setCustomer(c);
    if (c) {
      setCustomerName(c.name);
      setCustomerNip(c.nip || '');
    }
  };

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-800">{t('invoice.quickInvoice')}</h2>
        <select
          value={invoiceType}
          onChange={(e) => setInvoiceType(e.target.value as InvoiceType)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
        >
          <option value="RECEIPT">{t('invoice.type.receipt')}</option>
          <option value="VAT">{t('invoice.type.vat')}</option>
          <option value="PROFORMA">{t('invoice.type.proforma')}</option>
        </select>
      </div>

      {/* Error/Success messages */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 rounded-lg mb-4">
          <svg className="w-4 h-4 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm text-red-700">{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg mb-4">
          <svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-sm text-green-700">{success}</span>
        </div>
      )}

      <div className="space-y-4">
        {/* Customer */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">
              {t('invoice.customer')}
            </label>
            <CustomerPicker
              value={customer}
              onChange={handleCustomerSelect}
              language={language}
            />
          </div>
          {invoiceType !== 'RECEIPT' && (
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                NIP
              </label>
              <input
                type="text"
                value={customerNip}
                onChange={(e) => setCustomerNip(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                placeholder="1234567890"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none font-mono"
              />
            </div>
          )}
        </div>

        {/* Item */}
        <div className="p-4 bg-slate-50 rounded-lg space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">
              {t('invoice.itemName')}
            </label>
            <input
              ref={itemNameRef}
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={t('invoice.itemNamePlaceholder')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('invoice.quantity')}
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="0.01"
                step="0.01"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none text-right"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('invoice.priceNet')} (PLN)
              </label>
              <input
                type="number"
                value={priceNet}
                onChange={(e) => setPriceNet(e.target.value)}
                min="0.01"
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none text-right"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                VAT
              </label>
              <select
                value={vatRate}
                onChange={(e) => setVatRate(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
              >
                <option value={23}>23%</option>
                <option value={8}>8%</option>
                <option value={5}>5%</option>
                <option value={0}>0%</option>
                <option value={-1}>ZW</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {t('invoice.payment')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as InvoicePaymentMethod)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
              >
                <option value="CASH">{t('invoice.payment.cash')}</option>
                <option value="CARD">{t('invoice.payment.card')}</option>
                <option value="BANK_TRANSFER">{t('invoice.payment.transfer')}</option>
                <option value="BLIK">BLIK</option>
              </select>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="p-4 bg-slate-100 rounded-lg">
          <div className="flex justify-between text-sm text-slate-600 mb-1">
            <span>{t('invoice.netTotal')}:</span>
            <span>{(itemNetTotal / 100).toFixed(2)} PLN</span>
          </div>
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>VAT {vatRate >= 0 ? `${vatRate}%` : 'ZW'}:</span>
            <span>{(itemVat / 100).toFixed(2)} PLN</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-slate-800 pt-2 border-t border-slate-300">
            <span>{t('invoice.total')}:</span>
            <span>{(itemGrossTotal / 100).toFixed(2)} PLN</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={() => handleSubmit('thermal')}
            disabled={saving || printing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {printing ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
            )}
            {t('invoice.printThermal')}
          </button>
          <button
            onClick={() => handleSubmit('a4')}
            disabled={saving || printing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-600 text-white rounded-lg font-medium hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {t('invoice.printA4')}
          </button>
          <button
            onClick={() => handleSubmit('save')}
            disabled={saving}
            className="px-4 py-3 bg-white border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-slate-600"></div>
            ) : (
              t('common.save')
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
