const PERCENT_BASE = 100;

export function discountedPrice(priceVnd: number, discountPercent: number): number {
  return Math.round((priceVnd * (PERCENT_BASE - discountPercent)) / PERCENT_BASE);
}

export function formatVnd(value: number): string {
  return `${value.toLocaleString('vi-VN')}đ`;
}
