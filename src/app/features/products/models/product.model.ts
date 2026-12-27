export interface Product {
  id: number;
  rowNo?: number;
  name_Ar: string;
  name_En?: string | null;
  specfication_Ar?: string | null;
  specfication_En?: string | null;
  brandId?: number | null;
  brandName_Ar?: string | null;
  brandName_En?: string | null;
  categoryId?: number | null;
  categoryName_Ar?: string | null;
  categoryName_En?: string | null;
  statusId?: number | null;
  productStatusName_Ar?: string | null;
  productStatusName_En?: string | null;
  modelName?: string | null;
  countryId?: number | null;
  countryName_Ar?: string | null;
  countryName_En?: string | null;
  oldPrice?: number | null;
  newPrice?: number | null;
  isOffer?: boolean | null;
  isBestSeller?: boolean | null;
  isNewArrival?: boolean | null;
  photoURL?: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  isFavorite?: boolean | null;
  insertedDate?: string | null;
  insertedUserId?: number | null;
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
