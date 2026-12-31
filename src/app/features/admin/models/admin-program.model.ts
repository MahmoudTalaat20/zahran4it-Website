export interface ProgramFields {
  programId: number;
  name_Ar: string;
  name_En: string;
  description1: string;
  description2: string;
  isInTop: boolean;
  downloadLink: string | null;
}
export interface ProgramPhotoFields { base64String: string; photoTitle: string; photoDiscription: string }
export interface AdminProgram extends ProgramFields {
  id: number;
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
}
export type ProgramSection = 'features' | 'activities' | 'photos';
export interface AdminProgramItem {
  id: number;
  programId: number;
  nameAr: string;
  nameEn: string;
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
}
export interface ProgramPage<T> { rows: T[]; total: number | null; more: boolean }
export interface ProgramOption { id: number; name: string }
