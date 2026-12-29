import { OrderSummary } from '../../checkout/models/order.model';

export interface Order extends OrderSummary {
  orderCode?: number;
  orderStutusId?: number;
  fullName?: string;
  clientPhone?: string;
  totalAmount?: number;
  deliveryDate?: string;
}
export interface Payment {
  id: number;
  orderId: number;
  amount: number;
  paymentStatusId: number;
  paymentMethodId: number;
  paymentMethod_Ar?: string | null;
  paymentMethod_En?: string | null;
  status_Ar?: string | null;
  status_En?: string | null;
  fullName?: string | null;
  paymentDate?: string | null;
  transactionID?: string | null;
}
export type Action = 'AcceptOrder' | 'CancelOrder' | 'CompletePayment' | 'CompleteOrder';
export interface Page<T> {
  items?: T[];
  itemsCount?: number;
  totalPages?: number;
  result?: T[] | { items?: T[]; totalCount?: number };
  totalCount?: number | { result: number };
  success?: boolean;
  isSuccess?: boolean;
}
