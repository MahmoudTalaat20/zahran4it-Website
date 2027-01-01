export interface ArticleFields {
  title_Ar: string | null;
  title_En: string | null;
  discription_Ar: string | null;
  discription_En: string | null;
  isInTop: boolean | null;
  isArabic: boolean | null;
}
export interface ArticlePhoto {
  base64String: string;
  photoTitle: string;
  photoDiscription: string;
}
export interface AdminArticle extends ArticleFields {
  id: number;
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
  creationDate: string;
  creator: string;
  viewsCount: number | null;
}
export interface GalleryPhoto {
  id: number;
  articleId: number;
  photoURL: string | null;
  photoTitle: string;
  photoDiscription: string;
}
export interface ArticlePage<T> { rows: T[]; total: number; more: boolean }
export function blankArticle(): ArticleFields {
  return {title_Ar:'',title_En:'',discription_Ar:'',discription_En:'',isInTop:false,isArabic:true};
}
export function articleFields(a: ArticleFields): ArticleFields {
  return {title_Ar:a.title_Ar,title_En:a.title_En,discription_Ar:a.discription_Ar,discription_En:a.discription_En,isInTop:a.isInTop,isArabic:a.isArabic};
}
export function sameArticle(a:ArticleFields,b:ArticleFields):boolean {
  return Object.keys(articleFields(a)).every(k=>(a[k as keyof ArticleFields]??'')===(b[k as keyof ArticleFields]??''));
}
