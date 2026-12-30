export interface CategoryPhoto {
  base64String: string;
  photoTitle: string;
  photoDiscription: string;
}
export interface CategoryPayload {
  id: number;
  name_Ar: string;
  name_EN: string;
  isInTop5: boolean;
  photo?: CategoryPhoto;
}
export interface AdminCategory {
  id: number;
  name_Ar: string;
  name_EN: string;
  isInTop5: boolean;
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
}
export interface CategoryPage {
  rows: AdminCategory[];
  total: number | null;
  more: boolean;
}
