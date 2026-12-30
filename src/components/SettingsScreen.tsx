import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Globe,
  Info,
  Loader2,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  LanguageCode,
  RouterApiEntry,
  RouterLogEntry,
  StudioSettings,
  ThemeMode,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import {
  isNativeNotificationsSupported,
  sendTestNotification,
} from '../services/notificationService';
import { CURRENT_APP_VERSION } from '../data/changelog';
import { ApiManagerSection } from './ApiManagerSection';

interface SettingsScreenProps {
  settings: StudioSettings;
  routerApis: RouterApiEntry[];
  routerLogs: RouterLogEntry[];
  t: TranslationBundle;
  onUpdateSettings: (next: StudioSettings) => void;
  onUpdateRouterApis: (next: RouterApiEntry[]) => void;
  onAddRouterLog: (entry: RouterLogEntry) => void;
  onClearRouterLogs: () => void;
  onNavigateToWhatsNew: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  routerApis,
  routerLogs,
  t,
  onUpdateSettings,
  onUpdateRouterApis,
  onAddRouterLog,
  onClearRouterLogs,
  onNavigateToWhatsNew,
}) => {
  const isAr = settings.language === 'ar';
  const [notifSending, setNotifSending] = useState(false);
  const [notifResult, setNotifResult] = useState<{ ok: boolean; message: string } | null>(null);
  const isNativeNotifications = isNativeNotificationsSupported();

  // Notify in Settings ONLY when any enabled API key returned 401/403 (invalid)
  const invalidApis = routerApis.filter((a) => a.enabled && a.status === 'invalid');

  const handleTestNotification = async () => {
    setNotifSending(true);
    setNotifResult(null);
    const result = await sendTestNotification();
    setNotifResult(result);
    setNotifSending(false);
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5 pb-10">
        {/* Title */}
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[var(--chikha-text-primary)]">
            {t.settings.title}
          </h2>
          <p className="text-xs text-[var(--chikha-text-secondary)] mt-0.5">
            {t.settings.subtitle}
          </p>
        </div>

        {/* Settings-only Invalid Key Alert */}
        {invalidApis.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-[var(--chikha-danger-bg)] border border-[var(--chikha-danger-border)] text-xs text-[var(--chikha-danger-text)] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0">
              <div className="font-bold">
                {isAr
                  ? `تنبيه: ${invalidApis.length} مفتاح API غير صالح (401/403)`
                  : `Notice: ${invalidApis.length} invalid API key(s) (401/403)`}
              </div>
              <p className="leading-relaxed opacity-90">
                {isAr
                  ? `تم تعطيل التوجيه مؤقتاً نحو: ${invalidApis.map((a) => a.name).join('، ')}. راجع المفتاح واضغط "اختبار" لإعادة التفعيل. هذا التنبيه يظهر في الإعدادات فقط.`
                  : `Routing skipped: ${invalidApis.map((a) => a.name).join(', ')}. Update the key and click Test to restore. This notice appears in Settings only.`}
              </p>
            </div>
          </div>
        )}

        {/* SECTION 1: Multi-Provider API Manager & Private Router Log */}
        <ApiManagerSection
          apis={routerApis}
          logs={routerLogs}
          language={settings.language}
          onUpdateApis={onUpdateRouterApis}
          onAddLog={onAddRouterLog}
          onClearLogs={onClearRouterLogs}
        />

        {/* SECTION 2: Language & Theme */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)] mb-3">
              <Globe className="w-4 h-4 text-[var(--chikha-accent)]" />
              <span>{t.settings.language}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['ar', t.settings.arabic],
                  ['en', t.settings.english],
                ] as Array<[LanguageCode, string]>
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, language: code })}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-all ${
                    settings.language === code
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] border-transparent text-white'
                      : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--chikha-border)]">
            <div className="text-sm font-semibold text-[var(--chikha-text-primary)] mb-3">
              {t.settings.theme}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['dark', t.settings.darkTheme, Moon],
                  ['light', t.settings.lightTheme, Sun],
                ] as Array<[ThemeMode, string, React.ComponentType<{ className?: string }>]>
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, theme: mode })}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
                    settings.theme === mode
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] border-transparent text-white'
                      : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: Capacitor Native Android Notifications */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <Bell className="w-4 h-4 text-[var(--chikha-accent-2)]" />
              <span>{t.settings.notificationsSection}</span>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${
                isNativeNotifications
                  ? 'bg-[var(--chikha-success-bg)] text-[var(--chikha-success-text)] border border-[var(--chikha-success-border)]'
                  : 'bg-[var(--chikha-bg-elevated)] text-[var(--chikha-text-secondary)] border border-[var(--chikha-border)]'
              }`}
            >
              {isNativeNotifications
                ? t.settings.notificationsNativeBadge
                : t.settings.notificationsWebBadge}
            </span>
          </div>

          <p className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed">
            {isNativeNotifications
              ? t.settings.notificationsNativeDesc
              : t.settings.notificationsWebDesc}
          </p>

          <button
            type="button"
            onClick={handleTestNotification}
            disabled={notifSending}
            className="min-h-[40px] px-4 rounded-xl border border-[var(--chikha-accent)]/50 bg-[var(--chikha-accent-soft)] hover:border-[var(--chikha-accent)] text-xs font-semibold text-[var(--chikha-text-primary)] inline-flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {notifSending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.settings.sending}</span>
              </>
            ) : (
              <>
                <Bell className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
                <span>{t.settings.testNotification}</span>
              </>
            )}
          </button>

          {notifResult && (
            <div
              className={`text-xs flex items-start gap-1.5 pt-1 ${
                notifResult.ok ? 'text-emerald-400' : 'text-[var(--chikha-text-secondary)]'
              }`}
            >
              {notifResult.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span>{notifResult.message}</span>
            </div>
          )}
        </section>

        {/* SECTION 4: About & Version */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <Info className="w-4 h-4 text-[var(--chikha-accent)]" />
              <span>{t.settings.aboutSection}</span>
            </div>
            <button
              type="button"
              onClick={onNavigateToWhatsNew}
              className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] hover:border-[var(--chikha-accent)]/60 text-xs font-medium text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
              <span>{t.settings.viewWhatsNew}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--chikha-text-secondary)]">
            <span>
              {t.settings.versionLabel}:{' '}
              <strong className="font-mono text-[var(--chikha-text-primary)]">
                {CURRENT_APP_VERSION}
              </strong>
            </span>
            <span>
              {isAr
                ? 'موجه ذكاء اصطناعي متعدد المزودين + ذاكرة مشتركة'
                : 'Multi-provider AI router + shared project memory'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
