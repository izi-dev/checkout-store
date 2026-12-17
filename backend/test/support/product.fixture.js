export const aProduct = (overrides = {}) => ({
    id: '7f1e5c9a-3b2d-4c8e-9a1f-2d3e4f5a6b7c',
    name: 'Test product',
    description: 'A product for tests',
    priceInCents: 1_000_000,
    currency: 'COP',
    stock: 5,
    imageUrl: '/images/products/test.svg',
    ...overrides,
});
export class InMemoryProductRepository {
    items;
    constructor(items = []) {
        this.items = items;
    }
    async findAll() {
        return [...this.items];
    }
    async findById(id) {
        return this.items.find((item) => item.id === id) ?? null;
    }
}
//# sourceMappingURL=product.fixture.js.map