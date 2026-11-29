import React, { useState } from 'react';
import { BookOpen, Copy, Download, Play, Search } from 'lucide-react';
import type { ContentItem, ContentSection, Language } from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { filterContentItems, formatAcademicCitation } from '../utils/searchAndFilter';

interface ContentSectionViewProps {
  lang: Language;
  section: ContentSection;
  items: ContentItem[];
  onOpenItem: (item: ContentItem) => void;
  onNotify: (msg: string) => void;
}

export function ContentSectionView({
  lang,
  section,
  items,
  onOpenItem,
  onNotify,
}: ContentSectionViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const meta = SECTION_META[section];
  const sectionItems = items.filter((i) => i.section === section && i.status === 'published');
  const categories = Array.from(
    new Set(
      sectionItems
        .map((i) => (lang === 'ar' ? i.categoryAr : i.categoryEn))
        .filter(Boolean)
    )
  );

  const filtered = filterContentItems(items, {
    section,
    category: categoryFilter,
    query,
    lang,
  });

  const handleCopyCitation = (item: ContentItem) => {
    navigator.clipboard?.writeText(formatAcademicCitation(item, lang));
    onNotify(lang === 'ar' ? 'تم نسخ الاقتباس الأكاديمي.' : 'Academic citation copied.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="border-b border-[#101C32]/10 dark:border-white/10 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
            {lang === 'ar' ? meta.subtitleAr : meta.subtitleEn}
          </div>
          <h1 className="text-3xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
            {lang === 'ar' ? meta.titleAr : meta.titleEn}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {lang === 'ar' ? meta.descAr : meta.descEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={lang === 'ar' ? 'بحث داخل القسم' : 'Search within section'}
              placeholder={lang === 'ar' ? 'ابحث بالعنوان أو الكلمات...' : 'Search title or keywords...'}
              className="h-10 ps-9 pe-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-white dark:bg-[#131F36] text-xs text-[#101C32] dark:text-[#F8F5ED] focus:outline-none focus:ring-2 focus:ring-[#075B50]"
            />
          </div>

          {categories.length > 0 && (
            <select
              aria-label={lang === 'ar' ? 'تصفية حسب التصنيف' : 'Filter by category'}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-white dark:bg-[#131F36] text-xs text-[#101C32] dark:text-[#F8F5ED]"
            >
              <option value="all">{lang === 'ar' ? 'كافة التصنيفات' : 'All Categories'}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 text-center space-y-3">
          <BookOpen className="w-10 h-10 mx-auto text-[#C5A15B]" />
          <h2 className="text-lg font-bold text-[#101C32] dark:text-[#F8F5ED]">
            {lang === 'ar' ? 'لا توجد مواد مطابقة للبحث' : 'No matching items found'}
          </h2>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-1.5">
                  {(item.categoryAr || item.categoryEn) && (
                    <>
                      <span className="font-semibold text-[#075B50] dark:text-[#C5A15B]">
                        {lang === 'ar' ? item.categoryAr : item.categoryEn}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{item.date}</span>
                  {item.duration && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{item.duration}</span>
                    </>
                  )}
                </div>

                <h2 className="text-base font-bold text-[#101C32] dark:text-[#F8F5ED] leading-snug">
                  {lang === 'ar' ? item.titleAr : item.titleEn}
                </h2>

                <p className="text-xs text-slate-500 dark:text-slate-400">{item.author}</p>

                {(item.summaryAr || item.summaryEn) && (
                  <p className="text-xs sm:text-sm text-[#252A30] dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {lang === 'ar' ? item.summaryAr : item.summaryEn}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 space-y-3">
                {(item.fileSize || item.downloads > 0) && (
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      {item.fileSize && <span dir="ltr">{item.fileSize}</span>}
                      {item.fileSize && ' · '}
                      {item.downloads} {lang === 'ar' ? 'تنزيل' : 'downloads'}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    {section === 'lectures' ? (
                      <Play className="w-3.5 h-3.5" />
                    ) : item.fileUrl ? (
                      <Download className="w-3.5 h-3.5" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === 'ar' ? 'قراءة وتصفح' : 'Open Item'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyCitation(item)}
                    aria-label={lang === 'ar' ? `نسخ اقتباس ${item.titleAr}` : `Copy citation for ${item.titleEn}`}
                    title={lang === 'ar' ? 'نسخ الاقتباس العلمي' : 'Copy Citation'}
                    className="h-9 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 hover:bg-[#101C32]/5 dark:hover:bg-white/10 text-[#101C32] dark:text-[#F8F5ED] text-xs inline-flex items-center justify-center"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
