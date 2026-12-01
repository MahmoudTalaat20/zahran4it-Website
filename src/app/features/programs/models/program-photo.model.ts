export interface ProgramPhotoItem {
  id: number;
  rowNo?: number;
  programId: number;
  name_Ar?: string;
  name_En?: string;
  photoURL: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  insertedDate?: string | null;
  insertedUserId?: number | null;
  insertedUserName?: string | null;
  lastModifiedUserId?: number | null;
  lastModifiedUserName?: string | null;
  lastModifiedDate?: string | null;
}

export interface ProgramPhotosResponse {
  items: ProgramPhotoItem[];
  itemsCount?: number;
  totalPages?: number;
}
