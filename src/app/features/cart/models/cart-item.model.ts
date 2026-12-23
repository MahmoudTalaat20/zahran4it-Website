export interface CartItem {
  id: number;
  rowNo: number;
  userId: number;
  fullName: string | null;
  productId: number | null;
  name_Ar: string | null;
  name_En: string | null;
  productURL: string | null;
  packageId: number | null;
  packageName_Ar: string | null;
  packageName_En: string | null;
  packageURL: string | null;
  quantity: number;
  productPrice: number | null;
  packagePrice: number | null;
  total: number;
  isDeleted: boolean;
}

export interface CartItemsResponse {
  items: CartItem[];
}

export interface UserCartResponse {
  result: CartItem[];
  totalCount: number;
  totalPrice: number;
}

export interface CartItemSingleResponse {
  result: CartItem;
}

export interface CreateCartItemRequest {
  productId?: number | null;
  packageId?: number | null;
}

export interface CartItemMeta {
  name_Ar?: string | null;
  name_En?: string | null;
  productURL?: string | null;
  productPrice?: number | null;
  packageName_Ar?: string | null;
  packageName_En?: string | null;
  packageURL?: string | null;
  packagePrice?: number | null;
}

export interface UpdateCartItemRequest {
  productId?: number | null;
  packageId?: number | null;
  quantity: number;
}
