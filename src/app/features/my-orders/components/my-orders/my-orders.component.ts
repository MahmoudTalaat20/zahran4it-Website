import type { OrderFilterOption, OrderFilterTab } from '../../models/my-orders.model';
import { parseDetails } from '../../../checkout/models/order-details';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, Subscription, timeout } from 'rxjs';
import { resolveUploadedFileUrl } from '../../../../core/utils/media-url.util';
import { OrderService } from '../../../checkout/services/order.service';
import { NormalizedOrderStatus, OrderSummary } from '../../../checkout/models/order.model';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './my-orders.component.html',
  styleUrl: './my-orders.component.css',
})
export class MyOrdersComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);

  orders = signal<OrderSummary[]>([]);
  isOrdersLoading = signal<boolean>(true);
  ordersError = signal<boolean>(false);
  selectedFilter = signal<OrderFilterTab>('all');
  searchQuery = signal<string>('');
  currentPage = signal<number>(1);
  readonly pageSize = 10;
  totalCount = signal<number | null>(null);
  totalPages = signal<number>(1);
  hasMore = signal<boolean>(false);

  expandedId = signal<number | null>(null);
  selectedOrder = signal<OrderSummary | null>(null);
  details = signal<ReturnType<typeof parseDetails> | null>(null);
  detailsFailed = signal<boolean>(false);

  private listRequest?: Subscription;
  private request?: Subscription;

  readonly filterTabs: OrderFilterOption[] = [
    { key: 'all', label: 'الكل', statusId: 0 },
    { key: 'pending', label: 'قيد الانتظار', statusId: 3 },
    { key: 'accepted', label: 'تم القبول', statusId: 6 },
    { key: 'shipped', label: 'تم الشحن', statusId: 5 },
    { key: 'delivered', label: 'تم التوصيل', statusId: 4 },
    { key: 'completed', label: 'مكتمل', statusId: 1 },
    { key: 'cancelled', label: 'ملغي', statusId: 2 },
  ];

  readonly trackingSteps = [
    { key: 'pending', label: 'تم الطلب' },
    { key: 'accepted', label: 'تم القبول' },
    { key: 'shipping', label: 'قيد التوصيل' },
    { key: 'completed', label: 'مكتمل' },
  ] as const;

  hasActiveFilters = computed<boolean>(
    () => this.selectedFilter() !== 'all' || this.searchQuery().trim() !== ''
  );

  visiblePages = computed<(number | '...')[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: (number | '...')[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push('...');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push('...');
    pages.push(total);
    return pages;
  });

  ngOnInit(): void {
    this.loadOrders(1);
  }

  ngOnDestroy(): void {
    this.listRequest?.unsubscribe();
    this.closeDetails();
  }

  loadOrders(page = this.currentPage()): void {
    this.closeDetails();
    this.listRequest?.unsubscribe();
    this.currentPage.set(page);
    this.isOrdersLoading.set(true);
    this.ordersError.set(false);

    const activeTab = this.filterTabs.find((t) => t.key === this.selectedFilter());

    this.listRequest = this.orderService
      .getMyOrdersPage({
        pageNumber: page,
        pageSize: this.pageSize,
        searchValue: this.searchQuery().trim(),
        statusId: activeTab?.statusId,
      })
      .subscribe({
        next: (res) => {
          this.orders.set(res.items);
          this.totalCount.set(res.totalCount);
          this.totalPages.set(res.totalPages ?? (res.hasMore ? page + 1 : Math.max(1, page)));
          this.hasMore.set(res.hasMore);
          this.isOrdersLoading.set(false);
        },
        error: () => {
          this.ordersError.set(true);
          this.isOrdersLoading.set(false);
        },
      });
  }

  selectFilter(tab: OrderFilterTab): void {
    if (this.selectedFilter() === tab) return;
    this.selectedFilter.set(tab);
    this.loadOrders(1);
  }

  onSearchSubmit(): void {
    this.loadOrders(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedFilter.set('all');
    this.loadOrders(1);
  }

  goToPage(page: number): void {
    if (page < 1 || page === this.currentPage() || this.isOrdersLoading()) return;
    if (this.totalPages() > 1 && page > this.totalPages() && !this.hasMore()) return;
    this.loadOrders(page);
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
    return resolveUploadedFileUrl(path) || null;
  }

  getOrderStatusId(order: OrderSummary): number {
    return order.orderStatusId ?? order.statusId ?? 0;
  }

  /**
   * 0 = قيد الانتظار (3), 1 = تم القبول (6), 2 = تم الشحن/التوصيل (4,5), 3 = مكتمل (1), -1 = ملغي (2)
   */
  getTrackingStepIndex(order: OrderSummary): number {
    const id = this.getOrderStatusId(order);
    if (id === 2) return -1;
    if (id === 1) return 3;
    if (id === 4 || id === 5) return 2;
    if (id === 6) return 1;
    if (id === 3) return 0;

    const normalized = this.normalizeStatus(order);
    if (normalized === 'cancelled') return -1;
    if (normalized === 'completed') return 3;
    if (normalized === 'accepted') return 1;
    return 0;
  }

  /**
   * Maps backend order status IDs and labels to verified semantic categories:
   * 1 = مكتمل (completed), 2 = ملغي (cancelled), 3 = قيد الانتظار (pending),
   * 4/5/6 = تم التوصيل / تم الشحن / تم قبول الطلب (accepted)
   */
  normalizeStatus(order: OrderSummary): NormalizedOrderStatus {
    const id = this.getOrderStatusId(order);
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
    const id = this.getOrderStatusId(order);
    if (id === 5) return 'تم الشحن';
    if (id === 4) return 'تم التوصيل';
    switch (this.normalizeStatus(order)) {
      case 'completed':
        return 'مكتمل';
      case 'cancelled':
        return 'ملغي';
      case 'accepted':
        return 'تم القبول';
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
}
