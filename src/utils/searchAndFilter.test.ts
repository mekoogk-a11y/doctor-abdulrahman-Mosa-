import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterContentItems,
  formatAcademicCitation,
  getPopulatedSections,
  validateContactInput,
} from './searchAndFilter';
import type { ContentItem } from '../types/platform';

const SAMPLE_ITEMS: ContentItem[] = [
  {
    id: 'item-1',
    section: 'comparative',
    titleAr: 'مدخل في مقارنة الأديان',
    titleEn: 'Introduction to Comparative Religion',
    summaryAr: 'ملخص الدراسة',
    summaryEn: 'Study summary',
    bodyAr: 'نص الدراسة حول التوحيد والمصادر',
    bodyEn: 'Body text on monotheism',
    categoryAr: 'مقارنة الأديان',
    categoryEn: 'Comparative Religion',
    author: 'الدكتور عبدالرحمن موسى كودي',
    itemType: 'study',
    language: 'both',
    fileUrl: '',
    fileSize: '',
    externalUrl: '',
    duration: '',
    references: [],
    tags: ['توحيد'],
    status: 'published',
    downloads: 0,
    views: 0,
    date: '2025-05-01',
  },
  {
    id: 'item-2',
    section: 'library',
    titleAr: 'مسودة غير منشورة',
    titleEn: 'Draft Item',
    summaryAr: 'مسودة',
    summaryEn: 'Draft',
    bodyAr: '',
    bodyEn: '',
    categoryAr: 'الكتب',
    categoryEn: 'Books',
    author: 'الدكتور عبدالرحمن موسى كودي',
    itemType: 'book',
    language: 'ar',
    fileUrl: '',
    fileSize: '',
    externalUrl: '',
    duration: '',
    references: [],
    tags: [],
    status: 'draft',
    downloads: 0,
    views: 0,
    date: '2025-05-02',
  },
];

test('getPopulatedSections omits empty sections strictly', () => {
  const empty = getPopulatedSections({
    library: 0,
    research: 0,
    comparative: 0,
    dialogue: 0,
    lectures: 0,
    articles: 0,
  });
  assert.deepEqual(empty, []);

  const partial = getPopulatedSections({
    library: 2,
    research: 0,
    comparative: 1,
    dialogue: 0,
    lectures: 0,
    articles: 3,
  });
  assert.deepEqual(partial, ['library', 'comparative', 'articles']);
});

test('filterContentItems excludes drafts and matches bilingual queries', () => {
  const all = filterContentItems(SAMPLE_ITEMS, { section: 'all' });
  assert.equal(all.length, 1);
  assert.equal(all[0].id, 'item-1');

  const hit = filterContentItems(SAMPLE_ITEMS, { query: 'monotheism', lang: 'en' });
  assert.equal(hit.length, 1);
});

test('formatAcademicCitation builds Arabic and English citations', () => {
  const ar = formatAcademicCitation(SAMPLE_ITEMS[0], 'ar');
  assert.match(ar, /2025/);
  assert.match(ar, /الدكتور عبدالرحمن موسى كودي/);

  const en = formatAcademicCitation(SAMPLE_ITEMS[0], 'en');
  assert.match(en, /Introduction to Comparative Religion/);
});

test('validateContactInput validates required fields and email format', () => {
  assert.equal(
    validateContactInput({ name: 'Ali', email: 'bad', subject: 'S', message: 'M' }).errorKey,
    'invalid_email'
  );
  assert.equal(
    validateContactInput({ name: '', email: 'a@b.com', subject: 'S', message: 'M' }).errorKey,
    'missing_fields'
  );
  assert.equal(
    validateContactInput({ name: 'Ali', email: 'a@b.com', subject: 'Sub', message: 'Msg' }).valid,
    true
  );
});
