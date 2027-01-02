import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminAccess, Grant, Menu, Supervisor, actions, Operation, canView } from '../../services/admin-access.service';

@Component({
  selector: 'app-admin-permissions',
  imports: [RouterLink],
  templateUrl: './admin-permissions.component.html',
  host: {dir:'rtl', class:'block max-w-[1120px] mx-auto text-navy wrap-anywhere'}
})
export class AdminPermissionsComponent {
  readonly access = inject(AdminAccess);
  readonly people = signal<Supervisor[]>([]);
  readonly sections = signal<Menu[]>([]);
  readonly current = signal<Supervisor | null>(null);
  readonly rows = signal<Grant[]>([]);
  private original: Grant[] = [];
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly dirty = signal(false);
  readonly actions = actions;
  readonly canView = canView;
  readonly labels = {read:'عرض', insert:'إضافة', update:'تعديل', delete:'حذف'};
  readonly names = new Map<number,string>();

  async ngOnInit() {
    if (!this.access.superAdmin()) return;
    this.busy.set(true);
    try {
      const {people,sections} = await this.access.directory();
      this.people.set(people);
      this.sections.set(sections);
      sections.forEach(s => this.names.set(s.id,s.caption));
    } catch { this.error.set('تعذّر تحميل المشرفين أو دليل الصلاحيات.'); }
    finally { this.busy.set(false); }
  }

  async select(person: Supervisor) {
    if (!this.access.superAdmin() || this.busy()) return;
    if (this.dirty() && !window.confirm('تجاهل التعديلات غير المحفوظة؟')) return;
    this.current.set(person);
    this.error.set('');
    this.notice.set('');
    this.dirty.set(false);
    this.rows.set([]);
    this.busy.set(true);
    try {
      const grants = await this.access.permissions(person.id);
      if (grants.some(g => !this.names.has(g.menuId))) throw Error('Unknown permission');
      this.original = grants;
      this.rows.set(this.sections().filter(s => s.id !== 11).map(s =>
        grants.find(g => g.menuId === s.id) ?? {menuId:s.id,read:false,insert:false,update:false,delete:false}));
    } catch { this.error.set('تعذّر التحقق من صلاحيات المشرف. لم يتم تفعيل الحفظ.'); }
    finally { this.busy.set(false); }
  }

  change(menuId: number | null, op: Operation | 'all', value: boolean) {
    if (this.busy()) return;
    this.rows.update(rows => rows.map(row => {
      if (menuId !== null && row.menuId !== menuId) return row;
      if (op === 'all' || (op === 'read' && !value))
        return {menuId:row.menuId, read:value,insert:value,update:value,delete:value};
      return {...row, [op]:value};
    }));
    this.dirty.set(true);
    this.notice.set('');
  }

  async save(dialog: HTMLDialogElement) {
    const person = this.current();
    if (!person || !this.dirty() || !dialog.open || this.busy() || !this.rows().length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const perms = this.rows();
      await this.access.save(person.id,perms,this.original);
      const actual = await this.access.permissions(person.id);
      if (actual.some(r => !this.names.has(r.menuId)) || perms.some(row => {
        const saved = actual.find(r => r.menuId === row.menuId);
        return actions.some(key => !!row[key] !== !!saved?.[key]);
      })) throw Error('Unconfirmed permissions');
      this.original = actual;
      this.notice.set('تم حفظ الصلاحيات والتحقق منها.');
    } catch {
      this.rows.set([]);
      this.error.set('تعذّر تأكيد الحفظ. أعد تحميل صلاحيات المشرف قبل تكرار العملية.');
    } finally {
      this.dirty.set(false);
      this.busy.set(false);
      dialog.close();
    }
  }
}
