import type { HealthStatus, Language } from '../types/platform';

export type AiConnectionState = 'checking' | 'connected' | 'unconfigured' | 'error';

export interface AiStatusDisplay {
  state: AiConnectionState;
  label: string;
  showMissingKeyNotice: boolean;
}

export function resolveAiConnectionDisplay(
  health: HealthStatus | null,
  lang: Language,
  runtimeErrorCode?: string | null
): AiStatusDisplay {
  if (!health) {
    return {
      state: 'checking',
      label: lang === 'ar' ? 'جاري التحقق من الاتصال بخدمة Gemini API...' : 'Checking Gemini API connection...',
      showMissingKeyNotice: false,
    };
  }

  if (!health.aiConfigured) {
    return {
      state: 'unconfigured',
      label:
        lang === 'ar'
          ? 'غير متصل (بانتظار مفتاح GEMINI_API_KEY)'
          : 'Offline (GEMINI_API_KEY unset)',
      showMissingKeyNotice: true,
    };
  }

  if (runtimeErrorCode === 'GEMINI_AUTH_ERROR') {
    return {
      state: 'error',
      label:
        lang === 'ar'
          ? 'تعذر التوثيق مع Gemini API — تحقق من المفتاح'
          : 'Gemini API authentication error — check key',
      showMissingKeyNotice: false,
    };
  }

  return {
    state: 'connected',
    label:
      lang === 'ar'
        ? 'متصل بخدمة Google Gemini API'
        : 'Google Gemini API Connected',
    showMissingKeyNotice: false,
  };
}
