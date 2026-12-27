export interface CreateOrderRequest {
  id?: number;
  orderDate?: string | null;
  governmentId: number;
  cityId: number;
  address: string | null;
  clientPhone: string | null;
  discount?: number | null;
  deliveryDate?: string | null;
  notes: string | null;
}

export interface PendingPayment {
  id: 0;
  paymentStatusId: 1;
  paymentMethodId: number;
  orderId: number;
  amount: number;
  transactionID: string;
}

export interface OrderSummary {
  id: number;
  serial?: string | null;
  orderDate?: string | null;
  totalPrice?: number | null;
  total?: number | null;
  orderStatusId?: number | null;
  statusId?: number | null;
  orderStatusName_Ar?: string | null;
  orderStatusName_En?: string | null;
  statusName?: string | null;
  address?: string | null;
  phone?: string | null;
  notes?: string | null;
  governmentName_Ar?: string | null;
  cityName_Ar?: string | null;
  status_Ar?: string | null;
  status_En?: string | null;
}

export type NormalizedOrderStatus = 'pending' | 'accepted' | 'completed' | 'cancelled' | 'other';

export interface OrderApiResponse<T = unknown> {
  message?: string;
  data?: T;
  result?: T;
  items?: T;
}
