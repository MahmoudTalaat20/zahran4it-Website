export interface TeamMember {
  id: number;
  rowNo?: number;
  name: string;
  title: string;
  photoURL: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  insertedDate?: string;
  insertedUserId?: number;
  lastModifiedUserId?: number;
  lastModifiedDate?: string;
}

export interface OurTeamsResponse {
  items: TeamMember[];
}
