import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  FileText,
  Globe,
  Library,
  Menu,
  Moon,
  Newspaper,
  Phone,
  Search,
  Shield,
  Sparkles,
  Sun,
  Video,
  X,
} from 'lucide-react';
import type { ContentSection, Language, Tab, Theme } from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { getPopulatedSections } from '../utils/searchAndFilter';
import { BrandMark } from './BrandLogo';

interface NavbarProps {
  lang: Language;
  theme: Theme;
  currentTab: Tab;
  sectionCounts: Record<ContentSection, number>;
  onNavigate: (tab: Tab) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

const SECTION_ICONS: Record<ContentSection, React.ReactNode> = {
  library: <Library className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />,
  research: <FileText className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />,
  comparative: <BookOpen className="w-4 h-4 text-[#C5A15B]" />,
  dialogue: <Globe className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />,
  lectures: <Video className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />,
  articles: <Newspaper className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />,
};

export function Navbar({
  lang,
  theme,
  currentTab,
  sectionCounts,
  onNavigate,
  onToggleLang,
  onToggleTheme,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeSections = getPopulatedSections(sectionCounts);
  const hasDynamicSections = activeSections.length > 0;
  const isDynamicTabActive = activeSections.includes(currentTab as ContentSection);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigateAndClose = (tab: Tab) => {
    onNavigate(tab);
    setMenuOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#101C32]/10 dark:border-white/10 bg-[#F8F5ED]/95 dark:bg-[#0B1324]/95 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Geometric Crest & Typographic Name */}
        <button
          type="button"
          onClick={() => navigateAndClose('home')}
          className="flex items-center gap-2 sm:gap-3 min-w-0 shrink focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B50] rounded-lg py-1"
          aria-label={lang === 'ar' ? 'الصفحة الرئيسية - الدكتور عبدالرحمن موسى كودي' : 'Home - Dr. Abdulrahman Musa Kudi'}
        >
          <BrandMark className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
          <span className="font-bold text-xs sm:text-base tracking-tight text-[#101C32] dark:text-[#F8F5ED] truncate max-w-[145px] sm:max-w-none">
            {lang === 'ar' ? 'د. عبدالرحمن موسى كودي' : 'Dr. Abdulrahman Musa Kudi'}
          </span>
        </button>

        {/* Zone 2: Desktop Navigation (Strictly hides empty sections) */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => navigateAndClose('home')}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
              currentTab === 'home'
                ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
            }`}
          >
            {lang === 'ar' ? 'الرئيسية' : 'Home'}
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('about')}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
              currentTab === 'about'
                ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
            }`}
          >
            {lang === 'ar' ? 'السيرة العلمية' : 'Biography'}
          </button>

          {hasDynamicSections && activeSections.length <= 2 && activeSections.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => navigateAndClose(sec)}
              className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                currentTab === sec
                  ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                  : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
              }`}
            >
              {lang === 'ar' ? SECTION_META[sec].titleAr : SECTION_META[sec].titleEn}
            </button>
          ))}

          {hasDynamicSections && activeSections.length > 2 && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 flex items-center gap-1.5 transition-colors ${
                  isDynamicTabActive
                    ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                    : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
                }`}
              >
                <span>{lang === 'ar' ? 'الأقسام المنشورة' : 'Knowledge Hub'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
              </button>

              {menuOpen && (
                <div className="absolute top-full mt-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-[540px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/15 dark:border-white/15 shadow-xl p-4 z-50">
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeSections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => navigateAndClose(sec)}
                        className={`p-3 rounded-xl text-start transition-colors flex items-start gap-3 border ${
                          currentTab === sec
                            ? 'bg-[#075B50]/10 dark:bg-[#C5A15B]/10 border-[#075B50]/30 dark:border-[#C5A15B]/30'
                            : 'border-transparent hover:bg-[#F8F5ED] dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">{SECTION_ICONS[sec]}</div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#101C32] dark:text-[#F8F5ED]">
                            {lang === 'ar' ? SECTION_META[sec].titleAr : SECTION_META[sec].titleEn}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {sectionCounts[sec]} {lang === 'ar' ? 'مواد منشورة' : 'published'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => navigateAndClose('assistant')}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 inline-flex items-center gap-1.5 transition-colors ${
              currentTab === 'assistant'
                ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A15B]" />
            <span>{lang === 'ar' ? 'المساعد الذكي' : 'AI Assistant'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('contact')}
            className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
              currentTab === 'contact'
                ? 'border-[#075B50] dark:border-[#C5A15B] text-[#075B50] dark:text-[#C5A15B] font-semibold'
                : 'border-transparent text-[#252A30] dark:text-slate-300 hover:text-[#075B50] dark:hover:text-[#C5A15B]'
            }`}
          >
            {lang === 'ar' ? 'التواصل' : 'Contact'}
          </button>
        </nav>

        {/* Zone 3: Utilities & Primary Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {hasDynamicSections && (
            <button
              type="button"
              onClick={() => navigateAndClose('search')}
              aria-label={lang === 'ar' ? 'البحث العلمي' : 'Scientific Search'}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border border-[#101C32]/15 dark:border-white/15 text-[#101C32] dark:text-[#F8F5ED] hover:bg-[#101C32]/5 dark:hover:bg-white/10 transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'ar' ? 'تبديل اللغة إلى الإنجليزية' : 'Switch language to Arabic'}
            className="h-9 sm:h-10 px-2.5 sm:px-3 text-xs font-semibold rounded-lg border border-[#C5A15B]/60 text-[#101C32] dark:text-[#F8F5ED] hover:bg-[#C5A15B]/15 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'EN' : 'العربية'}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark'
                ? lang === 'ar'
                  ? 'تفعيل الوضع النهاري'
                  : 'Switch to light mode'
                : lang === 'ar'
                  ? 'تفعيل الوضع الليلي'
                  : 'Switch to dark mode'
            }
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border border-[#101C32]/15 dark:border-white/15 text-[#101C32] dark:text-[#F8F5ED] hover:bg-[#101C32]/5 dark:hover:bg-white/10 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#C5A15B]" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('assistant')}
            className="hidden sm:inline-flex items-center gap-2 h-10 px-4 text-xs font-semibold text-[#F8F5ED] bg-[#075B50] hover:bg-[#064A41] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A15B]" />
            <span>{lang === 'ar' ? 'المساعد العلمي' : 'AI Assistant'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('admin')}
            aria-label={lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}
            title={lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}
            className={`hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors ${
              currentTab === 'admin'
                ? 'bg-[#101C32] text-[#C5A15B] border-[#101C32] dark:bg-[#C5A15B] dark:text-[#101C32]'
                : 'border-[#101C32]/15 dark:border-white/15 text-[#101C32] dark:text-[#F8F5ED] hover:bg-[#101C32]/5 dark:hover:bg-white/10'
            }`}
          >
            <Shield className="w-4 h-4" />
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={lang === 'ar' ? 'قائمة التنقل' : 'Toggle navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg border border-[#101C32]/15 dark:border-white/15 text-[#101C32] dark:text-[#F8F5ED]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#101C32]/10 dark:border-white/10 bg-[#F8F5ED] dark:bg-[#0B1324] px-4 py-4 space-y-2 max-h-[75vh] overflow-y-auto">
          {[
            { tab: 'home' as Tab, labelAr: 'الرئيسية', labelEn: 'Home' },
            { tab: 'about' as Tab, labelAr: 'السيرة العلمية', labelEn: 'Scientific Biography' },
            ...activeSections.map((sec) => ({
              tab: sec as Tab,
              labelAr: SECTION_META[sec].titleAr,
              labelEn: SECTION_META[sec].titleEn,
            })),
            { tab: 'assistant' as Tab, labelAr: 'المساعد العلمي لمقارنة الأديان', labelEn: 'Comparative Religion AI' },
            { tab: 'contact' as Tab, labelAr: 'التواصل', labelEn: 'Contact' },
            ...(hasDynamicSections ? [{ tab: 'search' as Tab, labelAr: 'البحث العلمي', labelEn: 'Scientific Search' }] : []),
            { tab: 'admin' as Tab, labelAr: 'لوحة الإدارة', labelEn: 'Admin Console' },
          ].map((item) => (
            <button
              key={item.tab}
              type="button"
              onClick={() => navigateAndClose(item.tab)}
              className={`w-full text-start px-4 py-3 rounded-xl text-sm font-medium transition-colors flex items-center justify-between ${
                currentTab === item.tab
                  ? 'bg-[#075B50] text-white'
                  : 'text-[#101C32] dark:text-[#F8F5ED] hover:bg-[#101C32]/5 dark:hover:bg-white/5'
              }`}
            >
              <span>{lang === 'ar' ? item.labelAr : item.labelEn}</span>
              {item.tab === 'contact' && <Phone className="w-4 h-4 opacity-70" />}
              {item.tab === 'assistant' && <Sparkles className="w-4 h-4 text-[#C5A15B]" />}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
