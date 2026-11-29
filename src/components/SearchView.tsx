import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FileText, Search } from 'lucide-react';
import type { ContentItem, ContentSection, Language, RagCitation } from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { filterContentItems, getPopulatedSections } from '../utils/searchAndFilter';

interface SearchViewProps {
  lang: Language;
  items: ContentItem[];
  sectionCounts: Record<ContentSection, number>;
  initialQuery: string;
  onOpenItem: (item: ContentItem) => void;
}

export function SearchView({
  lang,
  items,
  sectionCounts,
  initialQuery,
  onOpenItem,
}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [sectionFilter, setSectionFilter] = useState<ContentSection | 'all'>('all');
  const [languageFilter, setLanguageFilter] = useState<'all' | 'ar' | 'en'>('all');
  const [searching, setSearching] = useState(false);
  const [serverItems, setServerItems] = useState<ContentItem[] | null>(null);
  const [ragMatches, setRagMatches] = useState<RagCitation[]>([]);

  const activeSections = getPopulatedSections(sectionCounts);
  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();

    if (!trimmed) {
      setServerItems(null);
      setRagMatches([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({
          q: trimmed,
          section: sectionFilter,
        });
        const res = await fetch(`/api/search?${params.toString()}`);
        if (res.ok && active) {
          const data = await res.json();
          setServerItems(Array.isArray(data.items) ? data.items : null);
          setRagMatches(Array.isArray(data.ragMatches) ? data.ragMatches : []);
        }
      } catch {
        if (active) {
          setServerItems(null);
          setRagMatches([]);
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, sectionFilter]);

  const baseItems =
    serverItems !== null
      ? serverItems
      : filterContentItems(items, {
          section: sectionFilter,
          query,
          lang,
        });

  const filteredItems = baseItems.filter((item) => {
    if (item.status !== 'published') return false;
    if (sectionFilter !== 'all' && item.section !== sectionFilter) return false;
    if (languageFilter !== 'all' && item.language !== 'both' && item.language !== languageFilter) {
      return false;
    }
    return true;
  });

  const handleOpenCitationDoc = (docId: string) => {
    const found = items.find((i) => i.id === docId) || filteredItems.find((i) => i.id === docId);
    if (found) onOpenItem(found);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="space-y-2 border-b border-[#101C32]/10 dark:border-white/10 pb-6">
        <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
          {lang === 'ar' ? 'الفهرسة والبحث العلمي' : 'Academic & PDF Content Indexing'}
        </div>
        <h1 className="text-3xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
          {lang === 'ar' ? 'محرك البحث العلمي' : 'Scientific Search Engine'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'ar'
            ? 'ابحث في المواد العلمية المنشورة وفي نصوص ملفات PDF المفهرسة حسب رقم الصفحة.'
            : 'Search across published scholarly works and page-indexed PDF documents.'}
        </p>
      </header>

      {/* Search & Filter Controls */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={lang === 'ar' ? 'كلمة البحث العلمي' : 'Search keyword'}
            placeholder={
              lang === 'ar'
                ? 'أدخل كلمة البحث، اسم الكتاب، أو مفردة داخل ملف PDF...'
                : 'Enter keyword, book title, or phrase inside indexed PDFs...'
            }
            className="w-full h-12 ps-11 pe-4 rounded-xl border border-[#101C32]/20 dark:border-white/20 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm text-[#101C32] dark:text-[#F8F5ED] focus:outline-none focus:ring-2 focus:ring-[#075B50]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            aria-label={lang === 'ar' ? 'القسم العلمي' : 'Content Section'}
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value as ContentSection | 'all')}
            className="h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs text-[#101C32] dark:text-[#F8F5ED]"
          >
            <option value="all">{lang === 'ar' ? 'كافة الأقسام المنشورة' : 'All Published Sections'}</option>
            {activeSections.map((sec) => (
              <option key={sec} value={sec}>
                {lang === 'ar' ? SECTION_META[sec].titleAr : SECTION_META[sec].titleEn}
              </option>
            ))}
          </select>

          <select
            aria-label={lang === 'ar' ? 'لغة المادة' : 'Content Language'}
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value as 'all' | 'ar' | 'en')}
            className="h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs text-[#101C32] dark:text-[#F8F5ED]"
          >
            <option value="all">{lang === 'ar' ? 'كل اللغات' : 'All Languages'}</option>
            <option value="ar">{lang === 'ar' ? 'العربية' : 'Arabic'}</option>
            <option value="en">{lang === 'ar' ? 'الإنجليزية' : 'English'}</option>
          </select>
        </div>
      </div>

      {/* RAG PDF Page Excerpts */}
      {ragMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[#075B50] dark:text-[#C5A15B] flex items-center gap-2">
            <FileText className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? `مقتطفات مطابقة من نصوص ملفات PDF (${ragMatches.length})`
                : `Indexed PDF Page Matches (${ragMatches.length})`}
            </span>
          </h2>
          <div className="space-y-3">
            {ragMatches.map((match, idx) => (
              <div
                key={`${match.documentId}-${match.page}-${idx}`}
                className="p-4 rounded-xl bg-[#F2ECE0]/70 dark:bg-[#131F36] border border-[#C5A15B]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-bold text-[#101C32] dark:text-[#F8F5ED]">
                    {match.title} ·{' '}
                    <span className="text-[#075B50] dark:text-[#C5A15B]">
                      {lang === 'ar' ? `صفحة ${match.page}` : `Page ${match.page}`}
                    </span>
                  </div>
                  <p className="text-xs text-[#252A30] dark:text-slate-300 leading-relaxed line-clamp-2">
                    {match.excerpt}
                  </p>
                </div>
                {items.some((i) => i.id === match.documentId) && (
                  <button
                    type="button"
                    onClick={() => handleOpenCitationDoc(match.documentId)}
                    className="px-3.5 py-2 rounded-lg bg-[#075B50] text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1.5"
                  >
                    <span>{lang === 'ar' ? 'فتح الوثيقة' : 'Open Document'}</span>
                    <DirArrow className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Matching Published Items */}
      <div className="space-y-4">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          {searching
            ? lang === 'ar'
              ? 'جاري البحث...'
              : 'Searching...'
            : lang === 'ar'
              ? `عدد المواد المنشورة المطابقة: ${filteredItems.length}`
              : `Matching published items: ${filteredItems.length}`}
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 text-center space-y-2">
            <BookOpen className="w-8 h-8 mx-auto text-[#C5A15B]" />
            <p className="text-sm font-semibold text-[#101C32] dark:text-[#F8F5ED]">
              {activeSections.length === 0
                ? lang === 'ar'
                  ? 'لم تُنشر مواد علمية في المكتبة بعد'
                  : 'No scholarly items have been published yet'
                : lang === 'ar'
                  ? 'لا توجد نتائج مطابقة'
                  : 'No matching results'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeSections.length === 0
                ? lang === 'ar'
                  ? 'تظهر المواد العلمية هنا فور إضافتها ونشرها عبر لوحة الإدارة.'
                  : 'Published items will appear here as soon as they are added in the Admin Console.'
                : lang === 'ar'
                  ? 'حاول استخدام كلمات مفتاحية أعم أو تغيير الفلاتر.'
                  : 'Try broader keywords or adjust filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#075B50] dark:text-[#C5A15B]">
                      {lang === 'ar' ? SECTION_META[item.section].titleAr : SECTION_META[item.section].titleEn}
                    </span>
                    {(item.categoryAr || item.categoryEn) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{lang === 'ar' ? item.categoryAr : item.categoryEn}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.date}</span>
                  </div>
                  <h2 className="text-base font-bold text-[#101C32] dark:text-[#F8F5ED]">
                    {lang === 'ar' ? item.titleAr : item.titleEn}
                  </h2>
                  {(item.summaryAr || item.summaryEn) && (
                    <p className="text-xs text-[#252A30] dark:text-slate-300 line-clamp-2">
                      {lang === 'ar' ? item.summaryAr : item.summaryEn}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenItem(item)}
                  className="px-4 py-2 rounded-lg border border-[#101C32]/15 dark:border-white/15 hover:border-[#075B50] text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>{lang === 'ar' ? 'فتح المصدر' : 'Open'}</span>
                  <DirArrow className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
