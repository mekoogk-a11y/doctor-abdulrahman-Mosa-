import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Database,
  Download,
  FileText,
  ImagePlus,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  Shield,
  Tag,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type {
  AiUsageLog,
  CategoryItem,
  ContentItem,
  ContentSection,
  HealthStatus,
  Language,
  MessageItem,
  PlatformSettings,
  ProfileData,
  PublishStatus,
} from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { CONTENT_SECTIONS_ORDER } from '../utils/searchAndFilter';

interface AuthStatus {
  authenticated: boolean;
  needsBootstrap: boolean;
  envPasscodeConfigured: boolean;
}

interface AdminDashboardProps {
  lang: Language;
  adminToken: string | null;
  authStatus: AuthStatus;
  health: HealthStatus | null;
  onAuthSuccess: (token: string) => void;
  onLogout: () => void;
  onRefreshPlatform: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface AdminOverviewData {
  profile: ProfileData;
  settings: PlatformSettings;
  categories: CategoryItem[];
  items: ContentItem[];
  messages: MessageItem[];
  aiLogs: AiUsageLog[];
  ragChunksCount: number;
}

type AdminSubTab = 'overview' | 'content' | 'profile' | 'assistant' | 'messages';

export function AdminDashboard({
  lang,
  adminToken,
  authStatus,
  health,
  onAuthSuccess,
  onLogout,
  onRefreshPlatform,
  onNotify,
}: AdminDashboardProps) {
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Content creation state
  const [section, setSection] = useState<ContentSection>('library');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [categoryAr, setCategoryAr] = useState('');
  const [categoryEn, setCategoryEn] = useState('');
  const [summaryAr, setSummaryAr] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [itemLanguage, setItemLanguage] = useState<'ar' | 'en' | 'both'>('both');
  const [externalUrl, setExternalUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [status, setStatus] = useState<PublishStatus>('published');
  const [fileUrl, setFileUrl] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [extractedPages, setExtractedPages] = useState<Array<{ page: number; text: string }>>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // Category creation state
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');

  // Profile draft state
  const [profileDraft, setProfileDraft] = useState<ProfileData | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Messages selection
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    return headers;
  }, [adminToken]);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewData;
        setOverview(data);
        setProfileDraft(data.profile);
      }
    } catch {
      onNotify(lang === 'ar' ? 'تعذر تحميل بيانات لوحة الإدارة.' : 'Failed to load admin overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, [adminToken, lang, onLogout, onNotify]);

  useEffect(() => {
    if (adminToken) {
      loadOverview();
    } else {
      setOverview(null);
    }
  }, [adminToken, loadOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim().length < 4) {
      setAuthError(
        lang === 'ar'
          ? 'يرجى إدخال رمز مرور لا يقل عن 4 أحرف.'
          : 'Please enter a passcode of at least 4 characters.'
      );
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authStatus.needsBootstrap ? '/api/auth/bootstrap' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(
          data.detail ||
            (lang === 'ar' ? 'تعذر التحقق من رمز المرور.' : 'Authentication failed.')
        );
        return;
      }
      setPasscodeInput('');
      onAuthSuccess(data.token);
      onNotify(
        lang === 'ar'
          ? 'تم تسجيل الدخول إلى لوحة الإدارة بنجاح.'
          : 'Signed in to Admin Console.'
      );
    } catch {
      setAuthError(lang === 'ar' ? 'خطأ في الاتصال بالخادم.' : 'Server connection error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const uploadBinaryJson = async (file: File) => {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        base64Data,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || (lang === 'ar' ? 'فشل رفع الملف.' : 'Upload failed.'));
    }
    return data as {
      url: string;
      fileName: string;
      sizeLabel: string;
      storage: string;
      extractedPages: Array<{ page: number; text: string }>;
    };
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadBinaryJson(file);
      setFileUrl(uploaded.url);
      setFileSize(uploaded.sizeLabel);
      setExtractedPages(uploaded.extractedPages || []);
      const pagesCount = (uploaded.extractedPages || []).length;
      onNotify(
        lang === 'ar'
          ? `تم رفع الملف (${uploaded.sizeLabel})${pagesCount > 0 ? ` وفهرسة ${pagesCount} صفحة للمساعد الذكي.` : '.'}`
          : `Uploaded file (${uploaded.sizeLabel})${pagesCount > 0 ? ` and indexed ${pagesCount} PDF pages.` : '.'}`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profileDraft) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadBinaryJson(file);
      const res = await fetch('/api/admin/profile', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ photoUrl: uploaded.url }),
      });
      if (res.ok) {
        const updated = (await res.json()) as ProfileData;
        setProfileDraft(updated);
        await loadOverview();
        await onRefreshPlatform();
        onNotify(lang === 'ar' ? 'تم رفع الصورة الشخصية وحفظها.' : 'Portrait uploaded and saved.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim() || savingItem) return;
    setSavingItem(true);
    try {
      const res = await fetch('/api/admin/items', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          section,
          titleAr: titleAr.trim(),
          titleEn: titleEn.trim() || titleAr.trim(),
          categoryAr: categoryAr.trim(),
          categoryEn: categoryEn.trim() || categoryAr.trim(),
          summaryAr: summaryAr.trim(),
          summaryEn: summaryEn.trim() || summaryAr.trim(),
          bodyAr: bodyAr.trim(),
          bodyEn: bodyEn.trim() || bodyAr.trim(),
          author: overview?.profile.nameAr || 'الدكتور عبدالرحمن موسى كودي',
          itemType: section === 'lectures' ? 'video' : section === 'library' ? 'book' : 'paper',
          language: itemLanguage,
          fileUrl,
          fileSize,
          externalUrl: externalUrl.trim(),
          duration: duration.trim(),
          tags: tagsInput
            .split(/[،,]/)
            .map((t) => t.trim())
            .filter(Boolean),
          status,
          extractedPages: extractedPages.length > 0 ? extractedPages : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onNotify(err.detail || (lang === 'ar' ? 'تعذر حفظ المادة.' : 'Failed to save item.'));
        return;
      }
      setTitleAr('');
      setTitleEn('');
      setCategoryAr('');
      setCategoryEn('');
      setSummaryAr('');
      setSummaryEn('');
      setBodyAr('');
      setBodyEn('');
      setExternalUrl('');
      setDuration('');
      setTagsInput('');
      setFileUrl('');
      setFileSize('');
      setExtractedPages([]);
      await loadOverview();
      await onRefreshPlatform();
      onNotify(lang === 'ar' ? 'تم حفظ المادة العلمية وتحديث الفهرس.' : 'Content item saved and indexed.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleUpdateItemStatus = async (id: string, nextStatus: PublishStatus) => {
    const res = await fetch(`/api/admin/items/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadOverview();
      await onRefreshPlatform();
      onNotify(lang === 'ar' ? 'تم تحديث حالة النشر.' : 'Publish status updated.');
    }
  };

  const handleDeleteItem = async (id: string) => {
    const res = await fetch(`/api/admin/items/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await loadOverview();
      await onRefreshPlatform();
      onNotify(lang === 'ar' ? 'تم حذف المادة العلمية.' : 'Content item deleted.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatAr.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        section,
        nameAr: newCatAr.trim(),
        nameEn: newCatEn.trim() || newCatAr.trim(),
      }),
    });
    if (res.ok) {
      setNewCatAr('');
      setNewCatEn('');
      await loadOverview();
      await onRefreshPlatform();
      onNotify(lang === 'ar' ? 'تمت إضافة التصنيف.' : 'Category added.');
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    const res = await fetch(`/api/admin/categories/${catId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await loadOverview();
      await onRefreshPlatform();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileDraft) return;
    const res = await fetch('/api/admin/profile', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(profileDraft),
    });
    if (res.ok) {
      await loadOverview();
      await onRefreshPlatform();
      onNotify(lang === 'ar' ? 'تم حفظ تحديثات السيرة العلمية.' : 'Biography updates saved.');
    }
  };

  const handleToggleAssistant = async () => {
    if (!overview) return;
    const nextVal = !overview.settings.assistantEnabled;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ assistantEnabled: nextVal }),
    });
    if (res.ok) {
      await loadOverview();
      await onRefreshPlatform();
      onNotify(
        nextVal
          ? lang === 'ar'
            ? 'تم تفعيل المساعد الذكي.'
            : 'AI Assistant enabled.'
          : lang === 'ar'
            ? 'تم تعطيل المساعد الذكي مؤقتاً.'
            : 'AI Assistant disabled.'
      );
    }
  };

  const handleDownloadBackup = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/backup', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) {
      onNotify(lang === 'ar' ? 'تعذر تنزيل النسخة الاحتياطية.' : 'Backup download failed.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kudi-platform-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpdateMessageStatus = async (id: string, nextStatus: MessageItem['status']) => {
    const res = await fetch(`/api/admin/messages/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleDeleteMessage = async (id: string) => {
    const res = await fetch(`/api/admin/messages/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      if (selectedMsgId === id) setSelectedMsgId(null);
      await loadOverview();
    }
  };

  // --- Unauthenticated Gate ---
  if (!adminToken) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/15 dark:border-white/15 shadow-lg space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#101C32] text-[#C5A15B] mx-auto flex items-center justify-center">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
              {authStatus.needsBootstrap
                ? lang === 'ar'
                  ? 'تهيئة رمز المرور الأولي للإدارة'
                  : 'Initial Admin Passcode Setup'
                : lang === 'ar'
                  ? 'دخول لوحة الإدارة المحمية'
                  : 'Protected Admin Console Sign-In'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {authStatus.needsBootstrap
                ? lang === 'ar'
                  ? 'أنشئ رمز مرور قوياً للإدارة ليتم تشفيره وحفظه على الخادم. لن تُنشر أي مادة علمية إلا بعد المصادقة.'
                  : 'Create an initial admin passcode to be hashed and stored securely on the server.'
                : lang === 'ar'
                  ? 'أدخل رمز مرور الإدارة للوصول إلى النشر وإدارة المكتبة وملفات PDF وسجلات المساعد الذكي.'
                  : 'Enter the administrator passcode to manage library PDFs, sections, biography, and AI logs.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium"
              >
                {authError}
              </div>
            )}

            <div>
              <label htmlFor="admin-passcode-input" className="block text-xs font-semibold mb-1.5">
                {authStatus.needsBootstrap
                  ? lang === 'ar'
                    ? 'رمز المرور الجديد'
                    : 'New Admin Passcode'
                  : lang === 'ar'
                    ? 'رمز المرور'
                    : 'Admin Passcode'}
              </label>
              <input
                id="admin-passcode-input"
                type="password"
                required
                minLength={4}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-xl border border-[#101C32]/20 dark:border-white/20 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-11 rounded-xl bg-[#075B50] hover:bg-[#064A41] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {authLoading
                ? lang === 'ar'
                  ? 'جاري التحقق...'
                  : 'Verifying...'
                : authStatus.needsBootstrap
                  ? lang === 'ar'
                    ? 'حفظ رمز الإدارة والدخول'
                    : 'Set Passcode & Enter'
                  : lang === 'ar'
                    ? 'تسجيل الدخول'
                    : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const publishedCount = overview?.items.filter((i) => i.status === 'published').length ?? 0;
  const draftCount = overview?.items.filter((i) => i.status !== 'published').length ?? 0;
  const selectedMessage = overview?.messages.find((m) => m.id === selectedMsgId) || null;
  const sectionCategories = (overview?.categories || []).filter((c) => c.section === section);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <header className="p-6 rounded-2xl bg-[#101C32] text-[#F8F5ED] border border-[#C5A15B]/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C5A15B]">
            <Shield className="w-4 h-4" />
            <span>{lang === 'ar' ? 'جلسة إدارة موثقة بالخادم' : 'Authenticated Server Session'}</span>
          </div>
          <h1 className="text-2xl font-bold">
            {lang === 'ar' ? 'لوحة الإدارة والمحتوى العلمي' : 'Academic Admin & Publishing Console'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="h-10 px-4 rounded-lg bg-[#C5A15B] hover:bg-[#b5924c] text-[#101C32] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'نسخة احتياطية JSON' : 'JSON Backup'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="h-10 px-4 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </header>

      {/* Sub Navigation */}
      <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-2">
        {[
          { id: 'overview' as AdminSubTab, ar: 'نظرة عامة وحالة الخادم', en: 'Overview & Health' },
          { id: 'content' as AdminSubTab, ar: 'المحتوى والمكتبة وPDF', en: 'Content & PDF RAG' },
          { id: 'profile' as AdminSubTab, ar: 'السيرة العلمية والصورة', en: 'Biography & Portrait' },
          { id: 'assistant' as AdminSubTab, ar: 'المساعد الذكي والسجلات', en: 'AI Assistant & Logs' },
          {
            id: 'messages' as AdminSubTab,
            ar: `الرسائل والدعوات (${overview?.messages.length ?? 0})`,
            en: `Messages (${overview?.messages.length ?? 0})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-[#075B50] text-white'
                : 'bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 text-[#252A30] dark:text-slate-300'
            }`}
          >
            {lang === 'ar' ? tab.ar : tab.en}
          </button>
        ))}
      </nav>

      {loadingOverview && !overview ? (
        <div className="p-10 text-center text-sm text-slate-500">
          {lang === 'ar' ? 'جاري تحميل بيانات الإدارة...' : 'Loading admin data...'}
        </div>
      ) : (
        overview && (
          <>
            {/* 1. OVERVIEW */}
            {subTab === 'overview' && (
              <div className="space-y-6">
                {health?.requiresDatabaseWarning && (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-900 dark:text-amber-200 text-xs">
                    {lang === 'ar'
                      ? 'تنبيه Vercel: المتغير البيئي DATABASE_URL غير مضبوط، مما يعني عدم حفظ التعديلات بشكل دائم عبر الخوادم السحابية.'
                      : 'Vercel Warning: DATABASE_URL is not configured; storage will not persist across serverless cold starts.'}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-1">
                    <div className="text-xs text-slate-500">{lang === 'ar' ? 'مواد منشورة فعلياً' : 'Published Items'}</div>
                    <div className="text-3xl font-bold tabular-nums text-[#075B50] dark:text-[#C5A15B]">{publishedCount}</div>
                    <div className="text-[11px] text-slate-400">
                      {lang === 'ar' ? `مسودات ومراجعة: ${draftCount}` : `Draft/Review: ${draftCount}`}
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-1">
                    <div className="text-xs text-slate-500">{lang === 'ar' ? 'مقاطع الفهرس المعرفي RAG' : 'Indexed RAG Chunks'}</div>
                    <div className="text-3xl font-bold tabular-nums text-[#101C32] dark:text-[#F8F5ED]">
                      {overview.ragChunksCount}
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-1">
                    <div className="text-xs text-slate-500">{lang === 'ar' ? 'استفسارات المساعد الذكي' : 'AI Queries Logged'}</div>
                    <div className="text-3xl font-bold tabular-nums text-[#101C32] dark:text-[#F8F5ED]">
                      {overview.aiLogs.length}
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-1">
                    <div className="text-xs text-slate-500">{lang === 'ar' ? 'طلبات الاستضافة والرسائل' : 'Messages Inbox'}</div>
                    <div className="text-3xl font-bold tabular-nums text-[#C5A15B]">
                      {overview.messages.length}
                    </div>
                  </div>
                </div>

                {/* Live Environment Diagnostics */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="flex items-center gap-3">
                    <Database className="w-5 h-5 text-[#075B50] dark:text-[#C5A15B]" />
                    <div>
                      <div className="font-bold text-[#101C32] dark:text-[#F8F5ED]">
                        {lang === 'ar' ? 'محرك قاعدة البيانات' : 'Database Engine'}
                      </div>
                      <div className="text-slate-500 font-mono">{health?.database || 'sqlite'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Upload className="w-5 h-5 text-[#075B50] dark:text-[#C5A15B]" />
                    <div>
                      <div className="font-bold text-[#101C32] dark:text-[#F8F5ED]">
                        {lang === 'ar' ? 'تخزين الملفات المرفوعة' : 'File Storage'}
                      </div>
                      <div className="text-slate-500 font-mono">{health?.fileStorage || 'local-uploads'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Bot className="w-5 h-5 text-[#075B50] dark:text-[#C5A15B]" />
                    <div>
                      <div className="font-bold text-[#101C32] dark:text-[#F8F5ED]">Gemini API</div>
                      <div className="text-slate-500 font-mono">
                        {health?.aiConfigured ? `ready (${health.model})` : 'missing_api_key'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. CONTENT & PDF RAG */}
            {subTab === 'content' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateItem}
                  className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#101C32]/10 dark:border-white/10 pb-4">
                    <h2 className="text-lg font-bold text-[#101C32] dark:text-[#F8F5ED]">
                      {lang === 'ar' ? 'إضافة ونشر مادة علمية حقيقية' : 'Add & Publish Scholarly Work'}
                    </h2>

                    <select
                      aria-label={lang === 'ar' ? 'القسم المستهدف' : 'Target Section'}
                      value={section}
                      onChange={(e) => setSection(e.target.value as ContentSection)}
                      className="h-10 px-3.5 rounded-lg border border-[#101C32]/20 dark:border-white/20 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs font-semibold"
                    >
                      {CONTENT_SECTIONS_ORDER.map((sec) => (
                        <option key={sec} value={sec}>
                          {lang === 'ar' ? SECTION_META[sec].titleAr : SECTION_META[sec].titleEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'العنوان بالعربية *' : 'Title (AR) *'}</label>
                      <input
                        type="text"
                        required
                        value={titleAr}
                        onChange={(e) => setTitleAr(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'العنوان بالإنجليزية' : 'Title (EN)'}</label>
                      <input
                        type="text"
                        value={titleEn}
                        onChange={(e) => setTitleEn(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'التصنيف (عربي)' : 'Category (AR)'}</label>
                      <input
                        type="text"
                        list="section-cats-ar"
                        value={categoryAr}
                        onChange={(e) => {
                          setCategoryAr(e.target.value);
                          const match = sectionCategories.find((c) => c.nameAr === e.target.value);
                          if (match) setCategoryEn(match.nameEn);
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                      <datalist id="section-cats-ar">
                        {sectionCategories.map((c) => (
                          <option key={c.id} value={c.nameAr} />
                        ))}
                      </datalist>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'اللغة' : 'Language'}</label>
                        <select
                          value={itemLanguage}
                          onChange={(e) => setItemLanguage(e.target.value as 'ar' | 'en' | 'both')}
                          className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                        >
                          <option value="both">{lang === 'ar' ? 'عربي / إنجليزي' : 'Both'}</option>
                          <option value="ar">{lang === 'ar' ? 'العربية' : 'Arabic'}</option>
                          <option value="en">{lang === 'ar' ? 'الإنجليزية' : 'English'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'حالة النشر' : 'Status'}</label>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as PublishStatus)}
                          className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                        >
                          <option value="published">{lang === 'ar' ? 'منشور (يظهر للجمهور)' : 'Published'}</option>
                          <option value="review">{lang === 'ar' ? 'قيد المراجعة' : 'In Review'}</option>
                          <option value="draft">{lang === 'ar' ? 'مسودة' : 'Draft'}</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الملخص (عربي)' : 'Summary (AR)'}</label>
                      <textarea
                        rows={2}
                        value={summaryAr}
                        onChange={(e) => setSummaryAr(e.target.value)}
                        className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الملخص (إنجليزي)' : 'Summary (EN)'}</label>
                      <textarea
                        rows={2}
                        value={summaryEn}
                        onChange={(e) => setSummaryEn(e.target.value)}
                        className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {section === 'lectures'
                          ? lang === 'ar'
                            ? 'التفريغ النصي للمحاضرة (عربي)'
                            : 'Lecture Transcript (AR)'
                          : lang === 'ar'
                            ? 'النص الكامل (عربي - يُفهرس أيضاً في RAG)'
                            : 'Full Text (AR)'}
                      </label>
                      <textarea
                        rows={3}
                        value={bodyAr}
                        onChange={(e) => setBodyAr(e.target.value)}
                        className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                      />
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'رابط YouTube أو رابط خارجي' : 'YouTube / External URL'}</label>
                        <input
                          type="url"
                          placeholder="https://youtube.com/watch?v=..."
                          value={externalUrl}
                          onChange={(e) => setExternalUrl(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المدة (للمحاضرات)' : 'Duration'}</label>
                          <input
                            type="text"
                            placeholder="45:00"
                            value={duration}
                            onChange={(e) => setDuration(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'وسوم (مفصولة بفاصلة)' : 'Tags (comma-separated)'}</label>
                          <input
                            type="text"
                            placeholder={lang === 'ar' ? 'حوار، عقيدة' : 'dialogue, creed'}
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            className="w-full h-10 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Real PDF Upload + RAG Extraction Feedback */}
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#101C32]/20 dark:border-white/20 text-xs font-semibold cursor-pointer hover:border-[#075B50]">
                      <Upload className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />
                      <span>
                        {uploadingFile
                          ? lang === 'ar'
                            ? 'جاري رفع وفهرسة PDF...'
                            : 'Uploading & extracting PDF...'
                          : fileUrl
                            ? `${lang === 'ar' ? 'تم إرفاق الملف' : 'File Attached'} (${fileSize})${
                                extractedPages.length > 0
                                  ? ` · ${extractedPages.length} ${lang === 'ar' ? 'صفحة مفهرسة' : 'pages indexed'}`
                                  : ''
                              }`
                            : lang === 'ar'
                              ? 'رفع ملف PDF وفهرسته في المكتبة وRAG'
                              : 'Upload PDF & Index for RAG'}
                      </span>
                      <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
                    </label>

                    <button
                      type="submit"
                      disabled={savingItem}
                      className="h-10 px-5 rounded-lg bg-[#075B50] hover:bg-[#064A41] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{savingItem ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...') : lang === 'ar' ? 'حفظ ونشر المادة' : 'Save Item'}</span>
                    </button>
                  </div>
                </form>

                {/* Category Manager for Active Section */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-4">
                  <h3 className="text-sm font-bold text-[#101C32] dark:text-[#F8F5ED] flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />
                    <span>
                      {lang === 'ar'
                        ? `تصنيفات قسم (${SECTION_META[section].titleAr})`
                        : `Categories for (${SECTION_META[section].titleEn})`}
                    </span>
                  </h3>
                  <form onSubmit={handleAddCategory} className="flex flex-wrap gap-3">
                    <input
                      type="text"
                      placeholder={lang === 'ar' ? 'اسم التصنيف (عربي)' : 'Category Name (AR)'}
                      value={newCatAr}
                      onChange={(e) => setNewCatAr(e.target.value)}
                      className="h-9 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                    <input
                      type="text"
                      placeholder={lang === 'ar' ? 'اسم التصنيف (إنجليزي)' : 'Category Name (EN)'}
                      value={newCatEn}
                      onChange={(e) => setNewCatEn(e.target.value)}
                      className="h-9 px-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                    <button type="submit" className="h-9 px-4 rounded-lg bg-[#101C32] dark:bg-[#C5A15B] text-white dark:text-[#101C32] text-xs font-semibold">
                      {lang === 'ar' ? 'إضافة تصنيف' : 'Add Category'}
                    </button>
                  </form>
                  {sectionCategories.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {sectionCategories.map((c) => (
                        <span
                          key={c.id}
                          className="px-3 py-1.5 rounded-lg bg-[#F8F5ED] dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 text-xs inline-flex items-center gap-2"
                        >
                          <span>{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(c.id)}
                            aria-label={`Delete category ${c.nameAr}`}
                            className="text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* All Content Items Table */}
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 overflow-x-auto space-y-4">
                  <h3 className="text-sm font-bold text-[#101C32] dark:text-[#F8F5ED]">
                    {lang === 'ar' ? `جميع المواد المسجلة (${overview.items.length})` : `All Content Items (${overview.items.length})`}
                  </h3>
                  {overview.items.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {lang === 'ar'
                        ? 'لا توجد مواد مضافة بعد. أضف أول كتاب أو بحث أو محاضرة من النموذج أعلاه.'
                        : 'No items added yet. Publish your first work above.'}
                    </p>
                  ) : (
                    <table className="w-full text-start text-xs">
                      <thead className="border-b border-[#101C32]/10 dark:border-white/10 text-slate-500">
                        <tr>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'العنوان' : 'Title'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'القسم' : 'Section'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'التحميلات' : 'Downloads'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#101C32]/10 dark:divide-white/10">
                        {overview.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 font-semibold text-[#101C32] dark:text-[#F8F5ED]">
                              <div>{item.titleAr}</div>
                              {item.fileUrl && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#075B50] dark:text-[#C5A15B] font-normal">
                                  <FileText className="w-3 h-3" /> {item.fileSize || 'PDF'}
                                </span>
                              )}
                            </td>
                            <td className="py-3">{lang === 'ar' ? SECTION_META[item.section].titleAr : SECTION_META[item.section].titleEn}</td>
                            <td className="py-3">
                              <select
                                aria-label={`Status for ${item.titleAr}`}
                                value={item.status}
                                onChange={(e) => handleUpdateItemStatus(item.id, e.target.value as PublishStatus)}
                                className="h-8 px-2 rounded border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                              >
                                <option value="published">published</option>
                                <option value="review">review</option>
                                <option value="draft">draft</option>
                              </select>
                            </td>
                            <td className="py-3 tabular-nums">{item.downloads}</td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                aria-label={`Delete ${item.titleAr}`}
                                className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* 3. PROFILE & PHOTO */}
            {subTab === 'profile' && profileDraft && (
              <form
                onSubmit={handleSaveProfile}
                className="p-7 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-6"
              >
                <h2 className="text-lg font-bold text-[#101C32] dark:text-[#F8F5ED]">
                  {lang === 'ar' ? 'تحديث السيرة العلمية والصورة الشخصية الاختيارية' : 'Update Biography & Optional Portrait'}
                </h2>

                <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-[#F8F5ED] dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10">
                  {profileDraft.photoUrl ? (
                    <img
                      src={profileDraft.photoUrl}
                      alt={profileDraft.nameAr}
                      className="w-16 h-16 rounded-xl object-cover border border-[#C5A15B]"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#101C32] text-[#C5A15B] flex items-center justify-center">
                      <UserCheck className="w-7 h-7" />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      <span>
                        {uploadingPhoto
                          ? lang === 'ar'
                            ? 'جاري الرفع...'
                            : 'Uploading...'
                          : lang === 'ar'
                            ? 'رفع صورة شخصية (PNG/JPG/WEBP)'
                            : 'Upload Portrait Photo'}
                      </span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhotoUpload} />
                    </label>
                    {profileDraft.photoUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileDraft({ ...profileDraft, photoUrl: '' });
                          await fetch('/api/admin/profile', {
                            method: 'PUT',
                            headers: authHeaders(),
                            body: JSON.stringify({ photoUrl: '' }),
                          });
                          await loadOverview();
                          await onRefreshPlatform();
                        }}
                        className="block text-xs text-rose-600 hover:underline"
                      >
                        {lang === 'ar' ? 'إزالة الصورة والعودة للشعار الهندسي' : 'Remove Portrait Photo'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'التعريف المختصر (عربي)' : 'Short Bio (AR)'}</label>
                    <textarea
                      rows={3}
                      value={profileDraft.shortBioAr}
                      onChange={(e) => setProfileDraft({ ...profileDraft, shortBioAr: e.target.value })}
                      className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'التعريف المختصر (إنجليزي)' : 'Short Bio (EN)'}</label>
                    <textarea
                      rows={3}
                      value={profileDraft.shortBioEn}
                      onChange={(e) => setProfileDraft({ ...profileDraft, shortBioEn: e.target.value })}
                      className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الدرجات العلمية الموثقة (تُعرض فقط عند تعبئتها)' : 'Academic Degrees'}</label>
                    <textarea
                      rows={2}
                      value={profileDraft.academicDegreesAr}
                      onChange={(e) => setProfileDraft({ ...profileDraft, academicDegreesAr: e.target.value })}
                      className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'سجل التدريس والجامعات (يُعرض فقط عند تعبئته)' : 'Universities History'}</label>
                    <textarea
                      rows={2}
                      value={profileDraft.universitiesHistoryAr}
                      onChange={(e) => setProfileDraft({ ...profileDraft, universitiesHistoryAr: e.target.value })}
                      className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المشاركات والمؤتمرات العلمية' : 'Scientific Participations'}</label>
                    <textarea
                      rows={2}
                      value={profileDraft.scientificParticipationsAr}
                      onChange={(e) => setProfileDraft({ ...profileDraft, scientificParticipationsAr: e.target.value })}
                      className="w-full p-3 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold"
                >
                  {lang === 'ar' ? 'حفظ تحديثات السيرة العلمية' : 'Save Biography Updates'}
                </button>
              </form>
            )}

            {/* 4. AI ASSISTANT & USAGE LOGS */}
            {subTab === 'assistant' && (
              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-[#101C32] dark:text-[#F8F5ED] flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />
                      <span>{lang === 'ar' ? 'حالة المساعد العلمي لمقارنة الأديان' : 'Comparative Religion AI Assistant Control'}</span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      {overview.settings.assistantEnabled
                        ? lang === 'ar'
                          ? 'المساعد مفعّل للزوار والباحثين.'
                          : 'Assistant is currently enabled for public visitors.'
                        : lang === 'ar'
                          ? 'المساعد معطّل مؤقتاً من قبل الإدارة.'
                          : 'Assistant is temporarily disabled.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAssistant}
                    className={`h-10 px-4 rounded-lg text-xs font-semibold ${
                      overview.settings.assistantEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-white/10 text-[#101C32] dark:text-[#F8F5ED]'
                    }`}
                  >
                    {overview.settings.assistantEnabled
                      ? lang === 'ar'
                        ? 'مفعّل (انقر للتعطيل)'
                        : 'Enabled (Click to Disable)'
                      : lang === 'ar'
                        ? 'معطّل (انقر للتفعيل)'
                        : 'Disabled (Click to Enable)'}
                  </button>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 overflow-x-auto space-y-4">
                  <h3 className="text-sm font-bold text-[#101C32] dark:text-[#F8F5ED]">
                    {lang === 'ar' ? 'سجل استخدام المساعد الذكي' : 'AI Assistant Usage Logs'}
                  </h3>
                  {overview.aiLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {lang === 'ar' ? 'لا توجد استفسارات مسجلة بعد.' : 'No AI queries logged yet.'}
                    </p>
                  ) : (
                    <table className="w-full text-start text-xs">
                      <thead className="border-b border-[#101C32]/10 dark:border-white/10 text-slate-500">
                        <tr>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'السؤال' : 'Query'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'مصدر المكتبة RAG' : 'RAG'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                          <th className="pb-3 text-start">{lang === 'ar' ? 'الزمن' : 'Latency'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#101C32]/10 dark:divide-white/10">
                        {overview.aiLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2.5 max-w-md truncate">{log.questionPreview}</td>
                            <td className="py-2.5">{log.usedLibraryRag ? 'RAG' : 'General'}</td>
                            <td className="py-2.5 font-mono">{log.status}</td>
                            <td className="py-2.5 tabular-nums">{log.latencyMs}ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* 5. MESSAGES INBOX */}
            {subTab === 'messages' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 divide-y divide-[#101C32]/10 dark:divide-white/10">
                  {overview.messages.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      {lang === 'ar' ? 'صندوق الرسائل فارغ.' : 'Inbox is empty.'}
                    </div>
                  ) : (
                    overview.messages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMsgId(m.id);
                          if (m.status === 'unread') handleUpdateMessageStatus(m.id, 'read');
                        }}
                        className={`w-full text-start p-4 hover:bg-[#F8F5ED] dark:hover:bg-white/5 transition-colors space-y-1 ${
                          selectedMsgId === m.id ? 'bg-[#075B50]/10 dark:bg-[#C5A15B]/10' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#101C32] dark:text-[#F8F5ED]">{m.name}</span>
                          <span className="text-[#075B50] dark:text-[#C5A15B]">{m.status}</span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 truncate">{m.subject}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">{m.date}</div>
                      </button>
                    ))
                  )}
                </div>

                <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10">
                  {selectedMessage ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4 border-b border-[#101C32]/10 dark:border-white/10 pb-4">
                        <div className="space-y-1">
                          <h3 className="text-lg font-bold text-[#101C32] dark:text-[#F8F5ED]">{selectedMessage.subject}</h3>
                          <div className="text-xs text-slate-500">
                            {selectedMessage.name} · {selectedMessage.email}{' '}
                            {selectedMessage.organization && `· ${selectedMessage.organization}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateMessageStatus(selectedMessage.id, 'replied')}
                            className="px-3 py-1.5 rounded-lg bg-[#075B50] text-white text-xs font-semibold"
                          >
                            {lang === 'ar' ? 'تم الرد' : 'Mark Replied'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(selectedMessage.id)}
                            aria-label="Delete message"
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-[#252A30] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                        {selectedMessage.message}
                      </p>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-500 space-y-2">
                      <Mail className="w-8 h-8 mx-auto text-[#C5A15B]" />
                      <p>{lang === 'ar' ? 'اختر رسالة لعرض تفاصيلها.' : 'Select a message to view details.'}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
