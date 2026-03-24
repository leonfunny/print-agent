import React, { useState, useMemo } from 'react';
import type { ServiceItem, StaffItem, CategoryItem, SelectedService, ServiceRecommendation, SalonCustomerData } from '../../hooks/useCheckinWizard';

interface Props {
  t: (key: string) => string;
  services: ServiceItem[];
  categories: CategoryItem[];
  staffList: StaffItem[];
  selectedServices: SelectedService[];
  selectedStaff: StaffItem | null;
  recommendations: ServiceRecommendation[];
  bestsellers: ServiceRecommendation[];
  customer: SalonCustomerData | null;
  onAddService: (svc: SelectedService) => void;
  onRemoveService: (id: string) => void;
  onSelectStaff: (staff: StaffItem | null) => void;
  onConfirm: () => void;
  onBack: () => void;
}

function formatPrice(grosze: number): string {
  return (grosze / 100).toFixed(2);
}

export default function ServiceSelectionScreen({
  t, services, categories, staffList, selectedServices, selectedStaff,
  recommendations, bestsellers, customer, onAddService, onRemoveService,
  onSelectStaff, onConfirm, onBack,
}: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Build recommendation set (service names that are recommended)
  const recSet = useMemo(() => {
    const names = new Set<string>();
    recommendations.forEach((r) => names.add(r.service_name));
    bestsellers.forEach((r) => names.add(r.service_name));
    return names;
  }, [recommendations, bestsellers]);

  const filteredServices = useMemo(() => {
    let list = services;
    if (selectedCategory) {
      list = list.filter((s) => s.category_id === selectedCategory);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q));
    }
    return list;
  }, [services, selectedCategory, search]);

  const selectedIds = new Set(selectedServices.map((s) => s.id));

  // Recommended services (matched from product catalog)
  const recommendedServices = useMemo(() => {
    return services.filter((s) => recSet.has(s.name) && !selectedIds.has(s.id));
  }, [services, recSet, selectedIds]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 mb-3">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <h2 className="text-lg font-semibold text-slate-800">
          {t('wizard.selectServices')}
          {customer && <span className="text-sm font-normal text-slate-500 ml-2">— {customer.name}</span>}
        </h2>
      </div>

      <div className="flex-1 min-h-0 flex gap-4">
        {/* Left: Service catalog */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Recommended */}
          {recommendedServices.length > 0 && (
            <div className="mb-3">
              <div className="text-xs font-medium text-slate-500 uppercase mb-2">
                {recommendations.length > 0 ? t('wizard.recommended') : t('wizard.popular')}
              </div>
              <div className="flex flex-wrap gap-2">
                {recommendedServices.slice(0, 6).map((svc) => (
                  <button
                    key={svc.id}
                    onClick={() => onAddService({ id: svc.id, name: svc.name, price: svc.retail_price })}
                    className="px-3 py-2 bg-brand-50 border border-brand-200 text-brand-700 text-xs font-medium rounded-lg hover:bg-brand-100 transition-colors"
                  >
                    {svc.name} &middot; {formatPrice(svc.retail_price)} zł
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search + categories */}
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('wizard.searchServices')}
              className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </div>
          <div className="flex gap-1 mb-2 overflow-x-auto">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-2 py-1 text-[10px] font-medium rounded whitespace-nowrap ${
                !selectedCategory ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t('wizard.allCategories')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2 py-1 text-[10px] font-medium rounded whitespace-nowrap ${
                  selectedCategory === cat.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Service list */}
          <div className="flex-1 overflow-y-auto space-y-1">
            {filteredServices.map((svc) => {
              const isSelected = selectedIds.has(svc.id);
              return (
                <button
                  key={svc.id}
                  onClick={() => {
                    if (isSelected) onRemoveService(svc.id);
                    else onAddService({ id: svc.id, name: svc.name, price: svc.retail_price });
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-all ${
                    isSelected
                      ? 'bg-brand-50 border border-brand-200'
                      : 'bg-white border border-slate-100 hover:border-slate-200'
                  }`}
                >
                  <span className={`font-medium ${isSelected ? 'text-brand-700' : 'text-slate-700'}`}>
                    {svc.name}
                  </span>
                  <span className="text-slate-500">{formatPrice(svc.retail_price)} zł</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected + Staff */}
        <div className="w-56 shrink-0 flex flex-col">
          {/* Staff */}
          <div className="mb-3">
            <label className="text-xs font-medium text-slate-500 uppercase mb-1 block">{t('wizard.staff')}</label>
            <select
              value={selectedStaff?.id || ''}
              onChange={(e) => {
                const staff = staffList.find((s) => s.id === e.target.value);
                onSelectStaff(staff || null);
              }}
              className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-300"
            >
              <option value="">{t('wizard.anyStaff')}</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {customer?.preferred_staff_name && (
              <div className="text-[10px] text-slate-400 mt-1">
                {t('wizard.preferred')}: {customer.preferred_staff_name}
              </div>
            )}
          </div>

          {/* Selected services */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="text-xs font-medium text-slate-500 uppercase mb-1">
              {t('wizard.selected')} ({selectedServices.length})
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {selectedServices.map((svc) => (
                <div key={svc.id} className="flex items-center gap-1 bg-brand-50 rounded-lg px-2 py-1.5">
                  <span className="flex-1 text-xs font-medium text-brand-700 truncate">{svc.name}</span>
                  <button
                    onClick={() => onRemoveService(svc.id)}
                    className="p-0.5 text-brand-400 hover:text-red-500"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Confirm button */}
          <button
            onClick={onConfirm}
            disabled={selectedServices.length === 0}
            className="w-full mt-3 py-2.5 bg-brand-600 text-white text-xs font-semibold rounded-xl hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {t('wizard.continue')}
          </button>
        </div>
      </div>
    </div>
  );
}
