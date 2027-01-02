import { AdminAccess } from '../../services/admin-access.service';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHoursService, Hours, schedule } from '../../services/admin-hours.service';

function clean(value: string) {
  return value.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632));
}

// The public formatter infers PM when the closing hour is smaller than the opening hour.
export function rangePreview(start: string, end: string) {
  const from = clean(start), to = clean(end);
  const valid = /^(?:0?[1-9]|1[0-2])(?::[0-5]\d)?$/;
  if (!valid.test(from) || !valid.test(to)) return '';
  const a = parseInt(from, 10), b = parseInt(to, 10);
  if (a === b) return '';
  return from + ' ص – ' + to + (b < a ? ' م' : ' ص');
}

@Component({
  selector: 'app-admin-hours',
  imports: [FormsModule],
  templateUrl: './admin-hours.component.html',
  host: {dir: 'rtl', class: 'block mx-auto max-w-[1120px] text-navy wrap-anywhere'}
})
export class AdminHoursComponent {
  readonly access = inject(AdminAccess);
  private readonly api = inject(AdminHoursService);
  readonly rows = signal<Hours[]>([]);
  readonly week = computed(() => schedule(this.rows()));
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly preview = rangePreview;
  draft: Hours | null = null;
  deleting = false;

  ngOnInit() { void this.load(); }

  async load() {
    if (this.loading() || this.saving()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      this.rows.set(await this.api.list());
    } catch {
      this.error.set('تعذّر تحميل الجدول كاملًا. راجع الاتصال والصلاحيات ثم أعد المحاولة.');
    } finally { this.loading.set(false); }
  }

  open(dialog: HTMLDialogElement, row: Hours, deleting = false) {
    if (this.saving() || this.loading() || this.error()) return;
    this.notice.set('');
    this.draft = {...row};
    this.deleting = deleting;
    dialog.showModal();
  }

  async submit(dialog: HTMLDialogElement) {
    const row = this.draft;
    if (!row || !dialog.open || this.saving() || this.loading() || this.error()) return;
    if (!this.deleting && !rangePreview(row.fromHour, row.toHour)) return;
    this.saving.set(true);
    try {
      await this.api.write({...row, fromHour: clean(row.fromHour), toHour: clean(row.toHour)}, this.deleting);
      this.notice.set(this.deleting ? 'تم حذف الموعد.' : 'تم حفظ الموعد.');
    } catch {
      this.error.set('تعذّر تأكيد النتيجة. حدّث الجدول وراجع المواعيد قبل إعادة المحاولة.');
      return;
    } finally {
      dialog.close();
      this.saving.set(false);
    }
    await this.load();
  }
}
