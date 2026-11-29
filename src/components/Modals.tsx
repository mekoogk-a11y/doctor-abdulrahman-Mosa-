import React from 'react';
import {
  BookmarkCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Tag,
  X,
} from 'lucide-react';
import type { ContentItem, Language } from '../types/platform';
import { SECTION_META } from '../data/seedData';
import { formatAcademicCitation } from '../utils/searchAndFilter';

interface ContentDetailModalProps {
  lang: Language;
  item: ContentItem | null;
  onClose: () => void;
  onDownload: (item: ContentItem) => void;
  onNotify: (msg: string) => void;
}

function toYoutubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const videoId = parsed.searchParams.get('v');
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return rawUrl;
      }
    }
    if (host === 'youtu.be') {
      const videoId = parsed.pathname.slice(1).split('/')[0];
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function ContentDetailModal({
  lang,
  item,
  onClose,
  onDownload,
  onNotify,
}: ContentDetailModalProps) {
  if (!item) return null;

  const sectionMeta = SECTION_META[item.section];
  const youtubeEmbed = item.externalUrl ? toYoutubeEmbedUrl(item.externalUrl) : null;
  const isAudioFile = /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(item.fileUrl || '');
  const isVideoFile = /\.(mp4|webm|mov)(\?|$)/i.test(item.fileUrl || '');

  const handleCopyCitation = () => {
    navigator.clipboard?.writeText(formatAcademicCitation(item, lang));
    onNotify(lang === 'ar' ? 'تم نسخ الاقتباس الأكاديمي.' : 'Academic citation copied.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? item.titleAr : item.titleEn}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#131F36] rounded-2xl max-w-3xl w-full p-6 sm:p-8 space-y-6 border border-[#101C32]/15 dark:border-white/15 max-h-[90vh] overflow-y-auto relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className="absolute top-5 end-5 w-9 h-9 rounded-lg flex items-center justify-center text-[#101C32] dark:text-[#F8F5ED] hover:bg-slate-100 dark:hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Meta */}
        <div className="space-y-2 pe-10">
          <div className="text-xs text-[#075B50] dark:text-[#C5A15B] font-semibold flex flex-wrap items-center gap-1.5 tabular-nums">
            <span>{lang === 'ar' ? sectionMeta.titleAr : sectionMeta.titleEn}</span>
            {(item.categoryAr || item.categoryEn) && (
              <>
                <span aria-hidden="true">·</span>
                <span>{lang === 'ar' ? item.categoryAr : item.categoryEn}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{item.date}</span>
            {item.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.duration}</span>
              </>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#101C32] dark:text-[#F8F5ED] leading-snug">
            {lang === 'ar' ? item.titleAr : item.titleEn}
          </h2>
          <div className="text-xs text-slate-500 dark:text-slate-400">{item.author}</div>
        </div>

        {/* Video / Audio Player if Media Attached */}
        {youtubeEmbed && (
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#101C32]/15">
            <iframe
              src={youtubeEmbed}
              title={lang === 'ar' ? item.titleAr : item.titleEn}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        )}

        {isVideoFile && item.fileUrl && (
          <video controls className="w-full rounded-xl max-h-72 bg-black" src={item.fileUrl} />
        )}

        {isAudioFile && item.fileUrl && (
          <div className="p-4 rounded-xl bg-[#101C32] text-[#F8F5ED]">
            <audio controls className="w-full" src={item.fileUrl} />
          </div>
        )}

        {/* Summary */}
        {(item.summaryAr || item.summaryEn) && (
          <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 space-y-2">
            <h3 className="text-sm font-bold text-[#101C32] dark:text-[#F8F5ED]">
              {lang === 'ar' ? 'الملخص العلمي' : 'Scholarly Abstract'}
            </h3>
            <p className="text-sm text-[#252A30] dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {lang === 'ar' ? item.summaryAr : item.summaryEn}
            </p>
          </div>
        )}

        {/* Full Body / Transcript */}
        {(item.bodyAr || item.bodyEn) && (
          <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 space-y-2">
            <h3 className="text-sm font-bold text-[#101C32] dark:text-[#F8F5ED] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#075B50] dark:text-[#C5A15B]" />
              <span>
                {item.section === 'lectures'
                  ? lang === 'ar'
                    ? 'التفريغ النصي الكامل'
                    : 'Full Transcript'
                  : lang === 'ar'
                    ? 'النص الكامل للدراسة'
                    : 'Full Text'}
              </span>
            </h3>
            <div className="p-4 rounded-xl bg-[#F8F5ED] dark:bg-[#0B1324] text-sm leading-relaxed text-[#252A30] dark:text-slate-200 whitespace-pre-line max-h-72 overflow-y-auto">
              {lang === 'ar' ? item.bodyAr : item.bodyEn}
            </div>
          </div>
        )}

        {/* Tags */}
        {item.tags && item.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-[#075B50] dark:text-[#C5A15B]" />
            {item.tags.map((t, i) => (
              <span
                key={i}
                className="px-2.5 py-1 rounded-md bg-[#F8F5ED] dark:bg-[#0B1324] border border-[#101C32]/10 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300"
              >
                {t}
              </span>
            ))}
          </div>
        )}

        {/* Academic References */}
        {item.references && item.references.length > 0 && (
          <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 space-y-2">
            <h3 className="text-xs font-bold text-[#075B50] dark:text-[#C5A15B] flex items-center gap-1.5">
              <BookmarkCheck className="w-4 h-4" />
              <span>{lang === 'ar' ? 'المراجع والمصادر' : 'References'}</span>
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {item.references.map((r, i) => (
                <li key={r.id || i}>
                  [{i + 1}] {r.title}
                  {r.author ? ` — ${r.author}` : ''}
                  {r.year ? ` (${r.year})` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-4 border-t border-[#101C32]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {item.fileSize && <span dir="ltr">{item.fileSize} · </span>}
            {item.downloads} {lang === 'ar' ? 'تنزيل' : 'downloads'}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {item.externalUrl && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-lg border border-[#101C32]/15 dark:border-white/15 text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] inline-flex items-center gap-1.5 hover:border-[#075B50]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'فتح الرابط الخارجي' : 'External Link'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyCitation}
              className="h-10 px-4 rounded-lg border border-[#101C32]/15 dark:border-white/15 text-xs font-semibold text-[#101C32] dark:text-[#F8F5ED] inline-flex items-center gap-1.5 hover:border-[#075B50]"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'نسخ الاقتباس' : 'Copy Citation'}</span>
            </button>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="h-10 px-5 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>
                {item.fileUrl
                  ? lang === 'ar'
                    ? 'تحميل الملف (PDF)'
                    : 'Download File'
                  : lang === 'ar'
                    ? 'تصدير ملخص نصي'
                    : 'Export Summary'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
