import React from 'react';
import { BookOpen, GraduationCap, Shield } from 'lucide-react';
import type { Language, ProfileData, Tab } from '../types/platform';
import { BrandMark } from './BrandLogo';

interface AboutViewProps {
  lang: Language;
  profile: ProfileData;
  onNavigate: (tab: Tab) => void;
}

export function AboutView({ lang, profile, onNavigate }: AboutViewProps) {
  const degrees = lang === 'ar' ? profile.academicDegreesAr : profile.academicDegreesEn;
  const universities = lang === 'ar' ? profile.universitiesHistoryAr : profile.universitiesHistoryEn;
  const participations =
    lang === 'ar' ? profile.scientificParticipationsAr : profile.scientificParticipationsEn;

  const hasDocumentedDetails = Boolean(degrees.trim() || universities.trim() || participations.trim());

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
      {/* Header */}
      <header className="border-b border-[#101C32]/10 dark:border-white/10 pb-8 flex flex-col md:flex-row md:items-center gap-8">
        {profile.photoUrl ? (
          <img
            src={profile.photoUrl}
            alt={lang === 'ar' ? profile.nameAr : profile.nameEn}
            referrerPolicy="no-referrer"
            className="w-28 h-28 rounded-2xl object-cover border border-[#C5A15B]/50 shrink-0"
          />
        ) : (
          <BrandMark className="w-24 h-24 shrink-0" />
        )}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
            {lang === 'ar' ? 'السيرة العلمية والمهنية' : 'Academic & Professional Biography'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
            {lang === 'ar' ? profile.nameAr : profile.nameEn}
          </h1>
          <div className="text-xs sm:text-sm font-semibold text-[#C5A15B]">
            {lang === 'ar' ? profile.specializationAr : profile.specializationEn}
          </div>
          <p className="text-sm text-[#252A30] dark:text-slate-300 leading-relaxed max-w-2xl">
            {lang === 'ar' ? profile.shortBioAr : profile.shortBioEn}
          </p>
        </div>
      </header>

      {/* Verified Roles */}
      <section className="p-8 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-5">
        <div className="flex items-center gap-2.5 text-[#075B50] dark:text-[#C5A15B] font-bold text-base">
          <BookOpen className="w-5 h-5" />
          <h2>{lang === 'ar' ? 'المجالات والأدوار العلمية الموثقة' : 'Verified Scholarly Roles & Activities'}</h2>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#252A30] dark:text-slate-300">
          {(lang === 'ar' ? profile.verifiedRolesAr : profile.verifiedRolesEn).map((role, idx) => (
            <li
              key={idx}
              className="p-4 rounded-xl bg-[#F8F5ED] dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 flex items-baseline gap-3"
            >
              <span className="font-mono tabular-nums text-xs text-[#C5A15B] font-semibold">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span>{role}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Optional Verified Academic Documentation (shown when entered in Admin Dashboard) */}
      {hasDocumentedDetails && (
        <section className="p-8 rounded-2xl bg-[#F2ECE0] dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-6">
          <div className="flex items-center gap-2.5 text-xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
            <GraduationCap className="w-5 h-5 text-[#075B50] dark:text-[#C5A15B]" />
            <h2>{lang === 'ar' ? 'التوثيق الأكاديمي المعتمد' : 'Verified Academic Documentation'}</h2>
          </div>

          <dl className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            {degrees.trim() && (
              <div className="p-5 rounded-xl bg-white dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 space-y-2">
                <dt className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
                  {lang === 'ar' ? 'الدرجات العلمية' : 'Academic Degrees'}
                </dt>
                <dd className="text-[#252A30] dark:text-slate-300 leading-relaxed text-xs sm:text-sm whitespace-pre-line">
                  {degrees}
                </dd>
              </div>
            )}

            {universities.trim() && (
              <div className="p-5 rounded-xl bg-white dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 space-y-2">
                <dt className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
                  {lang === 'ar' ? 'التدريس الجامعي' : 'University Teaching'}
                </dt>
                <dd className="text-[#252A30] dark:text-slate-300 leading-relaxed text-xs sm:text-sm whitespace-pre-line">
                  {universities}
                </dd>
              </div>
            )}

            {participations.trim() && (
              <div className="p-5 rounded-xl bg-white dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 space-y-2">
                <dt className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
                  {lang === 'ar' ? 'المشاركات العلمية' : 'Scientific Participations'}
                </dt>
                <dd className="text-[#252A30] dark:text-slate-300 leading-relaxed text-xs sm:text-sm whitespace-pre-line">
                  {participations}
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {/* Quick Link for Admin Update */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="px-4 py-2 rounded-lg border border-[#101C32]/15 dark:border-white/15 text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] hover:border-[#075B50] inline-flex items-center gap-2"
        >
          <Shield className="w-3.5 h-3.5 text-[#075B50] dark:text-[#C5A15B]" />
          <span>{lang === 'ar' ? 'تحديث السيرة عبر لوحة الإدارة' : 'Manage Biography in Admin'}</span>
        </button>
      </div>
    </div>
  );
}
