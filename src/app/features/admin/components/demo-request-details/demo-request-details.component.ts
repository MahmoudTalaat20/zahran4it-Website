import { AdminAccess } from '../../services/admin-access.service';
import { Component, inject, signal } from '@angular/core';
import { ProgramService } from '../../../programs/services/program.service';
import { Program } from '../../../programs/models/program.model';
import { firstValueFrom, timeout } from 'rxjs';
import { DemoRequest } from '../../../demo-request/models/demo-request.model';
import { DemoRequestService } from '../../../demo-request/services/demo-request.service';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DemoRequestsComponent } from '../demo-requests/demo-requests.component';
@Component({
  selector: 'app-demo-request-details',
  standalone: true,
  imports: [RouterLink],
  styleUrls: ['../details.css', './demo-request-details.component.css'],
  templateUrl: './demo-request-details.component.html',
})
export class DemoRequestDetailsComponent {
  readonly access = inject(AdminAccess);
  private api = inject(DemoRequestService);
  selected = signal<DemoRequest | null>(null);
  checking = signal(false);
  saving = signal(false);
  confirming = signal(false);
  warning = signal('');
  notice = signal('');
  canMark(row: DemoRequest) {
    // Explicit null is an unset status. Missing or malformed fields must stay read-only.
    return row.isDone === false || row.isDone === null;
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

  private programsApi = inject(ProgramService);
  options = signal<Program[]>([]);
  programId = signal(0);
  async confirmContact(row: DemoRequest) {
    const version = this.version;
    this.programId.set(row.programId ?? 0);
    this.options.set([]);
    if (!row.programId) {
      this.checking.set(true);
      try {
        const options = await firstValueFrom(this.programsApi.getPrograms().pipe(timeout(15000)));
        if (version !== this.version) return;
        if (!options.length) throw Error('No programs');
        this.options.set(options);
        const matches = options.filter(p => row.programName && [p.name_Ar?.trim(), p.name_En?.trim()].includes(row.programName));
        if (matches.length === 1) this.programId.set(matches[0].id);
      } catch {
        if (version === this.version) this.warning.set('تعذر تحميل البرامج. حدّث التفاصيل وأعد المحاولة.');
        return;
      } finally {
        if (version === this.version) this.checking.set(false);
      }
    }
    this.confirming.set(true);
  }

  readonly list = inject(DemoRequestsComponent);
  private version = 0;
  id = 0;
  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const raw = params.get('id') ?? '';
        this.id = /^[1-9]\d*$/.test(raw) && Number.isSafeInteger(+raw) ? +raw : 0;
        void this.reload();
      });
  }
  ngOnDestroy() {
    ++this.version;
  }
  async reload() {
    const id = this.id;

    const row = this.list.rows().find((item) => item.id === id) ?? null;
    this.saving.set(false);
    const version = ++this.version;
    this.notice.set('');
    this.warning.set('');
    this.selected.set(row);
    this.confirming.set(false);
    this.checking.set(true);

    try {
      if (!id) throw Error();
      const fresh = await firstValueFrom(this.api.detail(id));
      if (version === this.version) this.update(fresh);
    } catch {
      if (version === this.version)
        this.warning.set(
          row
            ? 'تعذّر التحقق من التفاصيل. المعروض من قائمة الطلبات.'
            : 'تعذّر تحميل الطلب. تحقق من الرابط أو أعد المحاولة.',
        );
    } finally {
      if (version === this.version) this.checking.set(false);
    }
  }

  private update(row: DemoRequest) {
    const known = this.list.rows().find(item => item.id === row.id);
    if (!row.programName && known?.programName) row = { ...row, programName: known.programName };
    this.selected.set(row);
    this.list.rows.update((rows) => rows.map((item) => (item.id === row.id ? row : item)));
  }

  async save() {
    const row = this.selected();
    if (
      !this.confirming() ||
      this.saving() ||
      this.warning() ||
      this.checking() ||
      !row ||
      !this.canMark(row)
    )
      return;
    const version = this.version;
    this.saving.set(true);
    try {
      const current = await firstValueFrom(this.api.detail(row.id));
      if (version !== this.version) return;
      this.update(current);
      if ((current.programId && current.programId !== this.programId()) ||
          (current.programName && current.programName !== row.programName) ||
          current.isDone !== row.isDone || current.phone !== row.phone || current.name !== row.name) {
        this.warning.set('تغيّرت بيانات الطلب. راجع التفاصيل قبل المتابعة.');
        return;
      }
      if (!this.programId()) return;
      await firstValueFrom(this.api.markDone(row.id, this.programId()));
      const verified = await firstValueFrom(this.api.detail(row.id));
      if (version !== this.version) return;
      if (verified.isDone !== true) throw Error('Unconfirmed');
      this.update(verified);
      this.notice.set('تم تسجيل التواصل مع العميل للطلب رقم ' + row.id);
      this.list.notice.set(this.notice());
    } catch {
      if (version === this.version)
        this.warning.set('تعذّر تأكيد النتيجة. حدّث التفاصيل للتحقق من الحالة قبل أي محاولة أخرى.');
    } finally {
      if (version === this.version) {
        this.confirming.set(false);
        this.saving.set(false);
      }
    }
  }
}
