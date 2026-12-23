import { type Locale } from '../tokens'

export const TRANSLATIONS = {
  en: {
    'common.signOut': 'Sign out',
    'common.dashboard': 'Dashboard',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.retry': 'Retry',
    'common.close': 'Close',
    'common.search': 'Search',
    'common.submit': 'Submit',
    'state.loading': 'Loading workspace data…',
    'state.empty': 'No records found.',
    'state.error': 'Something went wrong while loading data.',
    'state.offline': 'Offline draft mode — changes are not confirmed until synced online.',
    'state.permissionDenied': 'You do not have permission to view or perform this action.',
    'pos.searchPlaceholder': 'Scan barcode, SKU, or product name (F2)',
    'pos.checkout': 'Complete sale (F8)',
    'pos.total': 'Total',
    'validation.required': '{field} is required.',
    'validation.positiveAmount': '{field} must be greater than zero.',
    'validation.invalidGstin': 'Enter a valid 15-character GSTIN.',
    'validation.invalidPhone': 'Enter a valid 10-digit Indian mobile number.',
  },
  hi: {
    'common.signOut': 'साइन आउट करें',
    'common.dashboard': 'डैशबोर्ड',
    'common.save': 'सहेजें',
    'common.cancel': 'रद्द करें',
    'common.retry': 'पुनः प्रयास करें',
    'common.close': 'बंद करें',
    'common.search': 'खोजें',
    'common.submit': 'सबमिट करें',
    'state.loading': 'डेटा लोड हो रहा है…',
    'state.empty': 'कोई रिकॉर्ड नहीं मिला।',
    'state.error': 'डेटा लोड करते समय त्रुटि हुई।',
    'state.offline': 'ऑफ़लाइन ड्राफ्ट मोड — ऑनलाइन सिंक होने तक लेन-देन पक्का नहीं है।',
    'state.permissionDenied': 'आपको यह कार्य करने या देखने की अनुमति नहीं है।',
    'pos.searchPlaceholder': 'बारकोड, SKU या उत्पाद नाम खोजें (F2)',
    'pos.checkout': 'बिल पूरा करें (F8)',
    'pos.total': 'कुल राशि',
    'validation.required': '{field} आवश्यक है।',
    'validation.positiveAmount': '{field} शून्य से अधिक होना चाहिए।',
    'validation.invalidGstin': 'मान्य 15-अक्षरों का GSTIN दर्ज करें।',
    'validation.invalidPhone': 'मान्य 10-अंकों का मोबाइल नंबर दर्ज करें।',
  },
  mr: {
    'common.signOut': 'साइन आउट करा',
    'common.dashboard': 'डॅशबोर्ड',
    'common.save': 'जतन करा',
    'common.cancel': 'रद्द करा',
    'common.retry': 'पुन्हा प्रयत्न करा',
    'common.close': 'बंद करा',
    'common.search': 'शोधा',
    'common.submit': 'सबमिट करा',
    'state.loading': 'माहिती लोड होत आहे…',
    'state.empty': 'कोणतीही नोंद आढळली नाही.',
    'state.error': 'माहिती लोड करताना त्रुटी आली.',
    'state.offline': 'ऑफलाइन मसुदा मोड — ऑनलाइन सिंक होईपर्यंत व्यवहार निश्चित नाही.',
    'state.permissionDenied': 'तुम्हाला ही कृती करण्याची किंवा पाहण्याची परवानगी नाही.',
    'pos.searchPlaceholder': 'बारकोड, SKU किंवा उत्पादनाचे नाव शोधा (F2)',
    'pos.checkout': 'विक्री पूर्ण करा (F8)',
    'pos.total': 'एकूण रक्कम',
    'validation.required': '{field} आवश्यक आहे.',
    'validation.positiveAmount': '{field} शून्यापेक्षा जास्त असावे.',
    'validation.invalidGstin': 'वैध 15-अक्षरी GSTIN प्रविष्ट करा.',
    'validation.invalidPhone': 'वैध 10-अंकी मोबाईल क्रमांक प्रविष्ट करा.',
  },
} as const

export type TranslationKey = keyof (typeof TRANSLATIONS)['en']

/** Translate key into `locale` with automatic fallback to English and `{param}` interpolation. */
export function t(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dict = TRANSLATIONS[locale] ?? TRANSLATIONS.en
  let text: string = dict[key] ?? TRANSLATIONS.en[key] ?? key
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v))
    }
  }
  return text
}
