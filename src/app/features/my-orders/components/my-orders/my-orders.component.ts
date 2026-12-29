import type { OrderFilterTab } from '../../models/my-orders.model';
import { parseDetails } from '../../../checkout/models/order-details';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { map, Subscription, timeout } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { OrderService } from '../../../checkout/services/order.service';
import { NormalizedOrderStatus, OrderSummary } from '../../../checkout/models/order.model';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './my-orders.component.html',
  styleUrl: './my-orders.component.css',
})
export class MyOrdersComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);

  orders = signal<OrderSummary[]>([]);
  isOrdersLoading = signal<boolean>(true);
  ordersError = signal<boolean>(false);
  selectedFilter = signal<OrderFilterTab>('all');

  expandedId = signal<number | null>(null);
  selectedOrder = signal<OrderSummary | null>(null);
  details = signal<ReturnType<typeof parseDetails> | null>(null);
  detailsFailed = signal<boolean>(false);

  private request?: Subscription;

  readonly filterTabs: { key: OrderFilterTab; label: string }[] = [
    { key: 'all', label: 'الكل' },
    { key: 'pending', label: 'قيد الانتظار' },
    { key: 'accepted', label: 'تم القبول' },
    { key: 'completed', label: 'مكتمل' },
    { key: 'cancelled', label: 'ملغي' },
  ];

  filteredOrders = computed<OrderSummary[]>(() => {
    const list = this.orders();
    const filter = this.selectedFilter();
    if (filter === 'all') {
      return list;
    }
    return list.filter((order) => this.normalizeStatus(order) === filter);
  });

  ngOnInit(): void {
    this.loadOrders();
  }

  ngOnDestroy(): void {
    this.closeDetails();
  }

  loadOrders(): void {
    this.closeDetails();
    this.isOrdersLoading.set(true);
    this.ordersError.set(false);
    this.orderService.getMyOrders(50, 1).subscribe({
      next: (list) => {
        this.orders.set(list);
        this.isOrdersLoading.set(false);
      },
      error: () => {
        this.ordersError.set(true);
        this.isOrdersLoading.set(false);
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.selectedOrder()) {
      this.closeDetails();
    }
  }

  showDetails(order: OrderSummary): void {
    this.closeDetails();
    this.expandedId.set(order.id);
    this.selectedOrder.set(order);
    this.request = this.orderService
      .getOrderDetails(order.id)
      .pipe(
        timeout(15000),
        map((response) => parseDetails(response, order))
      )
      .subscribe({
        next: (details) => this.details.set(details),
        error: () => this.detailsFailed.set(true),
      });
  }

  closeDetails(): void {
    this.request?.unsubscribe();
    this.expandedId.set(null);
    this.selectedOrder.set(null);
    this.details.set(null);
    this.detailsFailed.set(false);
  }

  resolveItemPhoto(path: string | null | undefined): string | null {
    if (!path || !path.trim() || path === 'null' || path === 'string') return null;
    const trimmed = path.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    const clean = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${environment.apiBase}${clean}`;
  }

  /**
   * Maps backend order status IDs and labels to verified semantic categories:
   * 1 = مكتمل (completed), 2 = ملغي (cancelled), 3 = قيد الانتظار (pending),
   * 4/5/6 = تم التوصيل / تم الشحن / تم قبول الطلب (accepted)
   */
  normalizeStatus(order: OrderSummary): NormalizedOrderStatus {
    const id = order.orderStatusId ?? order.statusId;
    if (id === 1) return 'completed';
    if (id === 2) return 'cancelled';
    if (id === 3) return 'pending';
    if (id === 4 || id === 5 || id === 6) return 'accepted';

    const raw = (
      order.status_Ar ||
      order.orderStatusName_Ar ||
      order.statusName ||
      order.status_En ||
      order.orderStatusName_En ||
      ''
    )
      .toLowerCase()
      .trim();

    if (raw.includes('مكتمل') || raw.includes('complete')) return 'completed';
    if (raw.includes('ملغ') || raw.includes('cancel') || raw.includes('مرفوض')) return 'cancelled';
    if (raw.includes('انتظار') || raw.includes('pending') || raw.includes('جديد') || raw.includes('new')) {
      return 'pending';
    }
    if (raw.includes('قبول') || raw.includes('accept') || raw.includes('شحن') || raw.includes('توصيل')) {
      return 'accepted';
    }
    return 'pending';
  }

  getStatusLabel(order: OrderSummary): string {
    const raw =
      order.status_Ar ||
      order.orderStatusName_Ar ||
      order.statusName ||
      order.status_En ||
      order.orderStatusName_En;
    if (raw && raw.trim() !== '') {
      return raw;
    }
    switch (this.normalizeStatus(order)) {
      case 'completed':
        return 'مكتمل';
      case 'cancelled':
        return 'ملغي';
      case 'accepted':
        return 'تم قبول الطلب';
      default:
        return 'قيد الانتظار';
    }
  }

  getStatusBadgeClasses(order: OrderSummary): string {
    switch (this.normalizeStatus(order)) {
      case 'completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      case 'accepted':
        return 'bg-[#EAF3FD] text-[#287CD8] border-blue-200/80';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
    }
  }

  getFilterCount(tab: OrderFilterTab): number {
    if (tab === 'all') return this.orders().length;
    return this.orders().filter((o) => this.normalizeStatus(o) === tab).length;
  }
}
