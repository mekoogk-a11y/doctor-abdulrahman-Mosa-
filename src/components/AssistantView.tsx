import React, { useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Library,
  Send,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type { ChatTurn, HealthStatus, Language } from '../types/platform';

interface AssistantViewProps {
  lang: Language;
  health: HealthStatus | null;
}

const MAX_QUESTION_LEN = 1500;

export function AssistantView({ lang, health }: AssistantViewProps) {
  const [sessionId, setSessionId] = useState<string>('');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const aiConnected = Boolean(health?.aiConfigured);

  const starterQuestions =
    lang === 'ar'
      ? [
          'ما هي الضوابط المنهجية لدراسة مقارنة الأديان من المنظور الإسلامي؟',
          'كيف يوجّه القرآن الكريم الحوار العلمي الهادئ مع أهل الكتاب؟',
          'ما الفرق المنهجي بين النص الأصلي والتفسير في دراسة النصوص الدينية؟',
        ]
      : [
          'What are the methodological principles of comparative religion from an Islamic perspective?',
          'How does the Quran frame respectful scholarly dialogue with People of the Book?',
          'How do scholars distinguish between primary religious text and theological interpretation?',
        ];

  const sendMessage = async (textOverride?: string) => {
    const question = (textOverride ?? input).trim();
    if (question.length < 2 || loading) return;

    setErrorBanner(null);
    if (!textOverride) setInput('');

    const optimisticUser: ChatTurn = {
      id: `local-u-${Date.now()}`,
      role: 'user',
      content: question,
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId || undefined,
          message: question,
          language: lang,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg =
          (lang === 'ar' ? data.messageAr : data.messageEn) ||
          data.detail ||
          (lang === 'ar' ? 'تعذر الحصول على رد من المساعد العلمي.' : 'Failed to receive assistant response.');
        setErrorBanner(msg);
        return;
      }

      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      const assistantTurn: ChatTurn = {
        id: `local-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        citations: data.citations || [],
        usedLibraryRag: Boolean(data.usedLibraryRag),
        domainBlocked: Boolean(data.domainBlocked),
      };
      setMessages((prev) => [...prev, assistantTurn]);
    } catch {
      setErrorBanner(
        lang === 'ar'
          ? 'انقطع الاتصال بالخادم حالياً. يرجى التحقق من الشبكة والمحاولة مجدداً.'
          : 'Network connection to the server failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <header className="p-6 sm:p-8 rounded-2xl bg-[#101C32] text-[#F8F5ED] border border-[#C5A15B]/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C5A15B]">
              <Sparkles className="w-4 h-4" />
              <span>
                {lang === 'ar'
                  ? 'المساعد التخصصي الموثق'
                  : 'Specialized Scholarly Assistant'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              {lang === 'ar'
                ? 'المساعد العلمي لمقارنة الأديان'
                : 'Islamic Comparative Religion AI Assistant'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {lang === 'ar'
                ? 'مقارنة الأديان · العقيدة الإسلامية · دراسة النصوص الدينية · حوار الحضارات'
                : 'Comparative Religion · Islamic Creed · Religious Scriptures · Dialogue of Civilizations'}
            </p>
          </div>

          {/* Live Connection Indicator */}
          <div
            data-testid="ai-connection-status"
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${
              aiConnected
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
            }`}
          >
            {aiConnected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{lang === 'ar' ? 'متصل بخدمة Gemini API' : 'Gemini API Connected'}</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-400" />
                <span>
                  {lang === 'ar'
                    ? 'غير متصل (بانتظار مفتاح GEMINI_API_KEY)'
                    : 'Offline (GEMINI_API_KEY unset)'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Methodological Safeguards Strip */}
        <div className="pt-3 border-t border-white/10 text-xs text-slate-300 flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C5A15B]" />
            {lang === 'ar'
              ? 'مرجعية إسلامية علمية · احترام جميع الأديان · دون اختلاق آيات أو أحاديث'
              : 'Islamic methodology · Respectful tone · No fabricated citations'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Library className="w-3.5 h-3.5 text-[#C5A15B]" />
            {lang === 'ar'
              ? 'يفصل بين مصادر مكتبة الدكتور المرفوعة والمعرفة العامة'
              : 'Distinguishes uploaded library sources from general knowledge'}
          </span>
        </div>
      </header>

      {/* Honest Service Availability Notice if Key Missing */}
      {!aiConnected && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <div className="font-bold">
              {lang === 'ar'
                ? 'الخدمة السحابية للذكاء الاصطناعي غير مفعّلة بعد'
                : 'Cloud AI Service Not Yet Configured'}
            </div>
            <p className="leading-relaxed">
              {lang === 'ar'
                ? 'لتفعيل الإجابات العلمية الحية عبر Google Gemini API، يجب ضبط المتغير البيئي GEMINI_API_KEY في إعدادات الخادم (Secrets / Vercel Environment Variables). يعمل المساعد حالياً على فحص نطاق التخصص والالتزام بالضوابط المنهجية.'
                : 'To enable live scholarly answers via Google Gemini API, configure GEMINI_API_KEY in server environment variables (Settings > Secrets or Vercel). Domain guardrails remain active.'}
            </p>
          </div>
        </div>
      )}

      {/* Conversation Surface */}
      <section className="rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 sm:p-7 space-y-5 overflow-y-auto max-h-[560px]">
          {messages.length === 0 ? (
            <div className="py-8 space-y-6 text-center max-w-2xl mx-auto">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-[#101C32] dark:text-[#F8F5ED]">
                  {lang === 'ar'
                    ? 'اطرح سؤالك العلمي في مقارنة الأديان وحوار الحضارات'
                    : 'Ask a Scholarly Question in Comparative Religion & Dialogue'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'يبحث المساعد أولاً في الكتب والبحوث المرفوعة في مكتبة الموقع ثم يقدم الإجابة العلمية الموثقة باللغة العربية أو الإنجليزية.'
                    : 'The assistant searches uploaded library PDFs and research first, then provides a structured scholarly answer.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-start">
                {starterQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="p-3.5 rounded-xl border border-[#101C32]/10 dark:border-white/10 bg-[#F8F5ED] dark:bg-[#0B1324] hover:border-[#075B50] text-xs sm:text-sm text-[#101C32] dark:text-[#F8F5ED] transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-4 sm:p-5 space-y-3 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-[#075B50] text-white'
                      : 'bg-[#F8F5ED] dark:bg-[#0B1324] text-[#101C32] dark:text-slate-100 border border-[#101C32]/10 dark:border-white/10'
                  }`}
                >
                  {turn.role === 'assistant' && !turn.domainBlocked && (
                    <div className="text-[11px] font-semibold text-[#075B50] dark:text-[#C5A15B] flex items-center gap-1.5 pb-1 border-b border-[#101C32]/10 dark:border-white/10">
                      <BookMarked className="w-3.5 h-3.5" />
                      <span>
                        {turn.usedLibraryRag
                          ? lang === 'ar'
                            ? 'مستند إلى مصادر مرفوعة في مكتبة المنصة + المنهج العلمي'
                            : 'Grounded in Uploaded Library Sources + General Scholarship'
                          : lang === 'ar'
                            ? 'من المعرفة العلمية العامة (لا توجد وثيقة مطابقة مرفوعة في المكتبة)'
                            : 'General Scholarly Knowledge (No matching uploaded library source)'}
                      </span>
                    </div>
                  )}

                  <div className="whitespace-pre-line">{turn.content}</div>

                  {turn.citations && turn.citations.length > 0 && (
                    <div className="pt-3 border-t border-[#101C32]/10 dark:border-white/10 space-y-2">
                      <div className="text-xs font-bold text-[#075B50] dark:text-[#C5A15B]">
                        {lang === 'ar' ? 'إحالات مكتبة المنصة:' : 'Platform Library Citations:'}
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {turn.citations.map((c, idx) => (
                          <li
                            key={`${c.documentId}-${c.page}-${idx}`}
                            className="p-2.5 rounded-lg bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10"
                          >
                            <div className="font-semibold text-[#101C32] dark:text-[#F8F5ED]">
                              {c.title} — {lang === 'ar' ? `صفحة ${c.page}` : `Page ${c.page}`}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                              {c.excerpt}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="text-xs text-slate-500 dark:text-slate-400 animate-pulse">
              {lang === 'ar' ? 'جاري البحث في المكتبة وإعداد الإجابة العلمية...' : 'Searching library and preparing response...'}
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm"
            >
              {errorBanner}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-[#101C32]/10 dark:border-white/10 bg-[#F8F5ED]/50 dark:bg-[#0B1324]/40 space-y-2"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              maxLength={MAX_QUESTION_LEN}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label={lang === 'ar' ? 'اكتب سؤالك في مقارنة الأديان' : 'Ask your comparative religion question'}
              placeholder={
                lang === 'ar'
                  ? 'اكتب سؤالك في مقارنة الأديان أو العقيدة أو النصوص الدينية...'
                  : 'Ask a question on comparative religion, theology, or dialogue...'
              }
              className="flex-1 h-12 px-4 rounded-xl border border-[#101C32]/20 dark:border-white/20 bg-white dark:bg-[#131F36] text-sm text-[#101C32] dark:text-[#F8F5ED] focus:outline-none focus:ring-2 focus:ring-[#075B50]"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length < 2}
              className="h-12 px-6 rounded-xl bg-[#075B50] hover:bg-[#064A41] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إرسال السؤال' : 'Ask Assistant'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums px-1">
            <span>
              {lang === 'ar'
                ? 'لا يقدم المساعد نفسه مفتياً؛ للفتوى يُرجع للعلماء المختصين.'
                : 'Scholarly research assistant only; not a substitute for formal religious rulings.'}
            </span>
            <span>
              {input.length} / {MAX_QUESTION_LEN}
            </span>
          </div>
        </form>
      </section>
    </div>
  );
}
