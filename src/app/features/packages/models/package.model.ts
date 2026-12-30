export interface StorePackage {
  id: number;
  name_Ar: string;
  name_En: string;
  description_Ar: string;
  description_En: string;
  imageURL: string | null;
  discount: number | null;
  totalBeforeDiscount: number | null;
  final: number | null;
  isValid: boolean;
}

export interface PackageProduct {
  id: number;
  packageId: number;
  productId: number;
  productName_Ar: string;
  productName_En: string;
  quantity: number;
  productStandardPrice: number | null;
  productPackagePrice: number | null;
  total: number | null;
  imageURL: string | null;
}

export function packageId(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function packageName(value: StorePackage): string {
  return value.name_Ar || value.name_En || 'باقة #' + value.id;
}

export function canShowPackagePrice(value: StorePackage): boolean {
  return value.final !== null && Number.isFinite(value.final) && value.final > 0;
}

export function packagePurchaseIssue(value: StorePackage, products: PackageProduct[]): string | null {
  if (!value.isValid) return 'هذه الباقة غير متاحة للطلب حالياً.';
  if (!products.length) return 'لم تتم إضافة منتجات لهذه الباقة بعد.';
  if (!canShowPackagePrice(value)) return 'سعر الباقة غير متاح، يرجى المحاولة لاحقاً.';
  if (products.some(item => item.packageId !== value.id || !packageId(item.productId) ||
      !Number.isSafeInteger(item.quantity) || item.quantity <= 0 ||
      item.productPackagePrice === null || !Number.isFinite(item.productPackagePrice) || item.productPackagePrice < 0 ||
      item.total === null || !Number.isFinite(item.total) || item.total < 0)) {
    return 'بيانات أو أسعار محتويات الباقة غير مكتملة.';
  }
  return null;
}
