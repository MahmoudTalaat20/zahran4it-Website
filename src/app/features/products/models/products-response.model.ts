import { Product } from './product.model';

export interface ProductsResponse {
  items: Product[];
  itemsCount?: number;
  totalPages?: number;
}
