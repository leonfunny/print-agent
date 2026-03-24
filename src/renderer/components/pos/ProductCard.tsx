import React from 'react';
import type { Product } from '../../hooks/usePosDb';

interface ProductCardProps {
  product: Product;
  onAdd: (product: Product) => void;
  t?: (key: string) => string;
}

export default function ProductCard({ product, onAdd, t }: ProductCardProps) {
  const isService = product.category_id === 'cat-5';
  const lowStock = !isService && product.in_stock <= 5;
  const currency = t?.('pos.currency') ?? 'zł';
  const pieces = t?.('pos.pieces') ?? 'pcs';

  return (
    <button
      onClick={() => onAdd(product)}
      className="bg-slate-800 rounded-lg p-3 text-left hover:bg-slate-700 transition-colors border border-slate-700 hover:border-purple-500 flex flex-col justify-between min-h-[100px]"
    >
      <div>
        <p className="text-sm font-medium text-white leading-tight line-clamp-2">{product.name}</p>
        <p className="text-xs text-slate-400 mt-1">{product.sku}</p>
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-base font-bold text-purple-400">
          {(product.retail_price / 100).toFixed(2)} {currency}
        </span>
        {lowStock && (
          <span className="text-[10px] text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">
            {product.in_stock} {pieces}
          </span>
        )}
      </div>
    </button>
  );
}
