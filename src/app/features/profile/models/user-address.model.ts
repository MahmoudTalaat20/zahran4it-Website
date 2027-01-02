export interface UserAddress {
  id: number;
  userId: number;
  governmentId: number;
  governmentName_Ar?: string | null;
  governmentName_En?: string | null;
  cityId: number;
  cityName_Ar?: string | null;
  cityName_En?: string | null;
  address: string;
}

export interface CreateUserAddressRequest {
  userId?: number;
  governmentId: number;
  cityId: number;
  address: string;
}
