export interface ServiceItem {
  image?: string;
  id: number;
  title: string;
  description: string;
  category: string;
  ctaLabel: string;
  route: string;
  tags: string[];
  icon: 'pos' | 'restaurant' | 'erp' | 'code' | 'hardware' | 'support';
  spanClass: string;
  featured?: boolean;
}
