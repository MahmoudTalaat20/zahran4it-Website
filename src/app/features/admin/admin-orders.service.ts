import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { OrderService } from '../checkout/services/order.service';
import { AuthService } from '../../core/services/auth.service';
import { OrderSummary } from '../checkout/models/order.model';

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
interface Page<T> {
  items?: T[];
  itemsCount?: number;
  totalPages?: number;
  result?: T[] | { items?: T[]; totalCount?: number };
  totalCount?: number | { result: number };
  success?: boolean;
  isSuccess?: boolean;
}
export const statusOf = (o: Order) => o.orderStutusId ?? o.orderStatusId ?? o.statusId ?? 0;
export const amountOf = (o: Order) => o.totalAmount ?? o.totalPrice ?? o.total;
const validId = (n: number) => Number.isSafeInteger(n) && n > 0;
function unpack<T>(page: Page<T>) {
  const nested = Array.isArray(page?.result) ? undefined : page?.result;
  const rows = page?.items ?? nested?.items ?? page?.result;
  if (!Array.isArray(rows) || page?.success === false || page?.isSuccess === false) {
    throw Error('Invalid page');
  }
  const total = page.itemsCount ?? (typeof page.totalCount === 'number'
    ? page.totalCount : page.totalCount?.result ?? nested?.totalCount);
  return { rows, total };
}

function normalize(row: Order & { citiyName_Ar?: string }): Order {
  return { ...row, cityName_Ar: row.cityName_Ar || row.citiyName_Ar };
}

@Injectable({ providedIn: 'root' })
export class AdminOrdersService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = inject(OrderService).baseUrl + '/api/';
  readonly busy = signal(false);
  private blocked = new Set<number>();

  private get<T>(path: string, params: Record<string, string | number> = {}) {
    if (!this.auth.isAdmin()) throw Error('Unauthorized');
    return firstValueFrom(this.http.get<T>(this.base + path, { params }).pipe(timeout(15000)));
  }

  async list(page = 1, status = 0, search = '', size = 12) {
    const res = await this.get<Page<Order>>('Orders', {
      PageNumber: page,
      PageSize: size,
      SortField: 'Id',
      SortDirection: 'desc',
      ...(status ? { OrderStutusId: status } : {}),
      ...(search ? { SearchValue: search } : {}),
    });
    const { rows, total } = unpack(res);
    const valid = rows.filter(row => validId(row?.id)).map(normalize);
    if (rows.length && !valid.length) throw Error('Invalid order');
    return { rows: valid, total, pages: res.totalPages, skipped: rows.length - valid.length };
  }

  async order(id: number) {
    if (!validId(id)) throw Error('Invalid order ID');
    // Read fresh unfiltered pages, including after the order leaves a status tab.
    const size = 12;
    const seen = new Set<number>();
    for (let page = 1; ; page++) {
      const { rows, total, pages, skipped } = await this.list(page, 0, '', size);
      if (!rows.length) break;
      const matches = rows.filter(row => row.id === id);
      if (matches.length > 1) throw Error('Duplicate order');
      if (matches.length === 1) {
        const order = matches[0];
        if (![1, 2, 3, 4, 5, 6].includes(statusOf(order))) throw Error('Unknown status');
        return order;
      }
      if (seen.has(rows[0].id)) throw Error('Repeated page');
      seen.add(rows[0].id);
      const last = pages ?? (total == null ? undefined : Math.ceil(total / size));
      if (last != null ? page >= last : rows.length + skipped < size) break;
    }
    throw Error('Order missing');
  }

  async paymentPage(id: number, page = 1) {
    if (!validId(id) || !validId(page)) throw Error('Invalid payment query');
    const data = await this.get<Page<Payment>>('Payments', {
      OrderId: id,
      PageNumber: page,
      PageSize: 10,
      SortField: 'Id',
      SortDirection: 'desc',
    });
    const { rows, total } = unpack(data);
    if (rows.some(p => p?.orderId !== id || !validId(p.id))) throw Error('Payment mismatch');
    const more = data.totalPages != null ? page < data.totalPages :
      total != null ? page * 10 < total : rows.length === 10;
    const single = page === 1 && rows.length === 1 && (total == null || total === 1) &&
      (data.totalPages == null || data.totalPages === 1) ? rows[0] : null;
    return { rows, more, single };
  }

  async payment(id: number): Promise<Payment | null> {
    return (await this.paymentPage(id)).single;
  }

  matches(o: Order, p: Payment | null): p is Payment {
    return (
      !!p &&
      p.orderId === o.id &&
      validId(p.id) &&
      Number.isFinite(p.amount) &&
      p.amount > 0 &&
      p.amount === amountOf(o) &&
      validId(p.paymentMethodId)
    );
  }

  private async post(action: Action, id: number) {
    if (!this.auth.isAdmin() || !validId(id)) throw Error('Invalid action');
    const payment = action === 'CompletePayment';
    const url = this.base + (payment ? 'Payments/' : 'Orders/') + action;
    const params: Record<string, number> = payment ? { paymentId: id } : { orderId: id };
    const result = await firstValueFrom(
      this.http
        .post<{ success?: boolean; isSuccess?: boolean; result?: unknown }>(url, null, { params })
        .pipe(timeout(20000)),
    );
    if (result?.success === false || result?.isSuccess === false || result?.result === false)
      throw Error('Rejected');
  }

  locked(id: number) {
    if (this.blocked.has(id)) return true;
    try {
      return !!sessionStorage.getItem('admin-write:' + id);
    } catch {
      return false;
    }
  }
  private lock(id: number, action?: Action) {
    if (action) this.blocked.add(id);
    else this.blocked.delete(id);
    try {
      if (action) sessionStorage.setItem('admin-write:' + id, action);
      else sessionStorage.removeItem('admin-write:' + id);
    } catch {
      /* Keep the in-memory guard. */
    }
  }

  // Unlock only on a read that proves the requested transition happened.
  reconcile(o: Order, p: Payment | null) {
    if (this.busy()) return;
    let action: string | null;
    try {
      action = sessionStorage.getItem('admin-write:' + o.id);
    } catch {
      return;
    }
    if (
      (action === 'AcceptOrder' && statusOf(o) === 6) ||
      (action === 'CancelOrder' && statusOf(o) === 2) ||
      (action === 'CompleteOrder' && statusOf(o) === 1) ||
      (action === 'CompletePayment' && this.matches(o, p) && p.paymentStatusId === 2)
    )
      this.lock(o.id);
  }

  async perform(action: Action, selected: Order, displayed: Payment | null) {
    const id = selected.id;
    if (this.busy() || this.locked(id)) throw Error('Locked');
    this.busy.set(true);
    try {
      let order = await this.order(id);
      if (amountOf(selected) !== amountOf(order) || statusOf(selected) !== statusOf(order))
        throw Error('Stale');
      if (action === 'AcceptOrder' || action === 'CancelOrder') {
        if (statusOf(order) !== 3) throw Error('Not pending');
        this.lock(id, action);
        await this.post(action, id);
        order = await this.order(id);
        if (statusOf(order) !== (action === 'AcceptOrder' ? 6 : 2)) throw Error('Unconfirmed');
      } else {
        if (statusOf(order) !== 6) throw Error('Not accepted');
        let payment = await this.payment(id);
        if (
          !this.matches(order, payment) ||
          payment.id !== displayed?.id ||
          payment.paymentMethodId !== displayed.paymentMethodId ||
          payment.amount !== displayed.amount ||
          payment.paymentStatusId !== displayed.paymentStatusId
        )
          throw Error('Mismatch');
        if (action === 'CompletePayment') {
          if (payment.paymentStatusId !== 1) throw Error('Not pending');
          this.lock(id, action);
          await this.post(action, payment.id);
          payment = await this.payment(id);
          order = await this.order(id);
        }
        if (
          !this.matches(order, payment) ||
          payment.id !== displayed.id ||
          payment.amount !== displayed.amount ||
          payment.paymentMethodId !== displayed.paymentMethodId ||
          payment.paymentStatusId !== 2
        )
          throw Error('Unpaid');
        if (statusOf(order) === 6) {
          this.lock(id, 'CompleteOrder');
          await this.post('CompleteOrder', id);
          order = await this.order(id);
        }
        if (statusOf(order) !== 1) throw Error('Incomplete');
      }
      this.lock(id);
      return order;
    } finally {
      this.busy.set(false);
    }
  }
}
