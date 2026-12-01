export interface Product {
  id: number;
  rowNo?: number;
  name_Ar: string;
  name_En?: string;
  specfication_Ar?: string;
  specfication_En?: string;
  brandId?: number;
  brandName_Ar?: string;
  brandName_En?: string;
  categoryId?: number;
  categoryName_Ar?: string;
  categoryName_En?: string;
  statusId?: number;
  productStatusName_Ar?: string;
  productStatusName_En?: string;
  modelName?: string;
  countryId?: number;
  countryName_Ar?: string;
  countryName_En?: string;
  oldPrice?: number | null;
  newPrice?: number;
  isOffer?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  photoURL?: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  isFavorite?: boolean;
  insertedDate?: string | null;
  insertedUserName?: string | null;
  lastModifiedUserId?: number | null;
  lastModifiedUserName?: string | null;
  lastModifiedDate?: string | null;
}

// Re-exports
export * from './product-photo.model';
export * from './products-response.model';
export * from './product-result.model';
export * from './product-filter-options.model';
