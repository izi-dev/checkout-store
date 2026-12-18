import { useCallback, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useInfiniteScroll } from '../../shared/hooks/useInfiniteScroll';
import { itemAdded, selectCartLines } from '../cart/cartSlice';
import { activeFilterCount } from './catalogFilters';
import { filtersToSearch } from './catalogFilters';
import { CatalogToolbar } from './CatalogToolbar';
import type { Product } from './product';
import { ProductCard } from './ProductCard';
import { ProductCardSkeleton } from './ProductCardSkeleton';
import { useCatalog, useCategories } from './productQueries';
import { useCatalogFilters } from './useCatalogFilters';
import './Catalog.css';

const SKELETONS = 8;
const NEXT_PAGE_SKELETONS = 4;

const resultsLabel = (shown: number, total: number) =>
  total === 0 ? 'Sin resultados' : `Mostrando ${shown} de ${total} ${total === 1 ? 'producto' : 'productos'}`;

export function CatalogPage() {
  const dispatch = useAppDispatch();
  const cartLines = useAppSelector(selectCartLines);
  const inCart = useMemo(
    () => new Map(cartLines.map((line) => [line.productId, line.quantity])),
    [cartLines],
  );
  const { filters, update, reset } = useCatalogFilters();
  const catalog = useCatalog(filters);
  const categories = useCategories();

  const categoryNames = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.slug, category.name])),
    [categories.data],
  );
  const products = useMemo(() => catalog.data?.pages.flatMap((page) => page.items) ?? [], [catalog.data]);
  const total = catalog.data?.pages[0]?.total ?? 0;

  // Every new set of results (not the stale ones shown while it loads) re-mounts the grid, so the
  // cards cascade in again and a filter change feels like a response, not a silent swap.
  const filtersKey = filtersToSearch(filters);
  const [resultsKey, setResultsKey] = useState(filtersKey);
  if (!catalog.isPlaceholderData && resultsKey !== filtersKey) setResultsKey(filtersKey);

  // Infinite scroll: the next page loads on its own before the customer reaches the end.
  const canLoadMore = catalog.hasNextPage && !catalog.isFetchingNextPage && !catalog.isFetchNextPageError;
  const sentinelRef = useInfiniteScroll(() => void catalog.fetchNextPage(), canLoadMore);

  const add = useCallback((product: Product) => dispatch(itemAdded(product)), [dispatch]);

  return (
    <section id="catalogo" className="catalog" aria-labelledby="catalog-title">
      <div className="catalog__header">
        <p className="eyebrow">Catálogo</p>
        <h2 id="catalog-title" className="catalog__title">
          Todos los productos
        </h2>
      </div>

      <CatalogToolbar
        filters={filters}
        categories={categories.data ?? (categories.isError ? [] : undefined)}
        fetching={catalog.isPlaceholderData}
        onChange={update}
        onReset={reset}
      />

      {catalog.isError && !catalog.data ? (
        <div className="state-message" role="alert">
          <p>No pudimos cargar los productos. {catalog.error.message}</p>
          <button type="button" className="button" onClick={() => void catalog.refetch()}>
            Reintentar
          </button>
        </div>
      ) : catalog.isPending ? (
        <div className="product-grid" aria-busy="true" aria-label="Cargando productos">
          {Array.from({ length: SKELETONS }, (_, index) => (
            <ProductCardSkeleton key={index} index={index} />
          ))}
        </div>
      ) : (
        <>
          <p className="catalog__count" role="status" aria-live="polite">
            {catalog.isPlaceholderData ? 'Buscando…' : resultsLabel(products.length, total)}
          </p>
          {products.length === 0 ? (
            <div className="state-message">
              <p className="state-message__title">No encontramos productos con esos filtros</p>
              <p>Prueba con otras palabras o quita algunos filtros.</p>
              {activeFilterCount(filters) > 0 && (
                <button type="button" className="button button--ghost" onClick={reset}>
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <section
              key={resultsKey}
              className={`product-grid${catalog.isPlaceholderData ? ' product-grid--stale' : ''}`}
              aria-label="Productos"
              aria-busy={catalog.isFetching}
            >
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                  categoryName={categoryNames.get(product.category)}
                  inCart={inCart.get(product.id)}
                  onAdd={add}
                />
              ))}
              {catalog.isFetchingNextPage &&
                Array.from({ length: NEXT_PAGE_SKELETONS }, (_, index) => (
                  <ProductCardSkeleton key={`next-${index}`} index={index} />
                ))}
            </section>
          )}
          {catalog.hasNextPage && <div ref={sentinelRef} className="catalog__sentinel" aria-hidden="true" />}
          {catalog.isFetchNextPageError && (
            <div className="catalog__more" role="alert">
              <p>No pudimos cargar más productos.</p>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => void catalog.fetchNextPage()}
              >
                Reintentar
              </button>
            </div>
          )}
          {!catalog.hasNextPage && catalog.data.pages.length > 1 && (
            <p className="catalog__end">Viste los {total} productos</p>
          )}
        </>
      )}
    </section>
  );
}
