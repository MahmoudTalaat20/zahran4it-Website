export interface BrandPhoto {
  base64String: string;
  photoTitle: string;
  photoDiscription: string;
}

export interface BrandUpdate {
  id: number;
  name_Ar: string;
  name_En: string;
}

export interface BrandCreate extends BrandUpdate {
  photo?: BrandPhoto;
}

export interface AdminBrand extends BrandUpdate {
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
}

export interface BrandPage {
  rows: AdminBrand[];
  total: number | null;
  more: boolean;
}
