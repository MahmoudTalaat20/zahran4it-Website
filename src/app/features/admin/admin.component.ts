import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../checkout/services/order.service';
import { parseDetails } from '../checkout/models/order-details';
import { Action, AdminOrdersService, Order, Payment, amountOf, statusOf } from './admin-orders.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent {
  readonly auth = inject(AuthService);
  private router = inject(Router);
  readonly api = inject(AdminOrdersService);
  private orders = inject(OrderService);
  readonly labels = ['الكل', 'مكتمل', 'ملغي', 'قيد الانتظار', 'تم التوصيل', 'تم الشحن', 'مقبول'];
  readonly actions = {
    AcceptOrder: 'قبول الطلب',
    CancelOrder: 'إلغاء الطلب',
    CompletePayment: 'تأكيد استلام المبلغ',
    CompleteOrder: 'إكمال الطلب',
  };
  readonly methods = ['', 'بطاقة ائتمان', 'بطاقة خصم', 'نقدي', 'دفع إلكتروني'];
  readonly status = statusOf;
  readonly amount = amountOf;
  readonly cards = [0, 3, 6, 1];
  readonly tabs = [0, 3, 6, 1, 2, 5, 4];
  counts = signal<Record<number, number | undefined>>({});
  rows = signal<Order[]>([]);
  total = signal<number | undefined>(undefined);
  loading = signal(false);
  failed = signal('');
  skipped = signal(0);
  home = signal(true);
  filter = signal(0);
  page = signal(1);
  query = '';
  selected = signal<Order | null>(null);
  payment = signal<Payment | null>(null);
  details = signal<ReturnType<typeof parseDetails> | null>(null);
  detailLoading = signal(false);
  action = signal<Action | null>(null);
  notice = signal('');
  warning = signal('');
  private listVersion = 0;
  private detailVersion = 0;

  ngOnInit() {
    this.refresh();
  }

  refresh() {
    if (!this.auth.isAdmin()) return;
    void this.load(this.page());
    for (const status of this.cards) {
      this.api
        .list(1, status, '', 1)
        .then((data) => this.counts.update((c) => ({ ...c, [status]: data.total })))
        .catch(() => this.counts.update((c) => ({ ...c, [status]: undefined })));
    }
  }

  navigate(home: boolean, status = 0) {
    this.home.set(home);
    this.filter.set(status);
    this.query = '';
    void this.load(1);
  }

  async load(page: number) {
    const version = ++this.listVersion;
    this.page.set(page);
    this.failed.set('');
    this.loading.set(true);
    try {
      const data = await this.api.list(page, this.filter(), this.query.trim(), this.home() ? 5 : 12);
      if (version !== this.listVersion) return;
      this.rows.set(data.rows);
      this.skipped.set(data.skipped);
      this.total.set(data.total);
    } catch (error) {
      if (version !== this.listVersion) return;
      const err = error as { status?: number; message?: string; name?: string };
      if (err.message === 'Invalid page') this.failed.set('صيغة قائمة الطلبات غير متوقعة.');
      else if (err.message === 'Invalid order') this.failed.set('معرّفات الطلبات غير صالحة.');
      else if (err.name === 'TimeoutError') this.failed.set('انتهت مهلة تحميل الطلبات.');
      else if (err.status === 401) this.failed.set('يرجى تسجيل الدخول من جديد.');
      else if (err.status === 403) this.failed.set('لا تملك صلاحية عرض الطلبات.');
      else this.failed.set('تعذّر تحميل الطلبات.' + (err.status ? ' HTTP ' + err.status : ''));
    } finally {
      if (version === this.listVersion) this.loading.set(false);
    }
  }

  paymentRows = signal<Payment[]>([]);
  paymentError = signal('');
  paymentPage = signal(1);
  morePayments = signal(false);
  loadingPayments = signal(false);

  paymentDate(value?: string | null) {
    if (!value || !Number.isFinite(Date.parse(value))) return 'غير متاح';
    return new Date(value).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  }

  async loadPayments(id: number, page: number) {
    const version = this.detailVersion;
    this.payment.set(null);
    this.paymentRows.set([]);
    this.paymentPage.set(page);
    this.morePayments.set(false);
    this.paymentError.set('');
    this.loadingPayments.set(true);
    try {
      const data = await this.api.paymentPage(id, page);
      if (version !== this.detailVersion) return;
      this.paymentRows.set(data.rows);
      this.payment.set(data.single);
      this.morePayments.set(data.more);
    } catch {
      if (version === this.detailVersion) this.paymentError.set('تعذّر تحميل بيانات الدفع أو التحقق من ارتباطها بالطلب.');
    } finally {
      if (version === this.detailVersion) this.loadingPayments.set(false);
    }
  }

  async inspect(row: Order, dialog: HTMLDialogElement, quick?: 'AcceptOrder' | 'CancelOrder') {
    if (this.api.busy()) return;
    const version = ++this.detailVersion;
    this.selected.set(row);
    this.details.set(null);
    this.payment.set(null);
    this.warning.set('');
    this.action.set(null);
    this.detailLoading.set(true);
    if (!dialog.open) dialog.showModal();
    const [header, lines] = await Promise.allSettled([
      this.api.order(row.id),
      firstValueFrom(this.orders.getOrderDetails(row.id).pipe(timeout(15000))).then((res) =>
        parseDetails(res, row),
      ),
      this.loadPayments(row.id, 1),
    ]);
    if (version !== this.detailVersion) return;
    const current = header.status === 'fulfilled' ? header.value : row;
    this.selected.set(current);
    if (lines.status === 'fulfilled') this.details.set(lines.value);
    if (header.status === 'fulfilled') this.api.reconcile(current, this.payment());
    else {
      const error = header.reason;
      const reasons: Record<string, string> = {
        'Order missing': 'الطلب غير موجود في القائمة المحدّثة.',
        'Duplicate order': 'رقم الطلب مكرر في الرد.',
        'Unknown status': 'حالة الطلب غير معروفة.',
        'Repeated page': 'أعاد الخادم نفس صفحة الطلبات.',
      };
      this.warning.set(reasons[error?.message] ?? ('تعذّر التحقق من الطلب. ' +
        (error?.status ? 'HTTP ' + error.status : 'حدّث التفاصيل.')));
    }
    if (quick && dialog.open && header.status === 'fulfilled' && current.id === row.id &&
        statusOf(current) === 3 && !this.api.locked(current.id) && !this.warning()) {
      this.action.set(quick);
    }
    this.detailLoading.set(false);
  }

  async confirm(dialog: HTMLDialogElement) {
    const action = this.action(),
      order = this.selected();
    if (!action || !order || this.api.busy() || this.detailLoading() || this.warning()) return;
    this.notice.set('');
    try {
      const updated = await this.api.perform(action, order, this.payment());
      this.notice.set(
        'حالة الطلب ' + (order.orderCode ?? order.id) + ' الآن «' + this.labels[statusOf(updated)] + '»',
      );
      dialog.close();
    } catch {
      this.warning.set('تعذّر تأكيد النتيجة. حدّث التفاصيل وراجع حالة الدفع قبل أي إجراء آخر.');
    } finally {
      this.action.set(null);
      this.refresh();
    }
  }

  logout() {
    this.auth.logout();
    void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
  }
}
