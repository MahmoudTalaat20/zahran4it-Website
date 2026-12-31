export type ContentSection = 'slides' | 'services' | 'clients' | 'reviews';
export type ContentFields = Record<string, string | null>;
export interface ContentField { key: string; label: string; multiline?: boolean; ltr?: boolean; required?: boolean }
export interface ContentSectionConfig {
  label: string; singular: string; description: string; endpoint: string; fields: ContentField[]; image: 'base64' | 'photo' | 'none';
}
const titles: ContentField[] = [
  {key:'title_Ar',label:'العنوان بالعربية',required:true}, {key:'title_En',label:'العنوان (English)',ltr:true},
  {key:'subTitle_Ar',label:'الوصف بالعربية',multiline:true}, {key:'subTitle_En',label:'الوصف (English)',multiline:true,ltr:true},
];
export const contentSections: Record<ContentSection, ContentSectionConfig> = {
  slides: {label:'صور السلايدر',singular:'صورة السلايدر',description:'الصور والعناوين التي تظهر في واجهة الصفحة الرئيسية.',endpoint:'LandSectionPhotos',fields:titles,image:'base64'},
  services: {label:'الخدمات الحالية',singular:'الخدمة',description:'الخدمات والأقسام التي تظهر في منظومة خدماتنا.',endpoint:'CurrentServices',fields:[...titles,
    {key:'iconUrl',label:'مسار أو رابط الأيقونة',ltr:true}, {key:'url',label:'رابط الخدمة',ltr:true}],image:'none'},
  clients: {label:'العملاء وشركاء النجاح',singular:'العميل',description:'بيانات العملاء والصور التي تظهر في قسم عملائنا.',endpoint:'Clients',image:'photo',fields:[
    {key:'name',label:'اسم العميل',required:true}, {key:'companyName',label:'اسم الشركة'}, {key:'activityName',label:'النشاط'},
    {key:'jobTitle_Ar',label:'المسمى الوظيفي بالعربية'}, {key:'jobTitle_En',label:'المسمى الوظيفي (English)',ltr:true}, {key:'phone',label:'رقم الهاتف',ltr:true}]},
  reviews: {label:'آراء العملاء',singular:'رأي العميل',description:'بيانات العميل والنشاط والبرنامج المستخدم كما يدعمها الخادم.',endpoint:'Reviews',image:'photo',fields:[
    {key:'clientName',label:'اسم العميل',required:true}, {key:'clientAddress',label:'العنوان'}, {key:'activityType',label:'نوع النشاط'},
    {key:'softwareName',label:'اسم البرنامج'}]},
};
export const contentKeys = Object.keys(contentSections) as ContentSection[];
export interface ContentRow { id: number; fields: ContentFields; photo: string | null; photoTitle: string; photoDescription: string }
export interface ContentPage { rows: ContentRow[]; total: number | null; more: boolean }
export interface ContentPhoto { base64String: string; photoTitle: string; photoDiscription: string }
export function emptyContent(section: ContentSection): ContentFields {
  return Object.fromEntries(contentSections[section].fields.map(f => [f.key,null]));
}

