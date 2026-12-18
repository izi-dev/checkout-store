import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { CloseIcon, SearchIcon } from '../../shared/ui/icons';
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
  /** A new filter combination is loading: the search box shows a spinner. */
  fetching?: boolean;
  onChange: (changes: Partial<CatalogFilters>, options?: { replace?: boolean }) => void;
  onReset: () => void;
}

function SearchBox({
  value,
  fetching,
  onSearch,
}: {
  value: string;
  fetching: boolean;
  onSearch: (text: string) => void;
}) {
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
    <form
      className={`search${fetching ? ' is-fetching' : ''}`}
      role="search"
      onSubmit={(e) => e.preventDefault()}
    >
      <span className="search__icon">
        <SearchIcon size={20} />
      </span>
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
          <CloseIcon size={16} />
        </button>
      )}
    </form>
  );
}

/** Category chips with a black pill that slides to the selected one. */
function CategoryChips({
  categories,
  selected,
  onSelect,
}: {
  categories: Category[];
  selected: CategorySlug | null;
  onSelect: (category: CategorySlug | null) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const place = () => {
      const active = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
      setIndicator(active ? { x: active.offsetLeft, width: active.offsetWidth } : null);
      // Bring the chip into the strip sideways only: scrollIntoView would also move the page.
      const strip = nav?.parentElement;
      if (active && strip) {
        const chip = active.getBoundingClientRect();
        const box = strip.getBoundingClientRect();
        if (chip.left < box.left || chip.right > box.right) {
          strip.scrollBy?.({ left: chip.left - box.left - (box.width - chip.width) / 2, behavior: 'smooth' });
        }
      }
    };
    place();
    // Fonts finishing to load or a resize change the chip widths.
    window.addEventListener('resize', place);
    void document.fonts?.ready.then(place);
    return () => window.removeEventListener('resize', place);
  }, [selected, categories]);

  const chip = (slug: CategorySlug | null, label: string, count?: number) => (
    <button
      key={slug ?? 'all'}
      type="button"
      className="chip"
      aria-pressed={selected === slug}
      onClick={() => onSelect(slug !== null && selected === slug ? null : slug)}
    >
      {label}
      {count !== undefined && (
        <span className="chip__count" aria-label={`${count} productos`}>
          {count}
        </span>
      )}
    </button>
  );

  return (
    <nav ref={navRef} className="chips chips--categories" aria-label="Categorías">
      {indicator && (
        <span
          className="chips__indicator"
          aria-hidden="true"
          style={{ '--x': `${indicator.x}px`, '--w': `${indicator.width}px` } as CSSProperties}
        />
      )}
      {chip(null, 'Todo')}
      {categories.map((category) => chip(category.slug, category.name, category.productCount))}
    </nav>
  );
}

interface ActiveTag {
  key: string;
  label: string;
  clear: Partial<CatalogFilters>;
}

const activeTags = (filters: CatalogFilters, categories: Category[] | undefined): ActiveTag[] => {
  const tags: ActiveTag[] = [];
  if (filters.search.trim())
    tags.push({ key: 'q', label: `“${filters.search.trim()}”`, clear: { search: '' } });
  if (filters.category) {
    const name = categories?.find((category) => category.slug === filters.category)?.name ?? filters.category;
    tags.push({ key: 'category', label: name, clear: { category: null } });
  }
  if (filters.price) {
    const range = PRICE_RANGES.find((item) => item.value === filters.price)!;
    tags.push({ key: 'price', label: range.label, clear: { price: null } });
  }
  if (filters.inStock) tags.push({ key: 'stock', label: 'Disponibles', clear: { inStock: false } });
  return tags;
};

export function CatalogToolbar({
  filters,
  categories,
  fetching = false,
  onChange,
  onReset,
}: CatalogToolbarProps) {
  const sortId = useId();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const tags = activeTags(filters, categories);

  // The bar pins under the header while scrolling; a shadow appears only once it is pinned.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
      rootMargin: '-65px 0px 0px 0px',
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinelRef} className="toolbar__sentinel" aria-hidden="true" />
      <div className={`toolbar${stuck ? ' is-stuck' : ''}`}>
        <div className="toolbar__row">
          <SearchBox
            value={filters.search}
            fetching={fetching}
            onSearch={(search) => onChange({ search }, { replace: true })}
          />
          <div className="toolbar__controls">
            <label className="select" htmlFor={sortId}>
              <span className="select__label">Ordenar</span>
              <select
                id={sortId}
                aria-label="Ordenar por"
                value={filters.sort}
                onChange={(e) => onChange({ sort: e.target.value as SortOption })}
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
          </div>
        </div>

        <div className="toolbar__filters">
          {categories === undefined ? (
            <ChipsSkeleton />
          ) : (
            <CategoryChips
              categories={categories}
              selected={filters.category}
              onSelect={(category) => onChange({ category })}
            />
          )}

          <div className="chips chips--price" role="group" aria-label="Rango de precio">
            <span className="chips__label" aria-hidden="true">
              Precio
            </span>
            {PRICE_RANGES.map((range) => {
              const active = filters.price === range.value;
              return (
                <button
                  key={range.value}
                  type="button"
                  className="chip chip--outline"
                  aria-pressed={active}
                  aria-label={range.label}
                  onClick={() => onChange({ price: active ? null : (range.value as PriceRange) })}
                >
                  {range.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tags.length > 0 && (
        <ul className="active-filters" aria-label="Filtros activos">
          {tags.map((tag, index) => (
            <li key={tag.key} style={{ '--i': index } as CSSProperties}>
              <button
                type="button"
                className="active-filters__tag"
                aria-label={`Quitar filtro: ${tag.label}`}
                onClick={() => onChange(tag.clear)}
              >
                {tag.label}
                <CloseIcon size={14} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="link-button" onClick={onReset}>
              Limpiar filtros ({activeFilterCount(filters)})
            </button>
          </li>
        </ul>
      )}
    </>
  );
}
