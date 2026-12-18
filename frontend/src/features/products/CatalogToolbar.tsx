import { useEffect, useId, useRef, useState } from 'react';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import {
  activeFilterCount,
  PRICE_RANGES,
  SORTS,
  type CatalogFilters,
  type PriceRange,
  type SortOption,
} from './catalogFilters';
import type { Category, CategorySlug } from './product';
import { ChipsSkeleton } from './ProductCardSkeleton';

export const SEARCH_DEBOUNCE_MS = 300;

interface CatalogToolbarProps {
  filters: CatalogFilters;
  categories: Category[] | undefined;
  onChange: (changes: Partial<CatalogFilters>, options?: { replace?: boolean }) => void;
  onReset: () => void;
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const latest = useRef({ value, onSearch });

  // External changes (clear filters, back button) replace what was typed.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(value);
  }

  useEffect(() => {
    latest.current = { value, onSearch };
  });

  // Only a new debounced text searches: re-renders or external resets never resend an old one.
  useEffect(() => {
    if (debounced !== latest.current.value) latest.current.onSearch(debounced);
  }, [debounced]);

  return (
    <form className="search" role="search" onSubmit={(event) => event.preventDefault()}>
      <svg className="search__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        className="search__input"
        placeholder="Buscar productos, marcas o categorías"
        aria-label="Buscar productos"
        value={text}
        maxLength={80}
        enterKeyHint="search"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setText('');
        }}
      />
      {text && (
        <button
          type="button"
          className="search__clear"
          aria-label="Borrar búsqueda"
          onClick={() => setText('')}
        >
          ×
        </button>
      )}
    </form>
  );
}

export function CatalogToolbar({ filters, categories, onChange, onReset }: CatalogToolbarProps) {
  const sortId = useId();
  const priceId = useId();
  const active = activeFilterCount(filters);
  const selectCategory = (category: CategorySlug | null) => onChange({ category });

  return (
    <div className="toolbar">
      <SearchBox value={filters.search} onSearch={(search) => onChange({ search }, { replace: true })} />

      {categories === undefined ? (
        <ChipsSkeleton />
      ) : (
        <nav className="chips" aria-label="Categorías">
          <button
            type="button"
            className="chip"
            aria-pressed={filters.category === null}
            onClick={() => selectCategory(null)}
          >
            Todo
          </button>
          {categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              className="chip"
              aria-pressed={filters.category === category.slug}
              onClick={() => selectCategory(filters.category === category.slug ? null : category.slug)}
            >
              {category.name}
              <span className="chip__count" aria-label={`${category.productCount} productos`}>
                {category.productCount}
              </span>
            </button>
          ))}
        </nav>
      )}

      <div className="filters">
        <label className="select" htmlFor={priceId}>
          <span className="visually-hidden">Rango de precio</span>
          <select
            id={priceId}
            value={filters.price ?? ''}
            onChange={(event) => onChange({ price: (event.target.value || null) as PriceRange | null })}
          >
            <option value="">Cualquier precio</option>
            {PRICE_RANGES.map((range) => (
              <option key={range.value} value={range.value}>
                {range.label}
              </option>
            ))}
          </select>
        </label>
        <label className="select" htmlFor={sortId}>
          <span className="visually-hidden">Ordenar por</span>
          <select
            id={sortId}
            value={filters.sort}
            onChange={(event) => onChange({ sort: event.target.value as SortOption })}
          >
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
        </label>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={filters.inStock}
            onChange={(event) => onChange({ inStock: event.target.checked })}
          />
          <span className="switch__track" aria-hidden="true" />
          Solo disponibles
        </label>
        {active > 0 && (
          <button type="button" className="link-button" onClick={onReset}>
            Limpiar filtros ({active})
          </button>
        )}
      </div>
    </div>
  );
}
