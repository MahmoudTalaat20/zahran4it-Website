export interface AdminPackage {
  id: number;
  name_Ar: string;
  name_En: string;
  description_Ar: string;
  description_En: string;
  imageURL: string | null;
  discount: number;
  totalBeforeDiscount: number | null;
  final: number | null;
  isValid: boolean;
}

export interface PackagePage {
  rows: AdminPackage[];
  total: number | null;
  more: boolean;
}

export interface PackageCreatePayload {
  name_Ar: string;
  name_En: string;
  description_Ar: string;
  description_En: string;
  discount: number;
  isValid: boolean;
  imageURL?: {
    base64String: string;
  };
}

export interface PackageUpdatePayload {
  name_Ar: string;
  name_En: string;
  description_Ar: string;
  description_En: string;
  discount: number;
  isValid: boolean;
}

export interface AdminPackageDetail {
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

export interface PackageDetailPayload {
  id: number;
  packageId: number;
  productId: number;
  quantity: number;
}

export interface PackageProductOption {
  id: number;
  name_Ar: string;
  name_En: string;
  price: number | null;
}
