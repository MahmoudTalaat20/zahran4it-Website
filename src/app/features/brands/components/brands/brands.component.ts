import { Component } from '@angular/core';
import { CatalogDirectoryComponent } from '../../../products/components/catalog-directory/catalog-directory.component';

@Component({
  imports: [CatalogDirectoryComponent],
  selector: 'app-brands',
  styleUrl: './brands.component.css',
  templateUrl: './brands.component.html',
})
export class BrandsComponent {}
