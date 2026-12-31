export interface HomeSettings {
  showArticlesInHome?: boolean;
  homeArticlesCount?: number;
  showClientsInHome?: boolean;
  homeClientsCount?: number;
  csTitle_Ar?: string;
  csSubTitle_Ar?: string;
  showClientsReviews?: boolean;
  rsTitle_Ar?: string;
  rsSubTitle_Ar?: string;
  hwwSliderImagePath?: string;
  hwwSliderImageTitle?: string;
  showOurProgrammesInHome?: boolean;
  defaultProgrammId?: number;
  showTodayOffer?: boolean;
  showRecentlyArrived?: boolean;
  showBestSeller?: boolean;
  lpTitle_Ar?: string;
  lpSubTitle_Ar?: string;
  lpImagePath?: string;
  lpImageTitle?: string;
  fsTitle_Ar?: string;
  fsSubTitle_Ar?: string;
  showHowWeWorkInHome?: boolean;
  address?: string;
  ourNumbers?: string;
  facebookLink?: string;
  instgramLink?: string;
  tiktokLink?: string;
  youtubeLink?: string;
  whatsappLink?: string;
}
export interface LandingPhoto {
  photoUrl?: string | null;
  title_Ar?: string;
  subTitle_Ar?: string;
}
export interface CurrentService {
  title_Ar?: string;
  title_En?: string;
  subTitle_Ar?: string;
  subTitle_En?: string;
  iconUrl?: string;
  url?: string;
}

export interface CatalogItem {
  id: number;
  name_Ar?: string;
  name_En?: string | null;
  name_EN?: string;
  photoURL?: string | null;
  isInTop5?: boolean;
}
export interface HomeProgram extends Omit<CatalogItem, 'id'> {
  programId: number;
  description1?: string;
}

export interface HomeArticle {
  articleId: number;
  discription_Ar?: string;
  discription_En?: string;
  creationDate?: string;
  viewsCount?: number;
  title_Ar?: string;
  title_En?: string;
  photoURL?: string | null;
}
export interface HomeClient {
  id?: number;
  clientId?: number;
  name?: string;
  companyName?: string;
  activityName?: string;
  photoURL?: string | null;
}
export interface HomeReview {
  id?: number;
  reviewId?: number;
  clientName?: string;
  activityType?: string;
  softwareName?: string;
  photoURL?: string | null;
}
export interface HomeStep {
  id?: number;
  title_Ar?: string;
  title_En?: string;
  discription_Ar?: string;
  discription_En?: string;
  photoURL?: string | null;
}
