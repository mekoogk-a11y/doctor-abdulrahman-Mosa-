import type { ContentItem, ContentSection, Language } from '../types/platform';

export const CONTENT_SECTIONS_ORDER: ContentSection[] = [
  'library',
  'research',
  'comparative',
  'dialogue',
  'lectures',
  'articles',
];

export function getPopulatedSections(sectionCounts: Record<ContentSection, number>): ContentSection[] {
  return CONTENT_SECTIONS_ORDER.filter((sec) => (sectionCounts[sec] || 0) > 0);
}

export function filterContentItems(
  items: ContentItem[],
  options: {
    section?: ContentSection | 'all';
    category?: string;
    query?: string;
    lang?: Language;
  }
): ContentItem[] {
  const q = (options.query || '').trim().toLowerCase();
  const section = options.section || 'all';
  const category = options.category || 'all';

  return items.filter((item) => {
    if (item.status !== 'published') return false;
    if (section !== 'all' && item.section !== section) return false;
    const itemCat = options.lang === 'en' ? item.categoryEn : item.categoryAr;
    if (category !== 'all' && itemCat !== category) return false;
    if (!q) return true;
    return [
      item.titleAr,
      item.titleEn,
      item.summaryAr,
      item.summaryEn,
      item.bodyAr,
      item.bodyEn,
      item.author,
      item.categoryAr,
      item.categoryEn,
      ...item.tags,
    ].some((field) => (field || '').toLowerCase().includes(q));
  });
}

export function formatAcademicCitation(item: ContentItem, lang: Language): string {
  const year = (item.date || '').slice(0, 4) || String(new Date().getFullYear());
  if (lang === 'ar') {
    return `${item.author} (${year}). "${item.titleAr}". المنصة المعرفية الرسمية للدكتور عبدالرحمن موسى كودي.`;
  }
  return `${item.author} (${year}). "${item.titleEn || item.titleAr}". Dr. Abdulrahman Musa Kudi Official Knowledge Platform.`;
}

export function validateContactInput(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): { valid: boolean; errorKey?: 'missing_fields' | 'invalid_email' } {
  if (!input.name.trim() || !input.email.trim() || !input.subject.trim() || !input.message.trim()) {
    return { valid: false, errorKey: 'missing_fields' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(input.email.trim())) {
    return { valid: false, errorKey: 'invalid_email' };
  }
  return { valid: true };
}
