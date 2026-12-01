export interface Program {
  id: number;
  programId: number;
  rowNo?: number;
  name_Ar: string;
  name_En?: string;
  description1: string;
  description2?: string;
  photoURL: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  downloadLink?: string | null;
  isInTop: boolean;
  insertedDate?: string | null;
  insertedUserId?: number | null;
  insertedUserName?: string | null;
  lastModifiedUserId?: number | null;
  lastModifiedUserName?: string | null;
  lastModifiedDate?: string | null;
}

export interface ProgramPhoto {
  id: number;
  rowNo?: number;
  programId: number;
  name_Ar?: string;
  name_En?: string;
  photoURL: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
}

export interface ProgramFeature {
  id: number;
  rowNo?: number;
  programId: number;
  name_Ar?: string;
  name_En?: string;
  programFeature_Ar: string;
  programFeature_En?: string | null;
  photoURL: string | null;
}

export interface ProgramActivity {
  id: number;
  rowNo?: number;
  programId: number;
  programActivity_Ar: string;
  programActivity_En?: string | null;
  description1?: string;
  description2?: string;
  photoURL: string | null;
  name_Ar?: string;
  name_En?: string;
}

export interface ProgramsResponse {
  items: Program[];
  itemsCount?: number;
  totalPages?: number;
}

export interface Result<T> {
  result: T;
  rank?: number;
  totalCount?: number;
}
