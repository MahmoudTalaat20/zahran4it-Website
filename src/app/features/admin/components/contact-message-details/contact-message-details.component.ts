import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContactMessage } from '../../../contact/models/contact.model';
import { ContactService } from '../../../contact/services/contact.service';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ContactMessagesComponent } from '../contact-messages/contact-messages.component';
@Component({
  selector: 'app-contact-message-details',
  standalone: true,
  imports: [RouterLink],
  styleUrls: ['../details.css', './contact-message-details.component.css'],
  templateUrl: './contact-message-details.component.html',
})
export class ContactMessageDetailsComponent {
  private api = inject(ContactService);
  selected = signal<ContactMessage | null>(null);
  reading = signal(false);
  detailError = signal(false);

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

  readonly list = inject(ContactMessagesComponent);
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
    const version = ++this.version;
    ++this.copyVersion;
    this.copyNotice.set('');
    this.selected.set(null);
    this.reading.set(true);
    this.detailError.set(false);

    try {
      if (!id) throw Error();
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
