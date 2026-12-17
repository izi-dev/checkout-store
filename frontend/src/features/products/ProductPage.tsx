import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { ProductCard } from './ProductCard';
import { checkoutStarted } from '../checkout/checkoutSlice';
import { loadProducts } from './productsSlice';
import './ProductPage.css';

export function ProductPage() {
  const dispatch = useAppDispatch();
  const { items, status, error } = useAppSelector((state) => state.products);

  useEffect(() => {
    if (status === 'idle') void dispatch(loadProducts());
  }, [dispatch, status]);

  if (status === 'failed') {
    return (
      <div className="state-message" role="alert">
        <p>{error}</p>
        <button type="button" className="button" onClick={() => dispatch(loadProducts())}>
          Reintentar
        </button>
      </div>
    );
  }

  if (status !== 'succeeded') {
    return (
      <p className="state-message" aria-busy="true">
        Cargando productos…
      </p>
    );
  }

  if (items.length === 0) {
    return <p className="state-message">No hay productos disponibles.</p>;
  }

  return (
    <section className="product-grid" aria-label="Productos">
      {items.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onBuy={(id) => dispatch(checkoutStarted(id))}
        />
      ))}
    </section>
  );
}
