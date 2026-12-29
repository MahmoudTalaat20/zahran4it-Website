export interface HomeSettings {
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
