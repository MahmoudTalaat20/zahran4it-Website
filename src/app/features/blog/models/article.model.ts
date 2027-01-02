export interface Article {
  id: number;
  rowNo?: number;
  title_Ar: string;
  title_En?: string;
  discription_Ar: string; // محتوى HTML كامل
  discription_En?: string;
  creationDate: string;
  creator: string;
  viewsCount: number;
  isInTop: boolean;
  isArabic: boolean;
  photoURL: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  insertedDate?: string;
  insertedUserId?: number;
  insertedUserName?: string;
  lastModifiedUserId?: number;
  lastModifiedUserName?: string;
  lastModifiedDate?: string;
}

export interface ArticlesResponse {
  items: Article[];
}

export interface ArticleDetailResponse {
  result: Article;
  rank: number;
  totalCount: number;
  previousId?: number | null;
  nextId?: number | null;
}

export interface ArticlePhoto {
  id: number;
  articleId: number;
  photoURL: string;
  photoTitle?: string | null;
  photoDiscription?: string | null;
}

export interface ArticleFavoriteItem {
  id: number;
  articleId: number;
  userId?: number;
  isActive?: boolean;
  title_Ar?: string | null;
  title_En?: string | null;
  discription_Ar?: string | null;
  photoURL?: string | null;
  creationDate?: string | null;
  viewsCount?: number | null;
}

// alias for backwards compatibility
export type ArticleResponse = ArticlesResponse;
