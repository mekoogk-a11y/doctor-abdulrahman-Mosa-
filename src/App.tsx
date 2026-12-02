/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  ContentItem,
  ContentSection,
  HealthStatus,
  Language,
  PublicPlatformData,
  Tab,
  Theme,
} from './types/platform';
import { INITIAL_PLATFORM_DATA, SECTION_META } from './data/seedData';
import { CONTENT_SECTIONS_ORDER, getPopulatedSections } from './utils/searchAndFilter';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { AboutView } from './components/AboutView';
import { ContentSectionView } from './components/ContentSectionView';
import { AssistantView } from './components/AssistantView';
import { ContactView } from './components/ContactView';
import { SearchView } from './components/SearchView';
import { AdminDashboard } from './components/AdminDashboard';
import { ContentDetailModal } from './components/Modals';
import { BrandMark } from './components/BrandLogo';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [theme, setTheme] = useState<Theme>('light');
  const [currentTab, setCurrentTab] = useState<Tab>('home');

  const [platform, setPlatform] = useState<PublicPlatformData>(INITIAL_PLATFORM_DATA);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Admin auth token strictly in memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState({
    authenticated: false,
    needsBootstrap: false,
    envPasscodeConfigured: false,
  });

  // Active detail modal & search seed
  const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);
  const [searchSeedQuery, setSearchSeedQuery] = useState('');

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync URL ?tab=... if present on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as Tab | null;
    if (tabParam) {
      setCurrentTab(tabParam);
    }
  }, []);

  const fetchHealthOnly = useCallback(async (): Promise<HealthStatus | null> => {
    try {
      const healthRes = await fetch('/api/health');
      if (healthRes.ok) {
        const parsed = (await healthRes.json()) as HealthStatus;
        setHealth(parsed);
        return parsed;
      }
    } catch {
      // Ignore transient probe failure
    }
    return null;
  }, []);

  const fetchPlatformState = useCallback(async () => {
    try {
      const [platRes, healthRes, authRes] = await Promise.all([
        fetch('/api/platform'),
        fetch('/api/health'),
        fetch('/api/auth/status'),
      ]);
      if (platRes.ok) {
        const data = (await platRes.json()) as PublicPlatformData;
        if (data?.profile) setPlatform(data);
      }
      if (healthRes.ok) {
        setHealth((await healthRes.json()) as HealthStatus);
      }
      if (authRes.ok) {
        setAuthStatus(await authRes.json());
      }
    } catch {
      // Keep verified factual fallback profile
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlatformState();
  }, [fetchPlatformState]);

  // If FastAPI was still warming up on initial mount, poll /api/health briefly until resolved
  useEffect(() => {
    if (health !== null) return;
    let cancelled = false;
    let attempts = 0;
    const timer = window.setInterval(async () => {
      attempts += 1;
      const resolved = await fetchHealthOnly();
      if (resolved || cancelled || attempts >= 6) {
        window.clearInterval(timer);
      }
    }, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [health, fetchHealthOnly]);

  // Redirect off empty dynamic section if its published count is 0
  useEffect(() => {
    if (
      CONTENT_SECTIONS_ORDER.includes(currentTab as ContentSection) &&
      (platform.sectionCounts[currentTab as ContentSection] || 0) === 0
    ) {
      setCurrentTab('home');
    }
  }, [currentTab, platform.sectionCounts]);

  // Sync HTML lang, dir, and dark class
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [lang, theme]);

  const handleNavigate = (tab: Tab) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadItem = async (item: ContentItem) => {
    try {
      const res = await fetch(`/api/items/${item.id}/download`, { method: 'POST' });
      if (res.ok) {
        const updated = (await res.json()) as ContentItem;
        setPlatform((prev) => ({
          ...prev,
          items: prev.items.map((i) => (i.id === item.id ? updated : i)),
        }));
        setSelectedItem(updated);
      }
    } catch {
      // Ignore telemetry counter error
    }

    if (item.fileUrl && item.fileUrl !== '#') {
      const a = document.createElement('a');
      a.href = item.fileUrl;
      a.download = `${item.id}.pdf`;
      a.click();
    } else {
      const text = `${item.titleAr}\n${item.titleEn}\n\n${item.author} (${item.date})\n\n${item.summaryAr}\n\n${item.bodyAr}`;
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${item.id}-summary.txt`;
      a.click();
      URL.revokeObjectURL(url);
    }
    notify(lang === 'ar' ? 'بدأ تنزيل الملف العلمي.' : 'Academic download started.');
  };

  const populatedSections = getPopulatedSections(platform.sectionCounts);
  const isDynamicSectionTab = CONTENT_SECTIONS_ORDER.includes(currentTab as ContentSection);

  return (
    <div className="min-h-screen overflow-x-clip flex flex-col bg-[#F8F5ED] dark:bg-[#0B1324] text-[#252A30] dark:text-slate-100 transition-colors">
      <Navbar
        lang={lang}
        theme={theme}
        currentTab={currentTab}
        sectionCounts={platform.sectionCounts}
        onNavigate={handleNavigate}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-50 max-w-sm rounded-xl bg-[#101C32] text-[#F8F5ED] border border-[#C5A15B]/40 px-4 py-3 shadow-xl flex items-center gap-3 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-[#C5A15B] shrink-0" />
          <span className="flex-1">{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      )}

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'جاري تحميل المنصة المعرفية...' : 'Loading Knowledge Platform...'}
          </div>
        ) : (
          <>
            {currentTab === 'home' && (
              <HomeView
                lang={lang}
                profile={platform.profile}
                items={platform.items}
                sectionCounts={platform.sectionCounts}
                health={health}
                onNavigate={handleNavigate}
                onOpenItem={setSelectedItem}
              />
            )}

            {currentTab === 'about' && (
              <AboutView lang={lang} profile={platform.profile} onNavigate={handleNavigate} />
            )}

            {isDynamicSectionTab && (
              <ContentSectionView
                lang={lang}
                section={currentTab as ContentSection}
                items={platform.items}
                onOpenItem={setSelectedItem}
                onNotify={notify}
              />
            )}

            {currentTab === 'assistant' && (
              <AssistantView lang={lang} health={health} onRefreshHealth={fetchHealthOnly} />
            )}

            {currentTab === 'contact' && (
              <ContactView
                lang={lang}
                profile={platform.profile}
                onSubmitMessage={async (payload) => {
                  const res = await fetch('/api/messages', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                  });
                  return res.ok;
                }}
              />
            )}

            {currentTab === 'search' && (
              <SearchView
                lang={lang}
                items={platform.items}
                sectionCounts={platform.sectionCounts}
                initialQuery={searchSeedQuery}
                onOpenItem={setSelectedItem}
              />
            )}

            {currentTab === 'admin' && (
              <AdminDashboard
                lang={lang}
                adminToken={adminToken}
                authStatus={authStatus}
                health={health}
                onAuthSuccess={(token) => {
                  setAdminToken(token);
                  setAuthStatus((prev) => ({ ...prev, authenticated: true, needsBootstrap: false }));
                }}
                onLogout={() => {
                  setAdminToken(null);
                  setAuthStatus((prev) => ({ ...prev, authenticated: false }));
                }}
                onRefreshPlatform={fetchPlatformState}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Item Reader / Media Modal */}
      <ContentDetailModal
        lang={lang}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onDownload={handleDownloadItem}
        onNotify={notify}
      />

      {/* Institutional Footer (Only renders links for populated/verified active sections) */}
      <footer className="bg-[#101C32] text-slate-300 border-t border-[#C5A15B]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <BrandMark className="w-10 h-10 shrink-0" />
              <div>
                <div className="text-sm font-bold text-[#F8F5ED]">
                  {lang === 'ar' ? platform.profile.nameAr : platform.profile.nameEn}
                </div>
                <div className="text-xs text-[#C5A15B]">
                  {lang === 'ar' ? 'المنصة المعرفية الرسمية' : 'Official Knowledge Platform'}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {lang === 'ar' ? platform.profile.mottoAr : platform.profile.mottoEn}
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#C5A15B]">
              {lang === 'ar' ? 'البوابات الأساسية' : 'Core Portals'}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button type="button" onClick={() => handleNavigate('home')} className="hover:text-white">
                  {lang === 'ar' ? 'الرئيسية' : 'Home'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('about')} className="hover:text-white">
                  {lang === 'ar' ? 'السيرة العلمية' : 'Scientific Biography'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('assistant')} className="hover:text-white">
                  {lang === 'ar' ? 'المساعد العلمي لمقارنة الأديان' : 'Comparative Religion AI'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('contact')} className="hover:text-white">
                  {lang === 'ar' ? 'التواصل والاستضافة العلمية' : 'Contact & Hosting'}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#C5A15B]">
              {lang === 'ar' ? 'الأقسام المنشورة' : 'Published Sections'}
            </h3>
            {populatedSections.length === 0 ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                {lang === 'ar'
                  ? 'تُعرض أقسام المكتبة والبحوث والمحاضرات تلقائياً فور نشر مواد علمية حقيقية عبر لوحة الإدارة.'
                  : 'Library, research, and lecture sections appear automatically once real items are published.'}
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {populatedSections.map((sec) => (
                  <li key={sec}>
                    <button type="button" onClick={() => handleNavigate(sec)} className="hover:text-white">
                      {lang === 'ar' ? SECTION_META[sec].titleAr : SECTION_META[sec].titleEn}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchSeedQuery('');
                      handleNavigate('search');
                    }}
                    className="hover:text-white text-[#C5A15B]"
                  >
                    {lang === 'ar' ? 'محرك البحث العلمي' : 'Scientific Search'}
                  </button>
                </li>
              </ul>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#C5A15B]">
              {lang === 'ar' ? 'القنوات المعتمدة' : 'Verified Contact'}
            </h3>
            <div className="space-y-2 text-xs tabular-nums">
              <div>
                {lang === 'ar' ? 'السودان:' : 'Sudan:'}{' '}
                <a href={`tel:${platform.profile.sudanPhone}`} className="inline-block hover:text-white" dir="ltr">
                  {platform.profile.sudanPhone}
                </a>
              </div>
              <div>
                {lang === 'ar' ? 'نيوزيلندا:' : 'New Zealand:'}{' '}
                <a href={`tel:${platform.profile.nzPhone.replace(/\s+/g, '')}`} className="inline-block hover:text-white" dir="ltr">
                  {platform.profile.nzPhone}
                </a>
              </div>
              <div className="pt-2">
                <button type="button" onClick={() => handleNavigate('admin')} className="text-slate-400 hover:text-white">
                  {lang === 'ar' ? 'لوحة الإدارة المحمية' : 'Admin Console'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 py-5 text-center text-xs text-slate-400">
          © {new Date().getFullYear()}{' '}
          {lang === 'ar'
            ? 'منصة الدكتور عبدالرحمن موسى كودي المعرفية العالمية — جميع الحقوق محفوظة'
            : 'Dr. Abdulrahman Musa Kudi Global Knowledge Platform — All Rights Reserved'}
        </div>
      </footer>
    </div>
  );
}
