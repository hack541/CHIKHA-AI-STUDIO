import { LanguageCode, SafetyCategory, SafetyThreshold } from '../types/studio';

export interface TranslationBundle {
  appName: string;
  appTagline: string;
  nav: {
    chat: string;
    history: string;
    prompts: string;
    controls: string;
    settings: string;
    whatsNew: string;
  };
  chat: {
    newChat: string;
    history: string;
    placeholder: string;
    send: string;
    stop: string;
    copy: string;
    copied: string;
    regenerate: string;
    retry: string;
    edit: string;
    saveAndSend: string;
    cancel: string;
    edited: string;
    thinking: string;
    emptyTitle: string;
    emptySubtitle: string;
    missingKeyTitle: string;
    missingKeyBody: string;
    addKeyCta: string;
    missingModelTitle: string;
    missingModelBody: string;
    loadModelsCta: string;
    realErrorLabel: string;
    quickPrompts: Array<{ title: string; prompt: string }>;
  };
  history: {
    title: string;
    newChat: string;
    searchPlaceholder: string;
    empty: string;
    noResults: string;
    rename: string;
    saveName: string;
    delete: string;
    exportChat: string;
    exportMd: string;
    exportJson: string;
    exportAll: string;
    clearAll: string;
    confirmClearAll: string;
    cancel: string;
    messagesCount: (n: number) => string;
    defaultTitle: string;
  };
  models: {
    pickerLabel: string;
    noModelSelected: string;
    searchPlaceholder: string;
    refresh: string;
    loading: string;
    emptyNeedKey: string;
    emptyNoModels: string;
    inputLimit: string;
    outputLimit: string;
    loadedCount: (n: number) => string;
  };
  controls: {
    title: string;
    subtitle: string;
    modelSection: string;
    systemInstruction: string;
    systemInstructionHint: string;
    systemInstructionPlaceholder: string;
    clearSystemInstruction: string;
    parametersSection: string;
    temperature: string;
    temperatureDefault: string;
    temperatureCustom: string;
    temperatureHint: string;
    maxOutputTokens: string;
    maxTokensDefault: string;
    maxTokensCustom: string;
    maxTokensHint: string;
    safetySection: string;
    safetyHint: string;
    safetyCategories: Record<SafetyCategory, string>;
    safetyThresholds: Record<SafetyThreshold, string>;
    chatBehavior: string;
    streamResponses: string;
    enterToSend: string;
    showTimestamps: string;
    resetControls: string;
  };
  settings: {
    title: string;
    subtitle: string;
    apiKeySection: string;
    apiKeySubtitle: string;
    apiKeyPrivacyNote: string;
    apiKeyLabel: string;
    apiKeyPlaceholder: string;
    getApiKeyLink: string;
    saveKey: string;
    saved: string;
    testKey: string;
    testing: string;
    deleteKey: string;
    showKey: string;
    hideKey: string;
    statusValid: (count: number) => string;
    statusUntested: string;
    statusMissing: string;
    realErrorLabel: string;
    appearanceSection: string;
    language: string;
    arabic: string;
    english: string;
    theme: string;
    darkTheme: string;
    lightTheme: string;
    notificationsSection: string;
    notificationsNativeDesc: string;
    notificationsWebDesc: string;
    notificationsNativeBadge: string;
    notificationsWebBadge: string;
    testNotification: string;
    sending: string;
    aboutSection: string;
    versionLabel: string;
    viewWhatsNew: string;
    remainingStagesNote: string;
  };
}

const ar: TranslationBundle = {
  appName: 'CHIKHA AI',
  appTagline: 'مساحة عمل ذكاء اصطناعي بسيطة وسريعة',
  nav: {
    chat: 'المحادثة',
    history: 'السجل',
    prompts: 'القوالب',
    controls: 'التحكم',
    settings: 'الإعدادات',
    whatsNew: 'ما الجديد',
  },
  chat: {
    newChat: 'محادثة جديدة',
    history: 'السجل',
    placeholder: 'اكتب رسالتك هنا (عربي، دارجة تونسية، أو إنجليزي)...',
    send: 'إرسال',
    stop: 'إيقاف',
    copy: 'نسخ',
    copied: 'تم النسخ',
    regenerate: 'إعادة التوليد',
    retry: 'إعادة المحاولة',
    edit: 'تعديل',
    saveAndSend: 'حفظ وإرسال',
    cancel: 'إلغاء',
    edited: 'معدّلة',
    thinking: 'جاري كتابة الرد...',
    emptyTitle: 'مرحباً بك في CHIKHA AI',
    emptySubtitle:
      'مساعدك الذكي السهل والسريع. اكتب بالعربية الفصحى، بالدارجة التونسية، أو بالإنجليزية.',
    missingKeyTitle: 'أضف مفتاح Gemini API أولاً',
    missingKeyBody:
      'المفتاح يُحفظ على جهازك فقط ويُرسل في ترويسة x-goog-api-key. يقبل أي صيغة مفتاح (بما فيها AQ.).',
    addKeyCta: 'فتح الإعدادات',
    missingModelTitle: 'اختر موديلاً من القائمة',
    missingModelBody:
      'يتم تحميل الموديلات المتوفرة مباشرةً من Gemini API بدون أسماء ثابتة.',
    loadModelsCta: 'تحميل الموديلات',
    realErrorLabel: 'تفاصيل الخطأ من الخادم:',
    quickPrompts: [
      {
        title: 'حوار بالدارجة التونسية',
        prompt: 'عسلامة! جاوبني بالدارجة التونسية واعطيني 3 نصائح باش ننظّم نهاري.',
      },
      {
        title: 'اكتب كود TypeScript',
        prompt: 'اكتب دالة TypeScript نظيفة لإعادة المحاولة (retry) مع تأخير متزايد، مع مثال استخدام.',
      },
      {
        title: 'لخّص فكرة أو نص',
        prompt: 'فسّرلي ببساطة كيفاش يخدم streaming في تطبيقات الذكاء الاصطناعي.',
      },
    ],
  },
  history: {
    title: 'سجل المحادثات',
    newChat: 'محادثة جديدة',
    searchPlaceholder: 'ابحث في العناوين والرسائل...',
    empty: 'لا توجد محادثات بعد. ابدأ أول محادثة!',
    noResults: 'لا توجد نتائج مطابقة لبحثك.',
    rename: 'إعادة تسمية',
    saveName: 'حفظ',
    delete: 'حذف',
    exportChat: 'تصدير',
    exportMd: 'Markdown',
    exportJson: 'JSON',
    exportAll: 'تصدير الكل (JSON)',
    clearAll: 'مسح السجل',
    confirmClearAll: 'تأكيد مسح الكل',
    cancel: 'إلغاء',
    messagesCount: (n) => (n === 0 ? 'فارغة' : n === 1 ? 'رسالة واحدة' : `${n} رسائل`),
    defaultTitle: 'محادثة جديدة',
  },
  models: {
    pickerLabel: 'الموديل',
    noModelSelected: 'اختر موديلاً',
    searchPlaceholder: 'ابحث في الموديلات المحمّلة...',
    refresh: 'تحديث القائمة',
    loading: 'جاري تحميل الموديلات من API...',
    emptyNeedKey: 'أضف مفتاح Gemini API في الإعدادات لتحميل الموديلات المتاحة.',
    emptyNoModels: 'لم يتم العثور على موديلات تدعم generateContent لهذا المفتاح.',
    inputLimit: 'الإدخال',
    outputLimit: 'الإخراج',
    loadedCount: (n) => `${n} موديل متاح`,
  },
  controls: {
    title: 'التحكم والنموذج',
    subtitle: 'الموديلات المحمّلة مباشرةً من API وإعدادات التوليد والأمان.',
    modelSection: 'الموديل النشط (ديناميكي)',
    systemInstruction: 'تعليمات النظام (System Instructions)',
    systemInstructionHint:
      'المساعد يردّ تلقائياً بنفس لغة المستخدم (بما فيها الدارجة التونسية). أضف هنا توجيهات إضافية.',
    systemInstructionPlaceholder: 'مثال: كن مختصراً، واستعمل الدارجة التونسية أو الفصحى حسب سؤالي...',
    clearSystemInstruction: 'مسح',
    parametersSection: 'معاملات التوليد',
    temperature: 'الحرارة (Temperature)',
    temperatureDefault: 'افتراضي الموديل',
    temperatureCustom: 'قيمة مخصصة',
    temperatureHint: 'قيمة أقل = إجابات أدق وأكثر ثباتاً. قيمة أعلى = إبداع أكبر.',
    maxOutputTokens: 'الحد الأقصى للرموز (Max Output Tokens)',
    maxTokensDefault: 'افتراضي الموديل',
    maxTokensCustom: 'قيمة مخصصة',
    maxTokensHint: 'اتركه على الوضع الافتراضي إذا أردت أن يختار الموديل الطول المناسب تلقائياً.',
    safetySection: 'إعدادات الأمان (Safety Settings)',
    safetyHint: 'اختر مستوى الحجب لكل فئة أو اتركها على افتراضي الموديل.',
    safetyCategories: {
      HARM_CATEGORY_HARASSMENT: 'المضايقة',
      HARM_CATEGORY_HATE_SPEECH: 'خطاب الكراهية',
      HARM_CATEGORY_SEXUALLY_EXPLICIT: 'محتوى جنسي صريح',
      HARM_CATEGORY_DANGEROUS_CONTENT: 'محتوى خطير',
    },
    safetyThresholds: {
      DEFAULT: 'افتراضي',
      BLOCK_NONE: 'بدون حجب',
      BLOCK_ONLY_HIGH: 'حجب العالي فقط',
      BLOCK_MEDIUM_AND_ABOVE: 'حجب المتوسط فما فوق',
      BLOCK_LOW_AND_ABOVE: 'حجب المنخفض فما فوق',
    },
    chatBehavior: 'سلوك المحادثة',
    streamResponses: 'بث الردود مباشرةً (Streaming)',
    enterToSend: 'إرسال الرسالة بزر Enter',
    showTimestamps: 'إظهار توقيت الرسائل',
    resetControls: 'استعادة الإعدادات الافتراضية',
  },
  settings: {
    title: 'الإعدادات',
    subtitle: 'مفتاح Gemini API، اللغة، المظهر، والإشعارات.',
    apiKeySection: 'مفتاح Gemini API',
    apiKeySubtitle: 'يتم قبول أي صيغة مفتاح (بما فيها AQ.) ويُتحقّق منه مباشرةً عبر Gemini API.',
    apiKeyPrivacyNote:
      'خصوصية كاملة: المفتاح محفوظ على جهازك فقط، ويُرسل في ترويسة x-goog-api-key، ولا يُكتب أبداً في الكود أو السجلات.',
    apiKeyLabel: 'مفتاح Gemini',
    apiKeyPlaceholder: 'الصق مفتاح Gemini هنا (مثال: AIza... أو AQ....)',
    getApiKeyLink: 'احصل على مفتاح من Google AI Studio',
    saveKey: 'حفظ المفتاح',
    saved: 'تم الحفظ',
    testKey: 'اختبار المفتاح',
    testing: 'جاري الاختبار...',
    deleteKey: 'حذف المفتاح',
    showKey: 'إظهار المفتاح',
    hideKey: 'إخفاء المفتاح',
    statusValid: (count) => `المفتاح صالح ✓ — تم تحميل ${count} موديل من Gemini API`,
    statusUntested: 'محفوظ على جهازك — اضغط "اختبار المفتاح" للتحقق وتحميل الموديلات.',
    statusMissing: 'لم يتم إضافة مفتاح Gemini بعد.',
    realErrorLabel: 'الخطأ الحقيقي من API:',
    appearanceSection: 'اللغة والمظهر',
    language: 'لغة الواجهة',
    arabic: 'العربية',
    english: 'English',
    theme: 'المظهر',
    darkTheme: 'داكن',
    lightTheme: 'فاتح',
    notificationsSection: 'الإشعارات',
    notificationsNativeDesc:
      'يوصلك إشعار محلي عندما ينتهي رد الذكاء الاصطناعي والتطبيق في الخلفية.',
    notificationsWebDesc:
      'الإشعارات المحلية الأصلية تشتغل تلقائياً داخل تطبيق Capacitor Android.',
    notificationsNativeBadge: 'Capacitor Android مفعّل',
    notificationsWebBadge: 'وضع المتصفح',
    testNotification: 'Test notification',
    sending: 'جاري الإرسال...',
    aboutSection: 'حول التطبيق',
    versionLabel: 'الإصدار الحالي',
    viewWhatsNew: 'عرض سجل التحديثات',
    remainingStagesNote: 'المرحلة 1 مكتملة (الميزات 1–4 + صفحة المفتاح).',
  },
};

const en: TranslationBundle = {
  appName: 'CHIKHA AI',
  appTagline: 'A simpler, faster AI workspace',
  nav: {
    chat: 'Chat',
    history: 'History',
    prompts: 'Prompts',
    controls: 'Controls',
    settings: 'Settings',
    whatsNew: "What's New",
  },
  chat: {
    newChat: 'New Chat',
    history: 'History',
    placeholder: 'Type your message (English, Arabic, or Tunisian Darija)...',
    send: 'Send',
    stop: 'Stop',
    copy: 'Copy',
    copied: 'Copied',
    regenerate: 'Regenerate',
    retry: 'Retry',
    edit: 'Edit',
    saveAndSend: 'Save & Send',
    cancel: 'Cancel',
    edited: 'edited',
    thinking: 'Generating reply...',
    emptyTitle: 'Welcome to CHIKHA AI',
    emptySubtitle:
      'Your fast, simple AI workspace. Write in English, Arabic, or Tunisian Darija.',
    missingKeyTitle: 'Add your Gemini API key first',
    missingKeyBody:
      'Your key stays only on this device and is sent via the x-goog-api-key header. Any key format is accepted (including AQ.).',
    addKeyCta: 'Open Settings',
    missingModelTitle: 'Select a runtime model',
    missingModelBody:
      'Available models are fetched live from the Gemini API with no hardcoded names.',
    loadModelsCta: 'Load Models',
    realErrorLabel: 'Real API error:',
    quickPrompts: [
      {
        title: 'Chat in Tunisian Darija',
        prompt: 'عسلامة! جاوبني بالدارجة التونسية واعطيني 3 نصائح باش ننظّم نهاري.',
      },
      {
        title: 'Write TypeScript code',
        prompt: 'Write a clean TypeScript retry helper with exponential backoff and a short usage example.',
      },
      {
        title: 'Explain streaming',
        prompt: 'Explain simply how SSE streaming works in AI chat apps.',
      },
    ],
  },
  history: {
    title: 'Chat History',
    newChat: 'New Chat',
    searchPlaceholder: 'Search titles and messages...',
    empty: 'No conversations yet. Start your first chat!',
    noResults: 'No conversations match your search.',
    rename: 'Rename',
    saveName: 'Save',
    delete: 'Delete',
    exportChat: 'Export',
    exportMd: 'Markdown',
    exportJson: 'JSON',
    exportAll: 'Export All (JSON)',
    clearAll: 'Clear All',
    confirmClearAll: 'Confirm Clear',
    cancel: 'Cancel',
    messagesCount: (n) => (n === 0 ? 'Empty' : n === 1 ? '1 message' : `${n} messages`),
    defaultTitle: 'New Chat',
  },
  models: {
    pickerLabel: 'Model',
    noModelSelected: 'Select model',
    searchPlaceholder: 'Search loaded models...',
    refresh: 'Refresh list',
    loading: 'Loading models from API...',
    emptyNeedKey: 'Add your Gemini API key in Settings to load available models.',
    emptyNoModels: 'No models supporting generateContent were returned for this key.',
    inputLimit: 'In',
    outputLimit: 'Out',
    loadedCount: (n) => `${n} models available`,
  },
  controls: {
    title: 'Controls & Model',
    subtitle: 'Live runtime models from Gemini API plus generation and safety controls.',
    modelSection: 'Active Model (Runtime)',
    systemInstruction: 'System Instructions',
    systemInstructionHint:
      'The assistant automatically replies in the user’s language (including Tunisian Darija). Add extra instructions here.',
    systemInstructionPlaceholder: 'Example: Be concise and answer step by step...',
    clearSystemInstruction: 'Clear',
    parametersSection: 'Generation Parameters',
    temperature: 'Temperature',
    temperatureDefault: 'Model default',
    temperatureCustom: 'Custom value',
    temperatureHint: 'Lower values produce more focused answers; higher values add creativity.',
    maxOutputTokens: 'Max Output Tokens',
    maxTokensDefault: 'Model default',
    maxTokensCustom: 'Custom value',
    maxTokensHint: 'Keep on model default to avoid unexpectedly short or rejected replies.',
    safetySection: 'Safety Settings',
    safetyHint: 'Choose a block threshold per category or leave on model default.',
    safetyCategories: {
      HARM_CATEGORY_HARASSMENT: 'Harassment',
      HARM_CATEGORY_HATE_SPEECH: 'Hate Speech',
      HARM_CATEGORY_SEXUALLY_EXPLICIT: 'Sexually Explicit',
      HARM_CATEGORY_DANGEROUS_CONTENT: 'Dangerous Content',
    },
    safetyThresholds: {
      DEFAULT: 'Default',
      BLOCK_NONE: 'Block none',
      BLOCK_ONLY_HIGH: 'Block only high',
      BLOCK_MEDIUM_AND_ABOVE: 'Block medium & above',
      BLOCK_LOW_AND_ABOVE: 'Block low & above',
    },
    chatBehavior: 'Chat Behavior',
    streamResponses: 'Stream responses live',
    enterToSend: 'Press Enter to send',
    showTimestamps: 'Show message timestamps',
    resetControls: 'Reset defaults',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Gemini API key, language, theme, and notifications.',
    apiKeySection: 'Gemini API Key',
    apiKeySubtitle: 'Accepts any key format (including AQ.) and validates solely via the Gemini API.',
    apiKeyPrivacyNote:
      'Private by design: saved only on your device, sent in the x-goog-api-key header, never hardcoded or logged.',
    apiKeyLabel: 'Gemini Key',
    apiKeyPlaceholder: 'Paste your Gemini key (e.g., AIza... or AQ....)',
    getApiKeyLink: 'Get a key from Google AI Studio',
    saveKey: 'Save Key',
    saved: 'Saved',
    testKey: 'Test Key',
    testing: 'Testing...',
    deleteKey: 'Delete Key',
    showKey: 'Show key',
    hideKey: 'Hide key',
    statusValid: (count) => `Key valid ✓ — loaded ${count} models from Gemini API`,
    statusUntested: 'Saved on device — click Test Key to verify and load models.',
    statusMissing: 'No Gemini API key added yet.',
    realErrorLabel: 'Real API error:',
    appearanceSection: 'Language & Theme',
    language: 'Interface Language',
    arabic: 'العربية',
    english: 'English',
    theme: 'Theme',
    darkTheme: 'Dark',
    lightTheme: 'Light',
    notificationsSection: 'Notifications',
    notificationsNativeDesc:
      'Receive a local alert when an AI reply finishes while the app is in the background.',
    notificationsWebDesc:
      'Native local notifications activate automatically inside the Capacitor Android app.',
    notificationsNativeBadge: 'Capacitor Android Active',
    notificationsWebBadge: 'Web Browser Mode',
    testNotification: 'Test notification',
    sending: 'Sending...',
    aboutSection: 'About',
    versionLabel: 'Current Version',
    viewWhatsNew: "View What's New",
    remainingStagesNote: 'Stage 1 ready (Features 1–4 + API Key page).',
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  ar,
  en,
};
