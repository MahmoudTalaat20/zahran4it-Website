import { Component } from '@angular/core';
import { CatalogDirectoryComponent } from '../../../products/components/catalog-directory/catalog-directory.component';

@Component({
  imports: [CatalogDirectoryComponent],
  selector: 'app-categories',
  styleUrl: './categories.component.css',
  templateUrl: './categories.component.html',
})
export class CategoriesComponent {}
