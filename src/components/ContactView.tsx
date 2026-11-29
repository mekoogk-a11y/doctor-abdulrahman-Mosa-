import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, Phone, Send } from 'lucide-react';
import type { Language, ProfileData } from '../types/platform';
import { validateContactInput } from '../utils/searchAndFilter';

interface ContactViewProps {
  lang: Language;
  profile: ProfileData;
  onSubmitMessage: (payload: {
    name: string;
    email: string;
    phone: string;
    organization: string;
    type: 'invitation' | 'general' | 'admission';
    subject: string;
    message: string;
  }) => Promise<boolean>;
}

export function ContactView({ lang, profile, onSubmitMessage }: ContactViewProps) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    organization: '',
    type: 'invitation' as 'invitation' | 'general' | 'admission',
    subject: '',
    message: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateContactInput(form);
    if (!check.valid) {
      setErrorMsg(
        check.errorKey === 'invalid_email'
          ? lang === 'ar'
            ? 'يرجى إدخال بريد إلكتروني صحيح.'
            : 'Please enter a valid email address.'
          : lang === 'ar'
            ? 'يرجى إكمال كافة الحقول المطلوبة.'
            : 'Please fill in all required fields.'
      );
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    const ok = await onSubmitMessage(form);
    setSubmitting(false);
    if (ok) {
      setSubmitted(true);
      setForm({
        name: '',
        email: '',
        phone: '',
        organization: '',
        type: 'invitation',
        subject: '',
        message: '',
      });
    } else {
      setErrorMsg(
        lang === 'ar'
          ? 'تعذر إرسال الرسالة، يرجى المحاولة مجدداً.'
          : 'Unable to send message, please try again.'
      );
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <header className="border-b border-[#101C32]/10 dark:border-white/10 pb-6 space-y-2">
        <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
          {lang === 'ar' ? 'القنوات الرسمية المعتمدة' : 'Verified Official Channels'}
        </div>
        <h1 className="text-3xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
          {lang === 'ar' ? 'التواصل والاستضافة العلمية' : 'Contact & Scientific Hosting'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
          {lang === 'ar'
            ? 'نموذج دعوة الدكتور للمحاضرات والندوات والجامعات والمؤتمرات، والمراسلات العامة عبر الأرقام الرسمية.'
            : 'Official invitation form for university lectures, seminars, and conferences, plus direct verified phone channels.'}
        </p>
      </header>

      {/* Two Verified Phone Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-7 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-4">
          <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
            {lang === 'ar' ? 'خط التواصل – السودان' : 'Direct Line – Sudan'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#101C32] dark:text-[#F8F5ED]" dir="ltr">
            {profile.sudanPhone}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`tel:${profile.sudanPhone.replace(/\s+/g, '')}`}
              className="h-10 px-4 rounded-lg bg-[#101C32] dark:bg-[#C5A15B] text-[#F8F5ED] dark:text-[#101C32] text-xs font-semibold inline-flex items-center gap-2"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'اتصال هاتفي' : 'Call'}</span>
            </a>
            <a
              href={`https://wa.me/${profile.sudanPhone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'واتساب السودان' : 'WhatsApp Sudan'}</span>
            </a>
          </div>
        </div>

        <div className="p-7 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-4">
          <div className="text-xs font-semibold text-[#075B50] dark:text-[#C5A15B]">
            {lang === 'ar' ? 'خط التواصل – نيوزيلندا' : 'Direct Line – New Zealand'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#101C32] dark:text-[#F8F5ED]" dir="ltr">
            {profile.nzPhone}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`tel:${profile.nzPhone.replace(/\s+/g, '')}`}
              className="h-10 px-4 rounded-lg bg-[#101C32] dark:bg-[#C5A15B] text-[#F8F5ED] dark:text-[#101C32] text-xs font-semibold inline-flex items-center gap-2"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'اتصال هاتفي' : 'Call'}</span>
            </a>
            <a
              href={`https://wa.me/${profile.nzPhone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-lg bg-[#075B50] hover:bg-[#064A41] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'واتساب نيوزيلندا' : 'WhatsApp New Zealand'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Invitation & General Messaging Form */}
      <section className="p-8 rounded-2xl bg-white dark:bg-[#131F36] border border-[#101C32]/10 dark:border-white/10 space-y-6">
        <h2 className="text-xl font-bold text-[#101C32] dark:text-[#F8F5ED]">
          {lang === 'ar' ? 'نموذج الاستضافة العلمية والمراسلة' : 'Scientific Hosting & Contact Form'}
        </h2>

        {submitted ? (
          <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#075B50] dark:text-emerald-400" />
            <h3 className="text-base font-bold text-[#101C32] dark:text-[#F8F5ED]">
              {lang === 'ar' ? 'تم استلام رسالتك وحفظها في سجل الإدارة بنجاح' : 'Your message has been received and logged'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lang === 'ar' ? 'سيتم مراجعة الطلب والتواصل معكم عبر القنوات المرفقة.' : 'Your request will be reviewed shortly.'}
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="px-4 py-2 rounded-lg bg-[#075B50] text-white text-xs font-semibold"
            >
              {lang === 'ar' ? 'إرسال طلب آخر' : 'Send Another Message'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {errorMsg && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold mb-1.5">
                  {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold mb-1.5">
                  {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-semibold mb-1.5">
                  {lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
                </label>
                <input
                  id="contact-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-org" className="block text-xs font-semibold mb-1.5">
                  {lang === 'ar' ? 'الجامعة أو المؤسسة' : 'University / Institution'}
                </label>
                <input
                  id="contact-org"
                  type="text"
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-type" className="block text-xs font-semibold mb-1.5">
                  {lang === 'ar' ? 'نوع المراسلة' : 'Inquiry Type'}
                </label>
                <select
                  id="contact-type"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as 'invitation' | 'general' | 'admission' })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
                >
                  <option value="invitation">{lang === 'ar' ? 'دعوة لمحاضرة / ندوة / مؤتمر' : 'Lecture / Conference Invitation'}</option>
                  <option value="general">{lang === 'ar' ? 'مراسلة عامة' : 'General Inquiry'}</option>
                  <option value="admission">{lang === 'ar' ? 'استفسار عن الأكاديمية والدورات' : 'Academy & Courses'}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'موضوع الدعوة أو الرسالة *' : 'Subject *'}
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'التفاصيل *' : 'Message Details *'}
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full p-3.5 rounded-lg border border-[#101C32]/15 dark:border-white/15 bg-[#F8F5ED] dark:bg-[#0B1324] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-xl bg-[#075B50] hover:bg-[#064A41] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? (lang === 'ar' ? 'جاري الإرسال...' : 'Sending...') : lang === 'ar' ? 'إرسال الطلب' : 'Send Request'}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
