import React, { useState, useEffect, useCallback } from 'react';
import {
  InvoiceRow,
  InvoiceType,
  InvoiceStatus,
  InvoiceListFilter,
  KsefStatus,
} from '../../../shared/types';
import { useTranslation } from '../../i18n/useTranslation';

interface InvoiceListProps {
  onEdit: (id: string) => void;
  onCreate: (type: InvoiceType) => void;
  language: string;
}

type FilterStatus = 'ALL' | InvoiceStatus;
type FilterType = 'ALL' | InvoiceType;

export default function InvoiceList({ onEdit, onCreate, language }: InvoiceListProps) {
  const { t } = useTranslation(language as any);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<FilterType>('ALL');
  const [refreshKey, setRefreshKey] = useState(0);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const filter: InvoiceListFilter = {
        search: search || undefined,
        status: statusFilter !== 'ALL' ? statusFilter as InvoiceStatus : undefined,
        type: typeFilter !== 'ALL' ? typeFilter as InvoiceType : undefined,
        limit: 50,
      };

      const result = await window.electronAPI.invoice.list(filter);
      setInvoices(result);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices, refreshKey]);

  const handleRefresh = () => {
    setRefreshKey(k => k + 1);
  };

  const handlePrint = async (id: string, format: 'thermal' | 'a4') => {
    try {
      if (format === 'thermal') {
        await window.electronAPI.invoice.print(id);
      } else {
        await window.electronAPI.invoice.printA4(id);
      }
    } catch (err: any) {
      alert(`Print error: ${err.message}`);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const result = await window.electronAPI.invoice.duplicate(id);
      if (result.success) {
        handleRefresh();
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleCancel = async (id: string) => {
    const reason = window.prompt(t('invoice.cancelReason'));
    if (!reason) return;

    try {
      const result = await window.electronAPI.invoice.cancel(id, reason);
      if (result.success) {
        handleRefresh();
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      const result = await window.electronAPI.invoice.markPaid(id);
      if (result.success) {
        handleRefresh();
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleSendToKsef = async (id: string) => {
    try {
      const result = await window.electronAPI.invoice.ksef.send(id);
      if (result.success) {
        handleRefresh();
      } else if (result.error) {
        alert(`KSeF Error: ${result.error}`);
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleRetryKsef = async (id: string) => {
    try {
      const result = await window.electronAPI.invoice.ksef.retry(id);
      if (result.success) {
        handleRefresh();
      } else if (result.error) {
        alert(`KSeF Error: ${result.error}`);
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const getStatusBadge = (status: InvoiceStatus) => {
    const styles: Record<InvoiceStatus, string> = {
      DRAFT: 'bg-slate-100 text-slate-700',
      ISSUED: 'bg-blue-100 text-blue-700',
      SENT: 'bg-purple-100 text-purple-700',
      PAID: 'bg-green-100 text-green-700',
      PARTIALLY_PAID: 'bg-amber-100 text-amber-700',
      OVERDUE: 'bg-red-100 text-red-700',
      CANCELLED: 'bg-slate-200 text-slate-500',
    };
    return styles[status] || 'bg-slate-100 text-slate-700';
  };

  const getKsefStatusBadge = (invoice: InvoiceRow) => {
    // Don't show for DRAFT, PROFORMA, CANCELLED
    if (invoice.status === 'DRAFT' || invoice.status === 'CANCELLED' || invoice.type === 'PROFORMA') {
      return <span className="text-xs text-slate-400">—</span>;
    }

    // Has KSeF number = accepted
    if (invoice.ksef_number) {
      return (
        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded flex items-center gap-1" title={invoice.ksef_number}>
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          KSeF
        </span>
      );
    }

    // Check ksef_status
    const status = invoice.ksef_status as KsefStatus | null;

    if (status === 'SENDING') {
      return (
        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          {t('invoice.ksef.sending')}
        </span>
      );
    }

    if (status === 'ERROR') {
      return (
        <span
          className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer"
          title={invoice.ksef_error || t('invoice.ksef.error')}
          onClick={() => handleRetryKsef(invoice.id)}
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {t('invoice.ksef.retry')}
        </span>
      );
    }

    // Not sent yet
    return (
      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
        {t('invoice.ksef.notSent')}
      </span>
    );
  };

  const getTypeName = (type: InvoiceType) => {
    const names: Record<InvoiceType, string> = {
      RECEIPT: t('invoice.type.receipt'),
      VAT: t('invoice.type.vat'),
      PROFORMA: t('invoice.type.proforma'),
      CORRECTION: t('invoice.type.correction'),
      ADVANCE: t('invoice.type.advance'),
    };
    return names[type] || type;
  };

  const formatMoney = (grosze: number) => {
    return (grosze / 100).toLocaleString('pl-PL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="panel p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-800">{t('invoice.invoiceList')}</h2>
        <div className="flex gap-2">
          <button
            onClick={handleRefresh}
            className="p-2 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
            title={t('common.refresh')}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={() => onCreate('VAT')}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {t('invoice.newInvoice')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('invoice.searchPlaceholder')}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as FilterStatus)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
        >
          <option value="ALL">{t('invoice.filter.allStatuses')}</option>
          <option value="DRAFT">{t('invoice.status.draft')}</option>
          <option value="ISSUED">{t('invoice.status.issued')}</option>
          <option value="PAID">{t('invoice.status.paid')}</option>
          <option value="CANCELLED">{t('invoice.status.cancelled')}</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as FilterType)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-300 focus:border-brand-400 outline-none"
        >
          <option value="ALL">{t('invoice.filter.allTypes')}</option>
          <option value="RECEIPT">{t('invoice.type.receipt')}</option>
          <option value="VAT">{t('invoice.type.vat')}</option>
          <option value="PROFORMA">{t('invoice.type.proforma')}</option>
          <option value="CORRECTION">{t('invoice.type.correction')}</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
        </div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-slate-500">
          <svg className="w-12 h-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p>{t('invoice.noInvoices')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-slate-200">
                <th className="py-3 px-2 font-medium text-slate-600">{t('invoice.number')}</th>
                <th className="py-3 px-2 font-medium text-slate-600">{t('invoice.date')}</th>
                <th className="py-3 px-2 font-medium text-slate-600">{t('invoice.customer')}</th>
                <th className="py-3 px-2 font-medium text-slate-600">{t('invoice.type')}</th>
                <th className="py-3 px-2 font-medium text-slate-600 text-right">{t('invoice.total')}</th>
                <th className="py-3 px-2 font-medium text-slate-600">{t('invoice.status')}</th>
                <th className="py-3 px-2 font-medium text-slate-600">KSeF</th>
                <th className="py-3 px-2 font-medium text-slate-600"></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 px-2">
                    <span className="font-mono text-slate-800">{invoice.invoice_number}</span>
                  </td>
                  <td className="py-3 px-2 text-slate-600">{invoice.issue_date}</td>
                  <td className="py-3 px-2">
                    <div className="text-slate-800">{invoice.customer_name}</div>
                    {invoice.customer_nip && (
                      <div className="text-xs text-slate-500">NIP: {invoice.customer_nip}</div>
                    )}
                  </td>
                  <td className="py-3 px-2">
                    <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {getTypeName(invoice.type as InvoiceType)}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-right font-medium text-slate-800">
                    {formatMoney(invoice.total_gross)} PLN
                  </td>
                  <td className="py-3 px-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${getStatusBadge(invoice.status as InvoiceStatus)}`}>
                      {t(`invoice.status.${invoice.status.toLowerCase()}`)}
                    </span>
                  </td>
                  <td className="py-3 px-2">
                    {getKsefStatusBadge(invoice)}
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-1">
                      {invoice.status === 'DRAFT' && (
                        <button
                          onClick={() => onEdit(invoice.id)}
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                          title={t('common.edit')}
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={() => handlePrint(invoice.id, 'thermal')}
                        className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                        title={t('invoice.printThermal')}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handlePrint(invoice.id, 'a4')}
                        className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                        title={t('invoice.printA4')}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDuplicate(invoice.id)}
                        className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                        title={t('invoice.duplicate')}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                      {/* KSeF Send Button - show only for non-draft, non-proforma invoices without KSeF number */}
                      {invoice.status !== 'DRAFT' &&
                       invoice.status !== 'CANCELLED' &&
                       invoice.type !== 'PROFORMA' &&
                       !invoice.ksef_number &&
                       invoice.ksef_status !== 'SENDING' && (
                        <button
                          onClick={() => handleSendToKsef(invoice.id)}
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded"
                          title={t('invoice.ksef.sendToKsef')}
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                        </button>
                      )}
                      {['ISSUED', 'PARTIALLY_PAID'].includes(invoice.status) && (
                        <button
                          onClick={() => handleMarkPaid(invoice.id)}
                          className="p-1.5 text-slate-500 hover:text-green-600 hover:bg-green-50 rounded"
                          title={t('invoice.markPaid')}
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </button>
                      )}
                      {invoice.status !== 'CANCELLED' && invoice.status !== 'PAID' && (
                        <button
                          onClick={() => handleCancel(invoice.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title={t('invoice.cancel')}
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
