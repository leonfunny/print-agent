import React, { useState, useEffect, useCallback } from 'react';
import {
  InvoiceRow,
  InvoiceType,
  InvoiceStatus,
  InvoiceListFilter,
  SellerSettingsRow,
  VatSummaryEntry,
} from '../../../shared/types';
import InvoiceList from './InvoiceList';
import InvoiceForm from './InvoiceForm';
import QuickInvoice from './QuickInvoice';
import SellerSettings from './SellerSettings';
import CustomerManagement from './CustomerManagement';
import { useTranslation } from '../../i18n/useTranslation';

type SubTab = 'quick' | 'list' | 'customers' | 'settings';

interface InvoicingTabProps {
  language: string;
}

export default function InvoicingTab({ language }: InvoicingTabProps) {
  const { t } = useTranslation(language as any);
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('quick');
  const [sellerSettings, setSellerSettings] = useState<SellerSettingsRow | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [formType, setFormType] = useState<InvoiceType>('RECEIPT');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load seller settings on mount
  useEffect(() => {
    loadSellerSettings();
  }, []);

  const loadSellerSettings = async () => {
    try {
      const result = await window.electronAPI.invoice.seller.get();
      if (result.success) {
        setSellerSettings(result.data);
      }
      setLoading(false);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleCreateInvoice = (type: InvoiceType) => {
    setFormType(type);
    setFormMode('create');
    setSelectedInvoice(null);
    setShowForm(true);
  };

  const handleEditInvoice = (id: string) => {
    setSelectedInvoice(id);
    setFormMode('edit');
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setSelectedInvoice(null);
  };

  const handleSaved = () => {
    setShowForm(false);
    setSelectedInvoice(null);
    // Refresh list if on list tab
    if (activeSubTab === 'list') {
      // List component will handle refresh
    }
  };

  const handleSellerSettingsSaved = (settings: SellerSettingsRow) => {
    setSellerSettings(settings);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+N - New invoice
      if (e.ctrlKey && e.key === 'n') {
        e.preventDefault();
        handleCreateInvoice('RECEIPT');
      }
      // Escape - Close form
      if (e.key === 'Escape' && showForm) {
        e.preventDefault();
        handleCloseForm();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showForm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  // Show seller settings setup if not configured
  if (!sellerSettings) {
    return (
      <div className="space-y-4">
        <div className="panel p-4">
          <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-lg mb-4">
            <svg className="w-6 h-6 text-amber-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <h3 className="font-semibold text-amber-800">{t('invoice.setupRequired')}</h3>
              <p className="text-sm text-amber-700">{t('invoice.setupRequiredDesc')}</p>
            </div>
          </div>
          <SellerSettings onSaved={handleSellerSettingsSaved} language={language} />
        </div>
      </div>
    );
  }

  // Show invoice form if active
  if (showForm) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={handleCloseForm}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {t('common.back')}
          </button>
        </div>
        <InvoiceForm
          mode={formMode}
          invoiceId={selectedInvoice}
          invoiceType={formType}
          sellerSettings={sellerSettings}
          onSaved={handleSaved}
          onCancel={handleCloseForm}
          language={language}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-tab navigation */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveSubTab('quick')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'quick'
              ? 'bg-brand-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          {t('invoice.quickInvoice')}
        </button>
        <button
          onClick={() => setActiveSubTab('list')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'list'
              ? 'bg-brand-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          {t('invoice.invoiceList')}
        </button>
        <button
          onClick={() => setActiveSubTab('customers')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'customers'
              ? 'bg-brand-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          {t('invoice.customers')}
        </button>
        <button
          onClick={() => setActiveSubTab('settings')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'settings'
              ? 'bg-brand-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          {t('invoice.settings')}
        </button>
      </div>

      {/* Sub-tab content */}
      {activeSubTab === 'quick' && (
        <QuickInvoice
          sellerSettings={sellerSettings}
          language={language}
        />
      )}

      {activeSubTab === 'list' && (
        <InvoiceList
          onEdit={handleEditInvoice}
          onCreate={handleCreateInvoice}
          language={language}
        />
      )}

      {activeSubTab === 'customers' && (
        <CustomerManagement language={language} />
      )}

      {activeSubTab === 'settings' && (
        <SellerSettings
          initialSettings={sellerSettings}
          onSaved={handleSellerSettingsSaved}
          language={language}
        />
      )}
    </div>
  );
}
