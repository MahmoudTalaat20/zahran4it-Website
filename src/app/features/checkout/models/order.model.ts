export interface CreateOrderRequest {
  id?: number;
  orderDate?: string | null;
  governmentId: number;
  cityId: number;
  phone: string | null;
  address: string | null;
  clientPhone: string | null;
  clientMobile1: string | null;
  clientMobile2: string | null;
  discount?: number | null;
  deliveryDate?: string | null;
  notes: string | null;
}

export interface OrderSummary {
  id: number;
  serial?: string | null;
  orderDate?: string | null;
  totalPrice?: number | null;
  total?: number | null;
  orderStatusName_Ar?: string | null;
  orderStatusName_En?: string | null;
  statusName?: string | null;
  address?: string | null;
  phone?: string | null;
  notes?: string | null;
  governmentName_Ar?: string | null;
  cityName_Ar?: string | null;
}

export interface OrderApiResponse<T = unknown> {
  message?: string;
  data?: T;
  result?: T;
  items?: T;
}
