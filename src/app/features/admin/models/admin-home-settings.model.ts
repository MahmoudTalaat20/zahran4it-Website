export const homeTextKeys = [
  'lpTitle_Ar', 'lpTitle_En', 'lpSubTitle_Ar', 'lpSubTitle_En',
  'csTitle_Ar', 'csTitle_En', 'csSubTitle_Ar', 'csSubTitle_En',
  'rsTitle_Ar', 'rsTitle_En', 'rsSubTitle_Ar', 'rsSubTitle_En',
  'fsTitle_Ar', 'fsTitle_En', 'fsSubTitle_Ar', 'fsSubTitle_En',
  'lName_Ar', 'lName_En', 'lSubName_Ar', 'lSubName_En',
  'twiterLink', 'linkedInLink', 'facebookLink', 'githubLink', 'tiktokLink', 'instgramLink',
  'whatsappLink', 'youtubeLink', 'address', 'address_En', 'ourNumbers',
] as const;
export const homeFlagKeys = [
  'showRecentlyArrived', 'showTodayOffer', 'showBestSeller', 'showOurProgrammesInHome',
  'showHowWeWorkInHome', 'showArticlesInHome', 'showClientsInHome', 'showClientsReviews',
] as const;
export const homeNumberKeys = ['defaultProgrammId', 'homeArticlesCount', 'homeClientsCount'] as const;
export type HomeTextKey = typeof homeTextKeys[number];
export type HomeFlagKey = typeof homeFlagKeys[number];
export type HomeNumberKey = typeof homeNumberKeys[number];

export type HomeSettingsDto = {id: number} & Record<HomeTextKey, string | null>
  & Record<HomeFlagKey, boolean | null> & Record<HomeNumberKey, number | null>;
export type HomeImageKind = 'landing' | 'work';
export interface HomeImage { path: string | null; title: string | null; description: string | null }
export interface HomeImageDto { base64String: string; photoTitle: string; photoDiscription: string }
export interface AdminHomeSettings { fields: HomeSettingsDto; landing: HomeImage; work: HomeImage }
export interface HomeProgramOption { id: number; name: string }

