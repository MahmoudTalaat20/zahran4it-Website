import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AdminUsersService, AdminUser, LocationOption, RelatedRow, Section, UserFields } from '../../services/admin-users.service';

const filters = () => ({search: '', type: 0, government: 0, city: 0});
const blank = () => ({fullName: '', email: '', mobile: '', governmentId: 0, cityId: 0, address: ''});

@Component({
  selector: 'app-admin-users',
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-users.component.html',
  host: {dir: 'rtl', class: 'block mx-auto max-w-[1200px] text-navy wrap-anywhere'}
})
export class AdminUsersComponent {
  private readonly api = inject(AdminUsersService);
  private readonly route = inject(ActivatedRoute);
  private editor = viewChild<ElementRef<HTMLDialogElement>>('editor');
  private version = 0;
  private cityVersion = {filter: 0, editor: 0};
  readonly tabs = [{id:'info', label:'البيانات الشخصية'}, {id:'addresses', label:'العناوين'}, {id:'orders', label:'الطلبات'}] as const;
  readonly userId = signal<number | null>(null);
  readonly access = inject(AdminAccess);
  asAdmin = false;
  readonly selected = signal<AdminUser | null>(null);
  readonly rows = signal<AdminUser[]>([]);
  readonly records = signal<RelatedRow[]>([]);
  readonly tab = signal<'info' | Section>('info');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly page = signal(1);
  readonly more = signal(false);
  readonly total = signal<number | null>(null);
  readonly governments = signal<LocationOption[]>([]);
  readonly locationError = signal(false);
  readonly cities = {filter: signal<LocationOption[]>([]), editor: signal<LocationOption[]>([])};
  readonly cityError = {filter: signal(false), editor: signal(false)};
  readonly cityLoading = {filter: signal(false), editor: signal(false)};
  filter = filters();
  private applied = filters();
  draft: UserFields = blank();
  password = '';

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.editor()?.nativeElement.close();
      const key = params.get('userId');
      this.userId.set(key === null ? null : /^[1-9]\d*$/.test(key) ? Number(key) : 0);
      this.selected.set(null);
      this.notice.set('');
      this.tab.set('info');
      void this.load(1);
    });
    void this.locations();
  }

  async locations() {
    this.locationError.set(false);
    try { this.governments.set(await this.api.options()); }
    catch { this.locationError.set(true); }
  }

  async loadCities(target: 'filter' | 'editor', government: number) {
    const version = ++this.cityVersion[target];
    this.cities[target].set([]);
    this.cityError[target].set(false);
    this.cityLoading[target].set(!!government);
    if (!government) return;
    try {
      const list = await this.api.options(government);
      if (version === this.cityVersion[target]) this.cities[target].set(list);
    } catch {
      if (version === this.cityVersion[target]) this.cityError[target].set(true);
    } finally {
      if (version === this.cityVersion[target]) this.cityLoading[target].set(false);
    }
  }

  search(reset = false) {
    if (reset) {
      this.filter = filters();
      void this.loadCities('filter', 0);
    }
    this.applied = {...this.filter};
    void this.load(1);
  }

  async load(page = this.page()) {
    const version = ++this.version;
    const key = this.userId(), tab = this.tab();
    this.loading.set(true);
    this.error.set('');
    this.page.set(page);
    this.more.set(false);
    this.total.set(null);
    this.records.set([]);
    try {
      if (key === null) {
        const result = await this.api.list(page, this.applied);
        if (version !== this.version) return;
        this.rows.set(result.items);
        this.total.set(result.total);
        this.more.set(result.more);
      } else if (tab === 'info') {
        this.selected.set(null);
        const user = await this.api.detail(key);
        if (version === this.version) this.selected.set(user);
      } else {
        const result = await this.api.related(tab, key, page);
        if (version !== this.version) return;
        this.records.set(result.items);
        this.total.set(result.total);
        this.more.set(result.more);
      }
    } catch {
      if (version === this.version) this.error.set('تعذّر تحميل البيانات. راجع الاتصال والصلاحيات ثم أعد المحاولة.');
    } finally {
      if (version === this.version) this.loading.set(false);
    }
  }

  open(dialog: HTMLDialogElement, asAdmin = false) {
    this.asAdmin = asAdmin;
    if (this.saving() || this.loading() || this.error()) return;
    const user = this.selected();
    this.draft = user ? {...user} : blank();
    this.password = '';
    this.notice.set('');
    void this.loadCities('editor', this.draft.governmentId);
    dialog.showModal();
  }

  async save(dialog: HTMLDialogElement) {
    const user = this.selected();
    if (this.saving() || !dialog.open || (user?.id ?? null) !== this.userId()) return;
    if (this.asAdmin) {
      if (!this.access.superAdmin() || (user && (user.userTypeId !== 3 || !user.canPromote))) return;
      if (!window.confirm(user ? 'تأكيد ترقية هذا المستخدم إلى مشرف عادي؟' : 'تأكيد إنشاء حساب مشرف عادي؟')) return;
    }
    const version = this.version;
    this.saving.set(true);
    try {
      await this.api.save(this.draft, user, this.password, this.asAdmin);
      if (version !== this.version) return;
      this.notice.set(user ? 'تم تحديث بيانات المستخدم.' : 'تمت إضافة المستخدم.');
      if (user) await this.load(1);
      else this.search(true);
    } catch {
      if (version === this.version) this.error.set('تعذّر تأكيد الحفظ. راجع البيانات قبل تكرار العملية.');
    } finally {
      this.saving.set(false);
      this.password = '';
      dialog.close();
    }
  }
}
