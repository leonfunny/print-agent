import React from 'react';
import type { Category } from '../../hooks/usePosDb';

interface CategoryTabsProps {
  categories: Category[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  allLabel?: string;
}

export default function CategoryTabs({ categories, activeId, onSelect, allLabel }: CategoryTabsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
      <button
        onClick={() => onSelect(null)}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
          activeId === null
            ? 'bg-purple-600 text-white'
            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
        }`}
      >
        {allLabel || 'All'}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.id)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            activeId === cat.id
              ? 'text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
          style={activeId === cat.id && cat.color ? { backgroundColor: cat.color } : undefined}
        >
          {cat.icon} {cat.name}
        </button>
      ))}
    </div>
  );
}
