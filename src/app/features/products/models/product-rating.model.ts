export interface ProductRatingItem {
  id: number;
  rowNo?: number;
  userId: number;
  fullName: string | null;
  productId: number;
  productsName_Ar?: string | null;
  productsName_En?: string | null;
  rating: number;
}

export interface ProductRatingsResponse {
  items: ProductRatingItem[];
}

export interface ProductRatingRequest {
  rating: number;
}
