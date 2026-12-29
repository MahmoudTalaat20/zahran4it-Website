import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DemoRequest } from '../../../demo-request/models/demo-request.model';
import { DemoRequestService } from '../../../demo-request/services/demo-request.service';

import { RouterOutlet, RouterLink } from '@angular/router';
@Component({
  selector: 'app-demo-requests',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  templateUrl: './demo-requests.component.html',
  styleUrl: './demo-requests.component.css',
})
export class DemoRequestsComponent {
  private api = inject(DemoRequestService);
  showingDetails = signal(false);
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
  ngOnInit() {
    void this.load(1);
  }

  state(row: DemoRequest) {
    return row.isDone == null ? 3 : row.isDone ? 2 : 1;
  }

  async load(page: number, query = this.search) {
    if (this.loading()) return;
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
}
