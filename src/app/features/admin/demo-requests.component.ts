import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DemoRequest } from '../demo-request/models/demo-request.model';
import { DemoRequestService } from '../demo-request/services/demo-request.service';

@Component({
  selector: 'app-demo-requests',
  standalone: true,
  templateUrl: './demo-requests.component.html',
  styleUrl: './demo-requests.component.css',
})
export class DemoRequestsComponent {
  private api = inject(DemoRequestService);
  rows = signal<DemoRequest[]>([]);
  page = signal(1);
  more = signal(false);
  total = signal<number | null>(null);
  search = '';
  filters = ['الكل', 'جديد', 'تم التواصل', 'غير محدد'];
  filter = signal(0);
  visible = computed(() =>
    this.rows().filter((row) => !this.filter() || this.state(row) === this.filter()),
  );
  loading = signal(false);
  error = signal('');
  notice = signal('');
  selected = signal<DemoRequest | null>(null);
  checking = signal(false);
  saving = signal(false);
  confirming = signal(false);
  warning = signal('');
  private version = 0;

  ngOnInit() {
    void this.load(1);
  }

  canMark(row: DemoRequest) {
    // Explicit null is an unset status. Missing or malformed fields must stay read-only.
    return row.isDone === false || row.isDone === null;
  }

  state(row: DemoRequest) {
    return row.isDone == null ? 3 : row.isDone ? 2 : 1;
  }

  phone(raw: string) {
    const number = raw.replace(/[\s()-]/g, '');
    return /^\+?[0-9]{7,15}$/.test(number) ? number : '';
  }

  whatsapp(raw: string) {
    const n = this.phone(raw);
    if (/^01[0125]\d{8}$/.test(n)) return '2' + n;
    return /^(?:\+|00|20)[1-9]\d{7,13}$/.test(n) ? n.replace(/^(\+|00)/, '') : '';
  }

  async load(page: number, query = this.search) {
    if (this.loading() || this.saving()) return;
    this.loading.set(true);
    this.search = query.trim();
    this.page.set(page);
    this.error.set('');
    try {
      const data = await firstValueFrom(this.api.list(page, this.search));
      this.rows.set(data.rows);
      this.more.set(data.more);
      this.total.set(data.total);
    } catch {
      this.error.set('تعذّر تحميل طلبات النسخ التجريبية. راجع الاتصال والصلاحيات ثم أعد المحاولة.');
      this.total.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async open(row: DemoRequest, dialog: HTMLDialogElement) {
    if (this.saving()) return;
    const version = ++this.version;
    this.notice.set('');
    this.warning.set('');
    this.selected.set(row);
    this.confirming.set(false);
    this.checking.set(true);
    if (!dialog.open) dialog.showModal();
    try {
      const fresh = await firstValueFrom(this.api.detail(row.id));
      if (version === this.version) this.update(fresh);
    } catch {
      if (version === this.version)
        this.warning.set('تعذّر التحقق من التفاصيل. المعروض من قائمة الطلبات.');
    } finally {
      if (version === this.version) this.checking.set(false);
    }
  }

  private update(row: DemoRequest) {
    this.selected.set(row);
    this.rows.update((rows) => rows.map((item) => (item.id === row.id ? row : item)));
  }

  async save(dialog: HTMLDialogElement) {
    const row = this.selected();
    if (
      !this.confirming() ||
      this.saving() ||
      this.warning() ||
      this.checking() ||
      !row || !this.canMark(row)
    )
      return;
    this.saving.set(true);
    try {
      const current = await firstValueFrom(this.api.detail(row.id));
      this.update(current);
      if (current.isDone !== row.isDone || current.phone !== row.phone || current.name !== row.name) {
        this.warning.set('تغيّرت بيانات الطلب. راجع التفاصيل قبل المتابعة.');
        return;
      }
      await firstValueFrom(this.api.markDone(row.id));
      const verified = await firstValueFrom(this.api.detail(row.id));
      if (verified.isDone !== true) throw Error('Unconfirmed');
      this.update(verified);
      this.notice.set('تم تسجيل التواصل مع العميل للطلب رقم ' + row.id);
      dialog.close();
    } catch {
      this.warning.set('تعذّر تأكيد النتيجة. حدّث التفاصيل للتحقق من الحالة قبل أي محاولة أخرى.');
    } finally {
      this.confirming.set(false);
      this.saving.set(false);
    }
  }
}
