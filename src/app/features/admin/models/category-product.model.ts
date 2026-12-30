import type { Product } from '../../products/models/product.model';
export interface CategoryProductPage {
  rows: Product[];
  more: boolean;
  total: number | null;
}
