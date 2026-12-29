import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContactMessage, ContactService } from '../contact/services/contact.service';

@Component({
  selector: 'app-contact-messages',
  standalone: true,
  templateUrl: './contact-messages.component.html',
  styleUrl: './contact-messages.component.css',
})
export class ContactMessagesComponent {
  private api = inject(ContactService);
  rows = signal<ContactMessage[]>([]);
  selected = signal<ContactMessage | null>(null);
  page = signal(1);
  total = signal<number | null>(null);
  more = signal(false);
  loading = signal(false);
  error = signal(false);
  reading = signal(false);
  detailError = signal(false);
  query = '';
  private version = 0;

  copyNotice = signal('');
  private copyVersion = 0;

  async copy(value: string, label: string) {
    const attempt = ++this.copyVersion;
    this.copyNotice.set('');
    try {
      await navigator.clipboard.writeText(value);
      if (attempt === this.copyVersion) this.copyNotice.set('تم نسخ ' + label);
    } catch {
      if (attempt === this.copyVersion)
        this.copyNotice.set('تعذّر النسخ. حدّد ' + label + ' وانسخه يدويًا.');
    }
  }

  ngOnInit() {
    void this.load(1);
  }

  async load(page: number, query = this.query) {
    if (this.loading()) return;
    this.query = query.trim();
    this.page.set(page);
    this.loading.set(true);
    this.error.set(false);
    try {
      const result = await firstValueFrom(this.api.list(page, this.query));
      this.rows.set(result.rows);
      this.total.set(result.total);
      this.more.set(result.more);
    } catch {
      this.error.set(true);
      this.total.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async open(id: number, panel: HTMLDialogElement) {
    const version = ++this.version;
    ++this.copyVersion;
    this.copyNotice.set('');
    this.selected.set(null);
    this.reading.set(true);
    this.detailError.set(false);
    if (!panel.open) panel.showModal();
    try {
      const message = await firstValueFrom(this.api.detail(id));
      if (version === this.version) this.selected.set(message);
    } catch {
      if (version === this.version) this.detailError.set(true);
    } finally {
      if (version === this.version) this.reading.set(false);
    }
  }

  phone(raw: string) {
    const n = raw.replace(/[\s()-]/g, '');
    return /^\+?\d{7,15}$/.test(n) ? n : '';
  }
  whatsapp(raw: string) {
    const n = this.phone(raw);
    if (/^01[0125]\d{8}$/.test(n)) return '2' + n;
    return /^(?:\+|00|20)[1-9]\d{7,13}$/.test(n) ? n.replace(/^(\+|00)/, '') : '';
  }
  mail(email: string) {
    return /^[^\s?&#%]+@[^\s?&#%]+\.[^\s?&#%]+$/.test(email) ? 'mailto:' + email : '';
  }
}
