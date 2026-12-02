import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Library,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type { ChatTurn, HealthStatus, Language } from '../types/platform';
import { resolveAiConnectionDisplay } from '../utils/assistantStatus';

interface AssistantViewProps {
  lang: Language;
  health: HealthStatus | null;
  onRefreshHealth?: () => Promise<HealthStatus | null>;
}

const MAX_QUESTION_LEN = 1500;
const CLIENT_CHAT_TIMEOUT_MS = 42000;

export function AssistantView({ lang, health, onRefreshHealth }: AssistantViewProps) {
  const [sessionId, setSessionId] = useState<string>('');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastErrorCode, setLastErrorCode] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [activeModel, setActiveModel] = useState<string>('');

  useEffect(() => {
    if ((!health || !health.aiConfigured) && onRefreshHealth) {
      setCheckingHealth(true);
      onRefreshHealth().finally(() => setCheckingHealth(false));
    }
  }, [health, onRefreshHealth]);

  const statusDisplay = resolveAiConnectionDisplay(health, lang, lastErrorCode);
  const displayModel = activeModel || health?.model || '';

  const handleManualHealthCheck = async () => {
    if (!onRefreshHealth || checkingHealth) return;
    setCheckingHealth(true);
    setLastErrorCode(null);
    await onRefreshHealth();
    setCheckingHealth(false);
  };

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

  const sendMessage = async (textOverride?: string, isRetry = false) => {
    const question = (textOverride ?? input).trim();
    if (question.length < 2 || loading) return;

    setErrorBanner(null);
    setLastErrorCode(null);
    setLastFailedQuestion(null);
    if (!textOverride) setInput('');

    if (!isRetry) {
      const optimisticUser: ChatTurn = {
        id: `local-u-${Date.now()}`,
        role: 'user',
        content: question,
      };
      setMessages((prev) => [...prev, optimisticUser]);
    }
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_CHAT_TIMEOUT_MS);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          sessionId: sessionId || undefined,
          message: question,
          language: lang,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const code = typeof data.error === 'string' ? data.error : null;
        setLastErrorCode(code);
        if (code === 'GEMINI_NOT_CONFIGURED' && onRefreshHealth) {
          void onRefreshHealth();
        }
        const msg =
          (lang === 'ar' ? data.messageAr : data.messageEn) ||
          data.detail ||
          (lang === 'ar' ? 'تعذر الحصول على رد من المساعد العلمي.' : 'Failed to receive assistant response.');
        setErrorBanner(msg);
        setLastFailedQuestion(question);
        return;
      }

      if (data.sessionId) {
        setSessionId(data.sessionId);
      }
      if (data.model) {
        setActiveModel(String(data.model));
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
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setLastErrorCode(isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_CONNECTION_FAILED');
      setErrorBanner(
        isTimeout
          ? lang === 'ar'
            ? 'انتهت مهلة الانتظار أثناء الاتصال بالخدمة السحابية. يمكنك إعادة إرسال السؤال.'
            : 'Connection timed out while waiting for the cloud AI response. You can retry now.'
          : lang === 'ar'
            ? 'انقطع الاتصال بالخادم حالياً. يرجى التحقق من الشبكة والمحاولة مجدداً.'
            : 'Network connection to the server failed. Please try again.'
      );
      setLastFailedQuestion(question);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const badgeStyles =
    statusDisplay.state === 'connected'
      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
      : statusDisplay.state === 'checking'
        ? 'bg-slate-800/70 border-slate-500/40 text-slate-200'
        : 'bg-amber-950/60 border-amber-500/40 text-amber-200';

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
          <div className="flex items-center gap-2">
            <div
              data-testid="ai-connection-status"
              data-state={statusDisplay.state}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${badgeStyles}`}
            >
              {statusDisplay.state === 'connected' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : statusDisplay.state === 'checking' ? (
                <Loader2 className="w-4 h-4 text-slate-300 animate-spin shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>
                {statusDisplay.label}
                {statusDisplay.state === 'connected' && displayModel ? ` (${displayModel})` : ''}
              </span>
            </div>

            {onRefreshHealth && (
              <button
                type="button"
                onClick={handleManualHealthCheck}
                disabled={checkingHealth}
                aria-label={lang === 'ar' ? 'فحص حالة الاتصال' : 'Check AI connection'}
                title={lang === 'ar' ? 'فحص حالة الاتصال' : 'Check AI connection'}
                className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${checkingHealth ? 'animate-spin' : ''}`} />
              </button>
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

      {/* Honest Service Availability Notice ONLY when server explicitly reports missing GEMINI_API_KEY */}
      {statusDisplay.showMissingKeyNotice && (
        <div
          role="status"
          data-testid="ai-unconfigured-notice"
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
                ? 'لتفعيل الإجابات العلمية الحية عبر Google Gemini API، يجب ضبط المتغير البيئي GEMINI_API_KEY في إعدادات الخادم (Environment Variables في Vercel أو Secrets). يعمل المساعد حالياً على فحص نطاق التخصص والالتزام بالضوابط المنهجية.'
                : 'To enable live scholarly answers via Google Gemini API, configure GEMINI_API_KEY in server Environment Variables (Vercel or Secrets). Domain guardrails remain active.'}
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
            <div className="text-xs text-slate-500 dark:text-slate-400 animate-pulse inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>
                {lang === 'ar'
                  ? 'جاري البحث في المكتبة وإعداد الإجابة العلمية عبر Gemini...'
                  : 'Searching library and generating scholarly response via Gemini...'}
              </span>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              data-testid="ai-error-banner"
              className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3"
            >
              <span>{errorBanner}</span>
              {lastFailedQuestion && (
                <button
                  type="button"
                  onClick={() => sendMessage(lastFailedQuestion, true)}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              )}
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
