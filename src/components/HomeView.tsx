import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  Library,
  MessageSquareText,
  Phone,
  Play,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react';
import type {
  ContentItem,
  ContentSection,
  Language,
  ProfileData,
  Tab,
} from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { getPopulatedSections } from '../utils/searchAndFilter';
import { ArchitecturalPattern, BrandMark } from './BrandLogo';

interface HomeViewProps {
  lang: Language;
  profile: ProfileData;
  items: ContentItem[];
  sectionCounts: Record<ContentSection, number>;
  aiConfigured: boolean;
  onNavigate: (tab: Tab) => void;
  onOpenItem: (item: ContentItem) => void;
}

export function HomeView({
  lang,
  profile,
  items,
  sectionCounts,
  aiConfigured,
  onNavigate,
  onOpenItem,
}: HomeViewProps) {
  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const activeSections = getPopulatedSections(sectionCounts);
  const hasLibrary = (sectionCounts.library || 0) > 0 || (sectionCounts.research || 0) > 0;
  const hasLectures = (sectionCounts.lectures || 0) > 0;

  return (
    <div className="space-y-20 pb-20">
      {/* 1. HERO SECTION: Deep Midnight Navy Architectural Stage */}
      <section className="relative overflow-hidden bg-[#101C32] text-[#F8F5ED] border-b border-[#C5A15B]/25">
        <ArchitecturalPattern opacity={0.11} />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            {/* Primary Editorial Column */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium tracking-wide text-[#C5A15B] space-y-1">
                <div>
                  <span>{profile.nameAr}</span>
                  <span className="mx-2 text-[#C5A15B]/50" aria-hidden="true">·</span>
                  <span className="font-sans">{profile.nameEn}</span>
                </div>
                <div className="text-slate-300">
                  {lang === 'ar' ? profile.specializationAr : profile.specializationEn}
                </div>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold leading-[1.2] text-[#F8F5ED] text-balance">
                {lang === 'ar' ? profile.mottoAr : profile.mottoEn}
              </h1>

              <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                {lang === 'ar' ? profile.shortBioAr : profile.shortBioEn}
              </p>

              {/* Hero Actions: Always verified destinations; Library & Lectures appear dynamically when populated */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('assistant')}
                  className="h-12 px-6 rounded-xl bg-[#075B50] hover:bg-[#086d60] text-[#F8F5ED] text-sm font-semibold transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#C5A15B]" />
                  <span>{lang === 'ar' ? 'المساعد العلمي لمقارنة الأديان' : 'Comparative Religion AI'}</span>
                </button>

                {hasLibrary && (
                  <button
                    type="button"
                    onClick={() => onNavigate(sectionCounts.library > 0 ? 'library' : 'research')}
                    className="h-12 px-6 rounded-xl border border-[#C5A15B]/50 hover:bg-[#C5A15B]/15 text-[#F8F5ED] text-sm font-semibold transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
                  >
                    <Library className="w-4 h-4 text-[#C5A15B]" />
                    <span>{lang === 'ar' ? 'استكشف المكتبة العلمية' : 'Explore Library'}</span>
                  </button>
                )}

                {hasLectures && (
                  <button
                    type="button"
                    onClick={() => onNavigate('lectures')}
                    className="h-12 px-6 rounded-xl border border-[#F8F5ED]/30 hover:bg-white/10 text-[#F8F5ED] text-sm font-semibold transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
                  >
                    <Video className="w-4 h-4 text-[#C5A15B]" />
                    <span>{lang === 'ar' ? 'المحاضرات المرئية' : 'Watch Lectures'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="h-12 px-5 rounded-xl border border-white/20 hover:bg-white/10 text-sm font-semibold text-[#C5A15B] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'السيرة العلمية' : 'Academic Biography'}</span>
                </button>
              </div>
            </div>

            {/* Institutional Frame Column */}
            <div className="lg:col-span-5 flex items-stretch">
              <div className="w-full rounded-2xl bg-[#152440]/90 border border-[#C5A15B]/30 p-7 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="flex items-center gap-4 pb-5 border-b border-white/10">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={lang === 'ar' ? profile.nameAr : profile.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-[#C5A15B]/50 shrink-0"
                    />
                  ) : (
                    <BrandMark className="w-16 h-16 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-lg font-bold text-[#F8F5ED]">
                      {lang === 'ar' ? profile.nameAr : profile.nameEn}
                    </div>
                    <div className="text-xs text-[#C5A15B] mt-1">
                      {lang === 'ar' ? 'المنصة المعرفية الرسمية' : 'Official Knowledge Platform'}
                    </div>
                  </div>
                </div>

                <dl className="space-y-3 text-xs sm:text-sm">
                  {(lang === 'ar' ? profile.verifiedRolesAr : profile.verifiedRolesEn).map((role, idx) => (
                    <div
                      key={idx}
                      className="flex items-baseline gap-3 pb-2.5 border-b border-white/10 last:border-b-0 last:pb-0"
                    >
                      <dt className="text-[#C5A15B] font-mono tabular-nums text-xs shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </dt>
                      <dd className="text-slate-100 leading-snug">{role}</dd>
                    </div>
                  ))}
                </dl>

                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                  <a
                    href={`tel:${profile.sudanPhone.replace(/\s+/g, '')}`}
                    className="hover:text-[#C5A15B] transition-colors tabular-nums"
                  >
                    {lang === 'ar' ? 'السودان:' : 'Sudan:'}{' '}
                    <span dir="ltr" className="inline-block">{profile.sudanPhone}</span>
                  </a>
                  <a
                    href={`tel:${profile.nzPhone.replace(/\s+/g, '')}`}
                    className="hover:text-[#C5A15B] transition-colors tabular-nums"
                  >
                    {lang === 'ar' ? 'نيوزيلندا:' : 'New Zealand:'}{' '}
                    <span dir="ltr" className="inline-block">{profile.nzPhone}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SCIENTIFIC ASSISTANT & VERIFIED PROFILE SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Verified Profile Summary */}
          <div className="lg:col-span-5 p-8 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
                {lang === 'ar' ? 'التعريف العلمي الموثق' : 'Verified Scholarly Profile'}
              </div>
              <h2 className="text-2xl font-bold text-[#101C32] dark:text-[#F8F5ED] text-balance">
                {lang === 'ar' ? profile.specializationAr : profile.specializationEn}
              </h2>
              <p className="text-sm text-[#252A30] dark:text-slate-300 leading-relaxed">
                {lang === 'ar' ? profile.shortBioAr : profile.shortBioEn}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#075B50] dark:text-[#C5A15B] hover:underline"
              >
                <span>{lang === 'ar' ? 'السيرة العلمية والمهنية' : 'View Scientific Biography'}</span>
                <DirArrow className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Dedicated AI Assistant Showcase */}
          <div className="lg:col-span-7 p-8 rounded-2xl bg-[#101C32] text-[#F8F5ED] border border-[#C5A15B]/25 relative overflow-hidden flex flex-col justify-between space-y-6">
            <ArchitecturalPattern opacity={0.07} />
            <div className="relative space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C5A15B]">
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'الذكاء الاصطناعي التخصصي' : 'Specialized Scholarly AI'}</span>
                </div>
                <span className="text-xs text-slate-300">
                  {aiConfigured
                    ? lang === 'ar'
                      ? 'متصل بخدمة Gemini API'
                      : 'Connected to Gemini API'
                    : lang === 'ar'
                      ? 'بانتظار ضبط GEMINI_API_KEY على الخادم'
                      : 'Awaiting GEMINI_API_KEY on server'}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-balance">
                {lang === 'ar'
                  ? 'المساعد العلمي لمقارنة الأديان'
                  : 'Islamic Comparative Religion AI Assistant'}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'أداة بحثية حوارية تجيب عن أسئلة مقارنة الأديان والعقائد والنصوص وحوار الحضارات وفق المنهج الإسلامي العلمي، مع فصل المصادر المرفوعة في المكتبة عن المعرفة العامة.'
                  : 'A specialized research assistant answering comparative religion, scripture, and dialogue of civilizations inquiries from an Islamic scholarly perspective, strictly distinguishing library sources from general knowledge.'}
              </p>
            </div>

            <div className="relative flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="h-11 px-6 rounded-xl bg-[#C5A15B] hover:bg-[#b5924c] text-[#101C32] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <MessageSquareText className="w-4 h-4" />
                <span>{lang === 'ar' ? 'فتح المساعد العلمي' : 'Open Scientific Assistant'}</span>
              </button>
              <span className="text-xs text-slate-400">
                {lang === 'ar'
                  ? 'مرجعية إسلامية · احترام لجميع الأديان · توثيق علمي'
                  : 'Islamic methodology · Respectful dialogue · Verified citations'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PUBLISHED CONTENT SHOWCASES (Rendered strictly when real published items exist) */}
      {activeSections.map((section) => {
        const meta = SECTION_META[section];
        const secItems = items.filter((i) => i.section === section && i.status === 'published').slice(0, 3);
        if (secItems.length === 0) return null;

        return (
          <section key={section} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#101C32]/10 dark:border-white/10 pb-4">
              <div>
                <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
                  {lang === 'ar' ? meta.subtitleAr : meta.subtitleEn}
                </div>
                <h2 className="text-2xl font-bold text-[#101C32] dark:text-[#F8F5ED] mt-1">
                  {lang === 'ar' ? meta.titleAr : meta.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(section)}
                className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B] hover:underline inline-flex items-center gap-1.5"
              >
                <span>{lang === 'ar' ? 'عرض جميع المواد' : 'View All'}</span>
                <DirArrow className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {secItems.map((item) => (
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
                    </div>

                    <h3 className="text-base font-bold text-[#101C32] dark:text-[#F8F5ED] leading-snug">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </h3>

                    {(item.summaryAr || item.summaryEn) && (
                      <p className="text-xs sm:text-sm text-[#252A30] dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {lang === 'ar' ? item.summaryAr : item.summaryEn}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.fileSize ? <span dir="ltr">{item.fileSize}</span> : item.author}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenItem(item)}
                      className="px-3.5 py-2 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white font-semibold transition-colors inline-flex items-center gap-1.5"
                    >
                      {section === 'lectures' ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : item.fileUrl ? (
                        <Download className="w-3.5 h-3.5" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'ar' ? 'فتح المادة' : 'Open'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      {/* 4. DIRECT COOPERATION & CONTACT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 lg:p-10 rounded-2xl bg-[#F2ECE0] dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-2 max-w-xl">
            <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
              {lang === 'ar' ? 'التعاون العلمي والاستضافة' : 'Scientific Cooperation & Hosting'}
            </div>
            <h2 className="text-2xl font-bold text-[#101C32] dark:text-[#F8F5ED] text-balance">
              {lang === 'ar'
                ? 'التواصل الرسمي للدعوات الجامعية والندوات العلمية'
                : 'Official Contact for University Lectures, Seminars & Inquiries'}
            </h2>
            <p className="text-sm text-[#252A30] dark:text-slate-300">
              {lang === 'ar'
                ? 'قنوات التواصل الرسمية المعتمدة في السودان ونيوزيلندا، أو عبر نموذج المراسلة المباشر.'
                : 'Verified communication lines in Sudan and New Zealand, or via the direct invitation form.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={`https://wa.me/${profile.sudanPhone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-4 rounded-xl bg-white dark:bg-[#0B1324] border border-[#101C32]/15 dark:border-white/15 text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] hover:border-[#075B50] inline-flex items-center gap-2 tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-[#075B50] dark:text-[#C5A15B]" />
              <span dir="ltr">{profile.sudanPhone}</span>
            </a>
            <a
              href={`https://wa.me/${profile.nzPhone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-4 rounded-xl bg-white dark:bg-[#0B1324] border border-[#101C32]/15 dark:border-white/15 text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] hover:border-[#075B50] inline-flex items-center gap-2 tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-[#075B50] dark:text-[#C5A15B]" />
              <span dir="ltr">{profile.nzPhone}</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="h-11 px-5 rounded-xl bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold transition-colors inline-flex items-center gap-2"
            >
              <span>{lang === 'ar' ? 'نموذج التواصل' : 'Contact Form'}</span>
              <DirArrow className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
