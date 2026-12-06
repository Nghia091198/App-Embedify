export const ProductStockFilter = {
  All: 'all',
  InStock: 'in',
  OutOfStock: 'out',
} as const;

export type ProductStockFilter = (typeof ProductStockFilter)[keyof typeof ProductStockFilter];

export function parseProductStockFilter(value: unknown): ProductStockFilter {
  switch (value) {
    case ProductStockFilter.InStock:
      return ProductStockFilter.InStock;
    case ProductStockFilter.OutOfStock:
      return ProductStockFilter.OutOfStock;
    default:
      return ProductStockFilter.All;
  }
}

export function matchesStockFilter(available: boolean | undefined, filter: ProductStockFilter): boolean {
  switch (filter) {
    case ProductStockFilter.All:
      return true;
    case ProductStockFilter.InStock:
      return available !== false;
    case ProductStockFilter.OutOfStock:
      return available === false;
    default: {
      const unhandled: never = filter;
      return unhandled;
    }
  }
}
