import type { Product } from '../../products/models/product.model';
export interface CategoryProductPage {
  rows: Product[];
  more: boolean;
  total: number | null;
}

export interface ProductOption { id: number; name: string; }
export interface ProductPayload {
  id: number;
  categoryId: number;
  name_Ar: string;
  name_En: string;
  specfication_Ar: string;
  specfication_En: string;
  brandId: number;
  statusId: number;
  modelName: string;
  countryId: number | null;
  oldPrice: number | null;
  newPrice: number | null;
  isOffer: boolean | null;
  isBestSeller: boolean | null;
  isNewArrival: boolean | null;
  photo?: import('./admin-category.model').CategoryPhoto;
}
