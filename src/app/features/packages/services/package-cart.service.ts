import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { CartService } from '../../cart/services/cart.service';
import { PackageProduct, StorePackage, packagePurchaseIssue, packageName } from '../models/package.model';

@Injectable({ providedIn: 'root' })
export class PackageCartService {
  private readonly cart = inject(CartService);

  add(value: StorePackage, products: PackageProduct[]): Observable<boolean> {
    const issue = packagePurchaseIssue(value, products);
    if (issue) {
      this.cart.lastActionError.set(issue);
      return of(false);
    }
    return this.cart.addToCart({ productId: null, packageId: value.id }, {
      packageName_Ar: packageName(value),
      packageName_En: value.name_En || packageName(value),
      packageURL: value.imageURL,
      // Only the server's package final price, never the sum of individual products.
      packagePrice: value.final,
    });
  }
}
