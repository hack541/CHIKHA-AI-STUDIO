import { LanguageCode } from '../types/studio';

export interface TranslationBundle {
  nav: {
    chat: string;
    preview: string;
    files: string;
    code: string;
    settings: string;
    whatsNew: string;
  };
  chat: {
    newChat: string;
    history: string;
    clearChat: string;
    confirmClear: string;
    cancel: string;
    placeholder: string;
    send: string;
    stop: string;
    attach: string;
    copy: string;
    copied: string;
    regenerate: string;
    retry: string;
    thinking: string;
    emptyTitle: string;
    emptySubtitle: string;
    searchHistory: string;
    noHistory: string;
    clearAllHistory: string;
    openCode: string;
    openPreview: string;
  };
  preview: {
    title: string;
    mobile: string;
    tablet: string;
    desktop: string;
    refresh: string;
    editCode: string;
    emptyNote: string;
  };
  files: {
    title: string;
    upload: string;
    newFile: string;
    search: string;
    all: string;
    images: string;
    code: string;
    docs: string;
    empty: string;
    attachToChat: string;
    openInCode: string;
    download: string;
    delete: string;
  };
  code: {
    title: string;
    newSnippet: string;
    copy: string;
    saveToFiles: string;
    saved: string;
    sendToPreview: string;
    askAi: string;
    download: string;
    empty: string;
  };
  settings: {
    title: string;
    language: string;
    theme: string;
    aiPreferences: string;
    chatPreferences: string;
    about: string;
    version: string;
    model: string;
    reasoningDepth: string;
    systemPrompt: string;
    streamResponses: string;
    enterToSend: string;
    autoExtractCode: string;
    showTimestamps: string;
    resetDefaults: string;
  };
}

const en: TranslationBundle = {
  nav: {
    chat: 'Chat',
    preview: 'Preview',
    files: 'Files',
    code: 'Code',
    settings: 'Settings',
    whatsNew: "What's New",
  },
  chat: {
    newChat: 'New Chat',
    history: 'History',
    clearChat: 'Clear',
    confirmClear: 'Confirm Clear',
    cancel: 'Cancel',
    placeholder: 'Ask CHIKHA AI anything, paste code, or attach files...',
    send: 'Send',
    stop: 'Stop',
    attach: 'Attach',
    copy: 'Copy',
    copied: 'Copied',
    regenerate: 'Regenerate',
    retry: 'Retry',
    thinking: 'Generating response...',
    emptyTitle: 'CHIKHA AI STUDIO 2027',
    emptySubtitle: 'Start a conversation, attach images or documents, or generate live UI previews and code.',
    searchHistory: 'Search conversations...',
    noHistory: 'No conversations yet.',
    clearAllHistory: 'Clear All',
    openCode: 'Open in Code',
    openPreview: 'Preview',
  },
  preview: {
    title: 'Live Preview',
    mobile: 'Mobile',
    tablet: 'Tablet',
    desktop: 'Desktop',
    refresh: 'Refresh',
    editCode: 'Edit Code',
    emptyNote: 'Interactive HTML/CSS/SVG code generated in Chat or edited in Code renders live here.',
  },
  files: {
    title: 'Studio Files',
    upload: 'Upload Files',
    newFile: 'New File',
    search: 'Search files...',
    all: 'All',
    images: 'Images',
    code: 'Code',
    docs: 'Documents',
    empty: 'No files in your workspace yet. Upload images, documents, or save code snippets from Chat.',
    attachToChat: 'Attach to Chat',
    openInCode: 'Open in Code',
    download: 'Download',
    delete: 'Delete',
  },
  code: {
    title: 'Code Workspace',
    newSnippet: 'New Snippet',
    copy: 'Copy',
    saveToFiles: 'Save to Files',
    saved: 'Saved',
    sendToPreview: 'Preview',
    askAi: 'Ask AI to Review',
    download: 'Download',
    empty: 'Write or edit code here, or open any code block from Chat.',
  },
  settings: {
    title: 'Studio Settings',
    language: 'Language',
    theme: 'Theme',
    aiPreferences: 'AI Preferences',
    chatPreferences: 'Chat Preferences',
    about: 'About CHIKHA AI',
    version: 'App Version',
    model: 'AI Model',
    reasoningDepth: 'Reasoning Depth',
    systemPrompt: 'Custom System Instructions',
    streamResponses: 'Stream responses live',
    enterToSend: 'Press Enter to send message',
    autoExtractCode: 'Auto-save code blocks to Files',
    showTimestamps: 'Show message timestamps',
    resetDefaults: 'Reset Preferences',
  },
};

const ar: TranslationBundle = {
  nav: {
    chat: 'المحادثة',
    preview: 'المعاينة',
    files: 'الملفات',
    code: 'الأكواد',
    settings: 'الإعدادات',
    whatsNew: 'ما الجديد',
  },
  chat: {
    newChat: 'محادثة جديدة',
    history: 'السجل',
    clearChat: 'مسح',
    confirmClear: 'تأكيد المسح',
    cancel: 'إلغاء',
    placeholder: 'اسأل CHIKHA AI أي شيء، أو ألصق كوداً، أو أرفق ملفات...',
    send: 'إرسال',
    stop: 'إيقاف',
    attach: 'إرفاق',
    copy: 'نسخ',
    copied: 'تم النسخ',
    regenerate: 'إعادة التوليد',
    retry: 'إعادة المحاولة',
    thinking: 'جاري إنشاء الرد...',
    emptyTitle: 'CHIKHA AI STUDIO 2027',
    emptySubtitle: 'ابدأ محادثة ذكية، أرفق صوراً أو مستندات، أو أنشئ معاينات وأكواداً تفاعلية.',
    searchHistory: 'ابحث في المحادثات...',
    noHistory: 'لا توجد محادثات بعد.',
    clearAllHistory: 'مسح الكل',
    openCode: 'فتح في المحرر',
    openPreview: 'معاينة',
  },
  preview: {
    title: 'المعاينة المباشرة',
    mobile: 'جوال',
    tablet: 'لوحي',
    desktop: 'سطح المكتب',
    refresh: 'تحديث',
    editCode: 'تعديل الكود',
    emptyNote: 'تظهر هنا المعاينة التفاعلية لأكواد HTML و CSS و SVG المنشأة في المحادثة أو المحرر.',
  },
  files: {
    title: 'ملفات الاستوديو',
    upload: 'رفع ملفات',
    newFile: 'ملف جديد',
    search: 'ابحث في الملفات...',
    all: 'الكل',
    images: 'صور',
    code: 'أكواد',
    docs: 'مستندات',
    empty: 'لا توجد ملفات بعد. ارفع صوراً أو مستندات أو احفظ مقاطع الكود من المحادثة.',
    attachToChat: 'إرفاق بالمحادثة',
    openInCode: 'فتح في المحرر',
    download: 'تنزيل',
    delete: 'حذف',
  },
  code: {
    title: 'مساحة الأكواد',
    newSnippet: 'مقطع جديد',
    copy: 'نسخ',
    saveToFiles: 'حفظ في الملفات',
    saved: 'تم الحفظ',
    sendToPreview: 'معاينة',
    askAi: 'مراجعة بالذكاء الاصطناعي',
    download: 'تنزيل',
    empty: 'اكتب أو عدل الكود هنا، أو افتح أي مقطع برمجي من المحادثة.',
  },
  settings: {
    title: 'إعدادات الاستوديو',
    language: 'اللغة',
    theme: 'المظهر',
    aiPreferences: 'تفضيلات الذكاء الاصطناعي',
    chatPreferences: 'تفضيلات المحادثة',
    about: 'حول CHIKHA AI',
    version: 'إصدار التطبيق',
    model: 'نموذج الذكاء الاصطناعي',
    reasoningDepth: 'عمق التحليل',
    systemPrompt: 'تعليمات النظام المخصصة',
    streamResponses: 'بث الردود مباشرة',
    enterToSend: 'الإرسال عند الضغط على Enter',
    autoExtractCode: 'حفظ الأكواد تلقائياً في الملفات',
    showTimestamps: 'إظهار توقيت الرسائل',
    resetDefaults: 'استعادة الافتراضي',
  },
};

const fr: TranslationBundle = {
  nav: {
    chat: 'Chat',
    preview: 'Aperçu',
    files: 'Fichiers',
    code: 'Code',
    settings: 'Paramètres',
    whatsNew: 'Nouveautés',
  },
  chat: {
    newChat: 'Nouveau chat',
    history: 'Historique',
    clearChat: 'Effacer',
    confirmClear: 'Confirmer',
    cancel: 'Annuler',
    placeholder: 'Demandez à CHIKHA AI, collez du code ou joignez des fichiers...',
    send: 'Envoyer',
    stop: 'Arrêter',
    attach: 'Joindre',
    copy: 'Copier',
    copied: 'Copié',
    regenerate: 'Régénérer',
    retry: 'Réessayer',
    thinking: 'Génération en cours...',
    emptyTitle: 'CHIKHA AI STUDIO 2027',
    emptySubtitle: 'Démarrez une discussion, joignez des images ou créez des aperçus web en direct.',
    searchHistory: 'Rechercher...',
    noHistory: 'Aucune conversation.',
    clearAllHistory: 'Tout effacer',
    openCode: 'Ouvrir dans Code',
    openPreview: 'Aperçu',
  },
  preview: {
    title: 'Aperçu en direct',
    mobile: 'Mobile',
    tablet: 'Tablette',
    desktop: 'Bureau',
    refresh: 'Actualiser',
    editCode: 'Éditer le code',
    emptyNote: 'Le code HTML/CSS/SVG généré dans le Chat ou édité dans Code s’affiche ici.',
  },
  files: {
    title: 'Fichiers du Studio',
    upload: 'Importer',
    newFile: 'Nouveau fichier',
    search: 'Rechercher des fichiers...',
    all: 'Tous',
    images: 'Images',
    code: 'Code',
    docs: 'Documents',
    empty: 'Aucun fichier pour le moment. Importez des images ou enregistrez du code.',
    attachToChat: 'Joindre au Chat',
    openInCode: 'Ouvrir dans Code',
    download: 'Télécharger',
    delete: 'Supprimer',
  },
  code: {
    title: 'Éditeur de Code',
    newSnippet: 'Nouveau',
    copy: 'Copier',
    saveToFiles: 'Enregistrer',
    saved: 'Enregistré',
    sendToPreview: 'Aperçu',
    askAi: 'Analyser avec l’IA',
    download: 'Télécharger',
    empty: 'Écrivez du code ici ou ouvrez un bloc depuis le Chat.',
  },
  settings: {
    title: 'Paramètres',
    language: 'Langue',
    theme: 'Thème',
    aiPreferences: 'Préférences IA',
    chatPreferences: 'Préférences Chat',
    about: 'À propos de CHIKHA AI',
    version: 'Version',
    model: 'Modèle IA',
    reasoningDepth: 'Niveau de réflexion',
    systemPrompt: 'Instructions système',
    streamResponses: 'Diffusion en continu',
    enterToSend: 'Entrée pour envoyer',
    autoExtractCode: 'Sauvegarder le code généré',
    showTimestamps: 'Afficher l’heure',
    resetDefaults: 'Réinitialiser',
  },
};

const es: TranslationBundle = {
  nav: {
    chat: 'Chat',
    preview: 'Vista previa',
    files: 'Archivos',
    code: 'Código',
    settings: 'Ajustes',
    whatsNew: 'Novedades',
  },
  chat: {
    newChat: 'Nuevo chat',
    history: 'Historial',
    clearChat: 'Limpiar',
    confirmClear: 'Confirmar',
    cancel: 'Cancelar',
    placeholder: 'Pregunta a CHIKHA AI, pega código o adjunta archivos...',
    send: 'Enviar',
    stop: 'Detener',
    attach: 'Adjuntar',
    copy: 'Copiar',
    copied: 'Copiado',
    regenerate: 'Regenerar',
    retry: 'Reintentar',
    thinking: 'Generando respuesta...',
    emptyTitle: 'CHIKHA AI STUDIO 2027',
    emptySubtitle: 'Inicia una conversación, adjunta imágenes o genera vistas previas y código en vivo.',
    searchHistory: 'Buscar conversaciones...',
    noHistory: 'Sin conversaciones aún.',
    clearAllHistory: 'Borrar todo',
    openCode: 'Abrir en Código',
    openPreview: 'Vista previa',
  },
  preview: {
    title: 'Vista previa en vivo',
    mobile: 'Móvil',
    tablet: 'Tableta',
    desktop: 'Escritorio',
    refresh: 'Actualizar',
    editCode: 'Editar código',
    emptyNote: 'El código HTML/CSS/SVG del Chat o del editor de Código se renderiza aquí.',
  },
  files: {
    title: 'Archivos del Estudio',
    upload: 'Subir archivos',
    newFile: 'Nuevo archivo',
    search: 'Buscar archivos...',
    all: 'Todos',
    images: 'Imágenes',
    code: 'Código',
    docs: 'Documentos',
    empty: 'No hay archivos aún. Sube imágenes, documentos o guarda código desde el Chat.',
    attachToChat: 'Adjuntar al Chat',
    openInCode: 'Abrir en Código',
    download: 'Descargar',
    delete: 'Eliminar',
  },
  code: {
    title: 'Espacio de Código',
    newSnippet: 'Nuevo',
    copy: 'Copiar',
    saveToFiles: 'Guardar',
    saved: 'Guardado',
    sendToPreview: 'Vista previa',
    askAi: 'Revisar con IA',
    download: 'Descargar',
    empty: 'Escribe código aquí o abre cualquier bloque desde el Chat.',
  },
  settings: {
    title: 'Ajustes del Estudio',
    language: 'Idioma',
    theme: 'Tema',
    aiPreferences: 'Preferencias de IA',
    chatPreferences: 'Preferencias de Chat',
    about: 'Acerca de CHIKHA AI',
    version: 'Versión',
    model: 'Modelo de IA',
    reasoningDepth: 'Profundidad de análisis',
    systemPrompt: 'Instrucciones del sistema',
    streamResponses: 'Respuestas en tiempo real',
    enterToSend: 'Enviar con Enter',
    autoExtractCode: 'Guardar bloques de código',
    showTimestamps: 'Mostrar marcas de tiempo',
    resetDefaults: 'Restablecer',
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en,
  ar,
  fr,
  es,
};
