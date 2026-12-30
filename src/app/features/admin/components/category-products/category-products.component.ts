import { Component, inject, input, signal, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { Product } from '../../../products/models/product.model';
import { CategoryProductsService } from '../../services/category-products.service';
import { AdminCategoriesService } from '../../services/admin-categories.service';

@Component({
  selector:'app-category-products',
  imports:[DecimalPipe],
  templateUrl:'./category-products.component.html',
  styleUrl:'./category-products.component.css'
})
export class CategoryProductsComponent implements OnInit {
  categoryId = input.required<number>();
  private service = inject(CategoryProductsService);
  readonly images = inject(AdminCategoriesService);
  rows = signal<Product[]>([]);
  page = signal(1);
  total = signal<number | null>(null);
  more = signal(false);
  loading = signal(false);
  error = signal(false);
  ngOnInit(){ void this.load(1); }
  async load(page: number) {
    if(this.loading()) return;
    this.loading.set(true);this.error.set(false);
    try {
      const result = await firstValueFrom(this.service.list(this.categoryId(), page));
      this.rows.set(result.rows); this.page.set(page); this.total.set(result.total); this.more.set(result.more);
    } catch { this.error.set(true); }
    finally { this.loading.set(false); }
  }
}
