import { PromptCategory, PromptTemplate } from '../types/studio';

export const PROMPT_CATEGORIES: PromptCategory[] = [
  'coding',
  'debugging',
  'translation',
  'writing',
  'studying',
  'summarizing',
  'custom',
];

export const PROMPT_CATEGORY_META: Record<
  PromptCategory,
  { labelAr: string; labelEn: string }
> = {
  coding: { labelAr: 'البرمجة', labelEn: 'Coding' },
  debugging: { labelAr: 'تصحيح الأخطاء', labelEn: 'Debugging' },
  translation: { labelAr: 'الترجمة', labelEn: 'Translation' },
  writing: { labelAr: 'الكتابة', labelEn: 'Writing' },
  studying: { labelAr: 'الدراسة', labelEn: 'Studying' },
  summarizing: { labelAr: 'التلخيص', labelEn: 'Summarizing' },
  custom: { labelAr: 'مخصص', labelEn: 'Custom' },
};

const BASE_TS = 1735540000000;

export function getDefaultPromptTemplates(): PromptTemplate[] {
  const templates: Array<Omit<PromptTemplate, 'createdAt' | 'updatedAt'>> = [
    // ---------- CODING ----------
    {
      id: 'tpl_coding_ar_1',
      title: 'بناء ميزة كاملة',
      category: 'coding',
      language: 'ar',
      content:
        'اكتب كوداً نظيفاً وجاهزاً للإنتاج بلغة {language} لتنفيذ الميزة التالية: {feature}.\n\nاشرح باختصار:\n1. البنية المقترحة\n2. الحالات الحدية (Edge cases)\n3. مثال استخدام عملي',
      isFavorite: true,
      isDefault: true,
    },
    {
      id: 'tpl_coding_ar_2',
      title: 'مراجعة وتحسين كود',
      category: 'coding',
      language: 'ar',
      content:
        'راجع الكود التالي من حيث الأداء، الأمان، وسهولة القراءة، ثم اقترح نسخة محسّنة مع توضيح سبب كل تعديل:\n\n```\n{code}\n```',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_coding_en_1',
      title: 'Build a Production Feature',
      category: 'coding',
      language: 'en',
      content:
        'Write clean, production-ready {language} code to implement: {feature}.\n\nInclude:\n1. Key design decisions\n2. Edge cases handled\n3. A concise usage example',
      isFavorite: true,
      isDefault: true,
    },
    {
      id: 'tpl_coding_en_2',
      title: 'Refactor & Review Code',
      category: 'coding',
      language: 'en',
      content:
        'Review the following code for bugs, security issues, performance, and readability. Provide an improved version and briefly explain each change:\n\n```\n{code}\n```',
      isFavorite: false,
      isDefault: true,
    },

    // ---------- DEBUGGING ----------
    {
      id: 'tpl_debugging_ar_1',
      title: 'تحليل رسالة خطأ',
      category: 'debugging',
      language: 'ar',
      content:
        'أواجه هذا الخطأ في مشروعي:\n\n{error}\n\nإطار العمل / اللغة: {stack}\n\nاشرح السبب الجذري المحتمل وأعطني خطوات إصلاح واضحة ومرتبة مع الكود المعدّل إن وجد.',
      isFavorite: true,
      isDefault: true,
    },
    {
      id: 'tpl_debugging_ar_2',
      title: 'إيجاد سبب سلوك غير متوقع',
      category: 'debugging',
      language: 'ar',
      content:
        'الكود التالي لا يعمل كما هو متوقع.\n- السلوك المتوقع: {expected}\n- السلوك الفعلي: {actual}\n\n```\n{code}\n```\n\nحدّد المشكلة وأعطني الحل مباشرة.',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_debugging_en_1',
      title: 'Diagnose an Error',
      category: 'debugging',
      language: 'en',
      content:
        'I am getting this error:\n\n{error}\n\nTech stack: {stack}\n\nExplain the most likely root cause and give clear step-by-step instructions to fix it.',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_debugging_en_2',
      title: 'Fix Unexpected Behavior',
      category: 'debugging',
      language: 'en',
      content:
        'This code behaves unexpectedly.\n- Expected: {expected}\n- Actual: {actual}\n\n```\n{code}\n```\n\nFind the bug and provide a minimal, safe fix.',
      isFavorite: false,
      isDefault: true,
    },

    // ---------- TRANSLATION ----------
    {
      id: 'tpl_translation_ar_1',
      title: 'ترجمة احترافية طبيعية',
      category: 'translation',
      language: 'ar',
      content:
        'ترجم النص التالي إلى {target_language} بأسلوب طبيعي وواضح يحافظ على المعنى والنبرة ({tone}):\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_translation_ar_2',
      title: 'ترجمة إلى الدارجة التونسية',
      category: 'translation',
      language: 'ar',
      content:
        'حوّل أو ترجم النص التالي إلى الدارجة التونسية اليومية المفهومة بأسلوب طبيعي ومختصر:\n\n{text}',
      isFavorite: true,
      isDefault: true,
    },
    {
      id: 'tpl_translation_en_1',
      title: 'Natural Localization',
      category: 'translation',
      language: 'en',
      content:
        'Translate the following text into {target_language} with a natural {tone} tone, keeping the original intent and nuance:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_translation_en_2',
      title: 'Translate Technical Docs',
      category: 'translation',
      language: 'en',
      content:
        'Translate the technical documentation below into {target_language}. Preserve code snippets, identifiers, and formatting exactly:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },

    // ---------- WRITING ----------
    {
      id: 'tpl_writing_ar_1',
      title: 'كتابة رسالة بريد إلكتروني',
      category: 'writing',
      language: 'ar',
      content:
        'اكتب رسالة بريد إلكتروني بأسلوب {tone} حول الموضوع التالي: {topic}.\nالجمهور المستهدف: {audience}.\nاجعلها واضحة، مختصرة، ومباشرة مع عنوان مقترح للرسالة.',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_writing_ar_2',
      title: 'إعادة صياغة احترافية',
      category: 'writing',
      language: 'ar',
      content:
        'أعد صياغة النص التالي ليكون أكثر وضوحاً واحترافية بأسلوب {tone} مع الحفاظ على المعنى الأصلي:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_writing_en_1',
      title: 'Draft a Clear Email',
      category: 'writing',
      language: 'en',
      content:
        'Write a concise, {tone} email about: {topic}.\nAudience: {audience}.\nInclude a clear subject line and a simple call to action.',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_writing_en_2',
      title: 'Polish & Rewrite Text',
      category: 'writing',
      language: 'en',
      content:
        'Rewrite the following text to be clearer, sharper, and more engaging using a {tone} tone:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },

    // ---------- STUDYING ----------
    {
      id: 'tpl_studying_ar_1',
      title: 'شرح مفهوم ببساطة',
      category: 'studying',
      language: 'ar',
      content:
        'اشرح لي مفهوم "{topic}" بمستوى {level} باستخدام:\n1. تعريف بسيط\n2. مثال من الحياة اليومية\n3. الأخطاء الشائعة\n4. سؤال سريع لاختبار فهمي',
      isFavorite: true,
      isDefault: true,
    },
    {
      id: 'tpl_studying_ar_2',
      title: 'اختبار مراجعة سريع',
      category: 'studying',
      language: 'ar',
      content:
        'أنشئ اختباراً من 5 أسئلة حول "{topic}" بمستوى {level} (متنوعة بين اختيار متعدد وسؤال تطبيقي)، ثم اكتب الإجابات النموذجية مع شرح مختصر في الأسفل.',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_studying_en_1',
      title: 'Explain Like a Mentor',
      category: 'studying',
      language: 'en',
      content:
        'Explain "{topic}" for a {level} learner.\nInclude:\n1. Simple core idea\n2. Concrete real-world analogy\n3. Common pitfalls\n4. One quick check-your-understanding question',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_studying_en_2',
      title: 'Practice Quiz Generator',
      category: 'studying',
      language: 'en',
      content:
        'Create a 5-question quiz on "{topic}" at {level} difficulty. Place the answer key with short explanations at the end.',
      isFavorite: false,
      isDefault: true,
    },

    // ---------- SUMMARIZING ----------
    {
      id: 'tpl_summarizing_ar_1',
      title: 'ملخص في نقاط أساسية',
      category: 'summarizing',
      language: 'ar',
      content:
        'لخّص النص التالي في {points} نقاط واضحة ومباشرة، ثم اختم بجملة واحدة تمثّل الفكرة الرئيسية:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_summarizing_ar_2',
      title: 'ملخص اجتماع ومهام',
      category: 'summarizing',
      language: 'ar',
      content:
        'استخرج من ملاحظات الاجتماع التالية:\n1. أبرز القرارات\n2. قائمة المهام والمسؤولين\n3. النقاط المفتوحة للنقاش\n\n{notes}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_summarizing_en_1',
      title: 'Key Bullet Summary',
      category: 'summarizing',
      language: 'en',
      content:
        'Summarize the text below in {points} crisp bullet points, followed by a one-sentence takeaway:\n\n{text}',
      isFavorite: false,
      isDefault: true,
    },
    {
      id: 'tpl_summarizing_en_2',
      title: 'Meeting Action Items',
      category: 'summarizing',
      language: 'en',
      content:
        'From the meeting notes below, extract:\n1. Key decisions\n2. Action items (owner + next step)\n3. Open questions\n\n{notes}',
      isFavorite: false,
      isDefault: true,
    },
  ];

  return templates.map((tpl, idx) => ({
    ...tpl,
    createdAt: BASE_TS + idx * 1000,
    updatedAt: BASE_TS + idx * 1000,
  }));
}
