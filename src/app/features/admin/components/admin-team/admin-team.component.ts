import { AdminAccess } from '../../services/admin-access.service';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ImageUploadDropzoneComponent } from '../../../../shared/components/image-upload-dropzone/image-upload-dropzone.component';
import { AdminTeamService, Member } from '../../services/admin-team.service';

type Mode = 'new' | 'edit' | 'photo' | 'remove' | 'removePhoto';

@Component({
  selector: 'app-admin-team',
  imports: [FormsModule, ImageUploadDropzoneComponent],
  templateUrl: './admin-team.component.html',
  host: {dir: 'rtl', class: 'block mx-auto max-w-[1160px] text-navy wrap-anywhere'},
})
export class AdminTeamComponent {
  readonly access = inject(AdminAccess);
  private api = inject(AdminTeamService);
  private panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  headings = {new: 'إضافة عضو', edit: 'تعديل بيانات العضو', photo: 'صورة العضو',
    remove: 'حذف العضو', removePhoto: 'حذف صورة العضو'};
  mode = signal<Mode>('new');
  selected = signal<Member | null>(null);
  rows = signal<Member[]>([]);
  total = signal<number | null>(null);
  page = signal(1);
  more = signal(false);
  loading = signal(false);
  busy = signal(false);
  reading = signal(false);
  error = signal('');
  notice = signal('');
  photoError = signal('');
  preview = signal('');
  uncertain = signal(false);
  private version = 0;
  search = '';
  applied = '';
  name = '';
  title = '';

  ngOnInit() { void this.load(); }

  async load(page = this.page(), search = this.applied) {
    if (this.loading() || this.busy() || page < 1) return;
    this.loading.set(true);
    this.error.set('');
    this.page.set(page);
    this.applied = search.trim();
    this.search = this.applied;
    try {
      const result = await firstValueFrom(this.api.list(page, this.applied));
      this.rows.set(result.rows);
      this.total.set(result.total);
      this.more.set(result.more);
      this.uncertain.set(false);
    } catch {
      this.error.set('تعذّر تحميل فريق العمل. راجع الاتصال والصلاحيات ثم أعد المحاولة.');
    } finally { this.loading.set(false); }
  }

  async open(mode: Mode, row?: Member) {
    if (this.busy() || this.loading() || this.uncertain()) return;
    this.error.set('');
    this.notice.set('');
    this.resetPhoto();
    this.mode.set(mode);
    let current: Member | null = null;
    if (row) {
      this.busy.set(true);
      try {
        current = await firstValueFrom(this.api.detail(row.id));
      } catch {
        this.error.set('تعذّر جلب بيانات العضو الحالية. حدّث القائمة ثم أعد المحاولة.');
        return;
      } finally { this.busy.set(false); }
    }
    this.selected.set(current);
    this.name = current?.name ?? '';
    this.title = current?.title ?? '';
    this.panel().nativeElement.showModal();
  }

  resetPhoto() {
    ++this.version;
    this.preview.set('');
    this.photoError.set('');
    this.reading.set(false);
  }

  choose(file: File) {
    this.resetPhoto();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
      this.photoError.set('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.');
      return;
    }
    const version = this.version;
    this.reading.set(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      if (version !== this.version) return;
      this.reading.set(false);
      if (typeof reader.result === 'string') this.preview.set(reader.result);
      else this.photoError.set('تعذّرت قراءة الصورة. اختر ملفًا آخر.');
    };
    reader.readAsDataURL(file);
  }

  canSave() {
    if (this.busy() || this.reading() || this.uncertain()) return false;
    if (this.mode() !== 'new' && !this.selected()) return false;
    switch (this.mode()) {
      case 'photo': return !!this.preview() && !this.photoError();
      case 'removePhoto': return !!this.selected()?.photoURL;
      case 'remove': return true;
      default: return !!this.name.trim() && !!this.title.trim() && !this.photoError();
    }
  }

  async save() {
    if (!this.canSave()) return;
    const mode = this.mode(), id = this.selected()?.id;
    const name = this.name.trim(), title = this.title.trim();
    const photo = this.preview() ? {base64String: this.preview().split(',')[1], photoTitle: name, photoDiscription: title} : undefined;
    this.busy.set(true);
    try {
      if (mode === 'new') await firstValueFrom(this.api.create(name, title, photo));
      else if (id && mode === 'edit') await firstValueFrom(this.api.update(id, name, title));
      else if (id && mode === 'photo' && photo) await firstValueFrom(this.api.updatePhoto(id, photo));
      else if (id && mode === 'removePhoto') await firstValueFrom(this.api.removePhoto(id));
      else if (id && mode === 'remove') await firstValueFrom(this.api.remove(id));
      else return;
      this.notice.set(({new: 'تمت إضافة العضو.', edit: 'تم تحديث بيانات العضو.', photo: 'تم حفظ الصورة.',
        remove: 'تم حذف العضو.', removePhoto: 'تم حذف الصورة.'})[mode]);
    } catch {
      this.uncertain.set(true);
      this.error.set('تعذّر تأكيد النتيجة. حدّث القائمة وتحقق من البيانات قبل تكرار العملية.');
      return;
    } finally {
      this.busy.set(false);
      this.panel().nativeElement.close();
    }
    const page = mode === 'remove' && this.rows().length === 1 ? Math.max(1, this.page() - 1) : this.page();
    await this.load(mode === 'new' ? 1 : page, mode === 'new' ? '' : this.applied);
  }
}
