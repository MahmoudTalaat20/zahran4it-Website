export type OrderFilterTab = 'all' | 'pending' | 'accepted' | 'shipped' | 'delivered' | 'completed' | 'cancelled';

export interface OrderFilterOption {
  key: OrderFilterTab;
  label: string;
  statusId?: number;
}
