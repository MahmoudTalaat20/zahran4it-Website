import { AdminAccess } from './services/admin-access.service';
import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../checkout/services/order.service';
import { parseDetails } from '../checkout/models/order-details';
import { AdminOrdersService, amountOf, statusOf } from './services/admin-orders.service';
import { DemoRequestService } from '../demo-request/services/demo-request.service';
import { Action, Order, Payment } from './models/admin-order.model';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterOutlet],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent {
  readonly access = inject(AdminAccess);
  readonly shortcuts = [
    {id:1, name:'العلامات التجارية', link:'/admin/brands'},
    {id:2, name:'الأقسام', link:'/admin/categories'},
    {id:3, name:'العملاء', link:'/admin/home-content/clients'},
    {id:4, name:'الخدمات', link:'/admin/home-content/services'},
    {id:5, name:'إعدادات الرئيسية', link:'/admin/home-settings'},
    {id:7, name:'البرامج', link:'/admin/programs'},
    {id:8, name:'فريق العمل', link:'/admin/team'},
    {id:9, name:'الباقات', link:'/admin/packages'},
    {id:10, name:'المستخدمون', link:'/admin/users'},
    {id:12, name:'مواعيد العمل', link:'/admin/working-hours'},
    {id:13, name:'المقالات', link:'/admin/articles'},
    {id:15, name:'آراء العملاء', link:'/admin/home-content/reviews'},
    {id:16, name:'صور السلايدر', link:'/admin/home-content/slides'},
    {id:17, name:'رسائل التواصل', link:'/admin/contact-messages'},
    {id:18, name:'طلبات النسخ التجريبية', link:'/admin/demo-requests'},
  ];
  hasShortcuts() { return this.shortcuts.some(s => this.access.can(s.id)); }
  async retryAccess() { await this.access.ensure(true); this.refresh(); }

  readonly auth = inject(AuthService);
  private router = inject(Router);
  readonly api = inject(AdminOrdersService);
  readonly demoRequests = inject(DemoRequestService);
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
  section = signal<string | null>(null);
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
  mobileMenuOpen = signal(false);
  private listVersion = 0;
  private detailVersion = 0;

  private panel = viewChild<ElementRef<HTMLDialogElement>>('panel');
  private route = inject(ActivatedRoute);
  detailId = signal<number | null>(null);
  private activePath?: string | null;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) this.syncPage();
    });
  }

  ngOnInit() {
    this.syncPage();
    if (this.access.can(18) && this.section()) {
      this.demoRequests.refreshNewCount();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.mobileMenuOpen()) this.closeMobileMenu();
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu() {
    this.mobileMenuOpen.set(false);
  }

  private syncPage() {
    this.mobileMenuOpen.set(false);
    const child = this.route.snapshot.firstChild;
    const path = child?.routeConfig?.path;
    const section = path === 'permissions' || path === 'users' || path === 'working-hours' || path === 'team' || path === 'demo-requests' || path === 'contact-messages' || path === 'categories' || path === 'brands' || path === 'packages' || path === 'programs' || path === 'home-settings' || path === 'home-content' || path === 'articles' ? path : null;
    const raw = section ?? child?.paramMap.get('id') ?? null;
    this.section.set(section);
    if (this.activePath === raw) return;
    const initial = this.activePath === undefined;
    this.activePath = raw;
    this.panel()?.nativeElement.close();
    ++this.detailVersion;
    this.action.set(null);
    this.selected.set(null);
    this.warning.set('');
    this.notice.set('');
    this.detailLoading.set(false);
    if (section) {
      this.detailId.set(null);
      return;
    }
    if (raw === null) {
      this.detailId.set(null);
      this.refresh();
      return;
    }
    if (initial) this.home.set(false);
    const id = /^[1-9]\d*$/.test(raw) ? Number(raw) : 0;
    this.detailId.set(Number.isSafeInteger(id) ? id : 0);
    this.reloadDetail();
  }

  reloadDetail() {
    const id = this.detailId();
    if (!id) {
      this.warning.set('رقم الطلب غير صالح.');
      return;
    }
    if (this.api.busy()) {
      this.warning.set('انتظر انتهاء الإجراء الحالي ثم حدّث التفاصيل.');
      return;
    }
    void this.inspect({ id });
  }

  printOrder() {
    window.print();
  }

  ask(a: Action, dialog: HTMLDialogElement) {
    if (this.api.busy() || this.detailLoading() || this.warning()) return;
    this.action.set(a);
    dialog.showModal();
  }

  refresh(clearWarning = true) {
    if (clearWarning) this.warning.set('');
    if (!this.auth.isAdmin()) return;
    if (this.access.can(18)) this.demoRequests.refreshNewCount();
    if (!this.access.can(6)) return;
    void this.load(this.page());
    for (const status of this.cards) {
      this.api
        .list(1, status, '', 1)
        .then((data) => this.counts.update((c) => ({ ...c, [status]: data.total })))
        .catch(() => this.counts.update((c) => ({ ...c, [status]: undefined })));
    }
  }

  navigate(home: boolean, status = 0) {
    this.mobileMenuOpen.set(false);
    if (!home && !this.access.can(6)) return;
    this.warning.set('');
    this.home.set(home);
    this.filter.set(status);
    this.query = '';
    if (this.section() || this.detailId() !== null) {
      this.page.set(1);
      void this.router.navigateByUrl('/admin');
      return;
    }
    void this.load(1);
  }

  async load(page: number) {
    if (!this.access.can(6)) return;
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

  async inspect(row: Order, dialog?: HTMLDialogElement, quick?: 'AcceptOrder' | 'CancelOrder') {
    if (this.api.busy()) return;
    const version = ++this.detailVersion;
    this.selected.set(row);
    this.details.set(null);
    this.payment.set(null);
    this.warning.set('');
    this.action.set(null);
    this.detailLoading.set(true);
    if (dialog && !dialog.open) dialog.showModal();
    const [header, lines] = await Promise.allSettled([
      this.api.order(row.id),
      firstValueFrom(this.orders.getOrderDetails(row.id).pipe(timeout(15000))).then((res) =>
        parseDetails(res, row),
      ),
      this.access.can(19) ? this.loadPayments(row.id, 1) : Promise.resolve(),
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
    if (quick && dialog?.open && header.status === 'fulfilled' && current.id === row.id &&
        statusOf(current) === 3 && !this.api.locked(current.id) && !this.warning()) {
      this.action.set(quick);
    } else if (quick && dialog?.open) {
      dialog.close();
      if (!this.warning()) this.warning.set('تغيّرت حالة الطلب. حدّث القائمة وراجع التفاصيل.');
    }
    this.detailLoading.set(false);
  }

  async confirm(dialog: HTMLDialogElement) {
    const action = this.action(),
      order = this.selected();
    if (!this.access.can(6,'update') || (action === 'CompletePayment' && !this.access.can(19,'update'))) return;
    if (!action || !order || this.api.busy() || this.detailLoading() || this.warning()) return;
    const version = this.detailVersion;
    this.notice.set('');
    try {
      const updated = await this.api.perform(action, order, this.payment());
      if (version !== this.detailVersion) return;
      this.selected.set(updated);
      this.notice.set(
        'حالة الطلب ' + (order.orderCode ?? order.id) + ' الآن «' + this.labels[statusOf(updated)] + '»',
      );
      dialog.close();
    } catch {
      if (version !== this.detailVersion) return;
      dialog.close();
      this.warning.set('تعذّر تأكيد النتيجة. حدّث التفاصيل وراجع حالة الدفع قبل أي إجراء آخر.');
    } finally {
      if (version === this.detailVersion) {
        this.action.set(null);
        if (this.detailId() === null) {
          this.refresh(false);
        } else if (!this.warning()) {
          this.reloadDetail();
        }
      }
    }
  }

  logout() {
    this.auth.logout();
    void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
  }
}
