export type CatalogKind = 'categories' | 'brands';

export interface CatalogEntry {
  id: number;
  nameAr: string;
  nameEn: string;
  photo: string | null;
  productCount: number | null;
}

export interface CatalogDirectory {
  entries: CatalogEntry[];
  publicFallback: boolean;
}

export function catalogId(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function catalogQuery(kind: CatalogKind, entry: CatalogEntry) {
  return kind === 'categories'
    ? { categoryId: entry.id, categoryName: entry.nameAr || entry.nameEn }
    : { brandId: entry.id, brandName: entry.nameAr || entry.nameEn };
}
