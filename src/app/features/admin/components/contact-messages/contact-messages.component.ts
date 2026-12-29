import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContactMessage } from '../../../contact/models/contact.model';
import { ContactService } from '../../../contact/services/contact.service';

import { RouterOutlet, RouterLink } from '@angular/router';
@Component({
  selector: 'app-contact-messages',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  templateUrl: './contact-messages.component.html',
  styleUrl: './contact-messages.component.css',
})
export class ContactMessagesComponent {
  private api = inject(ContactService);
  showingDetails = signal(false);
  rows = signal<ContactMessage[]>([]);
  page = signal(1);
  total = signal<number | null>(null);
  more = signal(false);
  loading = signal(false);
  error = signal(false);
  query = '';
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
}
