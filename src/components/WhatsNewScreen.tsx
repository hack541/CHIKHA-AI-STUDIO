import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CHANGELOG_DATA, CURRENT_APP_VERSION, VersionRelease } from '../data/changelog';
import { ScreenId } from '../types/studio';
import { TranslationBundle } from '../i18n/translations';

interface WhatsNewScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onCheckForUpdate?: () => void;
  hasPwaUpdate?: boolean;
  onApplyPwaUpdate?: () => void;
  t: TranslationBundle;
}

type FilterCategory = 'all' | 'added' | 'changed' | 'removed';

export const WhatsNewScreen: React.FC<WhatsNewScreenProps> = ({
  onNavigate,
  onCheckForUpdate,
  hasPwaUpdate,
  onApplyPwaUpdate,
  t,
}) => {
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const handleManualCheck = () => {
    setCheckingUpdate(true);
    setUpdateMessage(null);
    if (onCheckForUpdate) {
      onCheckForUpdate();
    }
    setTimeout(() => {
      setCheckingUpdate(false);
      if (hasPwaUpdate) {
        setUpdateMessage('New version available! Tap "Update Now" to refresh.');
      } else {
        setUpdateMessage(`You are running the latest version (${CURRENT_APP_VERSION}).`);
        setTimeout(() => setUpdateMessage(null), 4000);
      }
    }, 1200);
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#8B1CF5] via-[#A020F0] to-[#F02DAB] p-0.5 flex items-center justify-center text-white shadow-lg shadow-[#F02DAB]/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[var(--chikha-text-primary)] tracking-tight">
                What's New
              </h1>
              <p className="text-xs text-[var(--chikha-text-secondary)]">
                Changelog, features, improvements, and fixes per version.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualCheck}
              disabled={checkingUpdate}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] hover:border-[#F02DAB]/50 text-xs font-semibold text-[var(--chikha-text-secondary)] hover:text-white inline-flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#F02DAB] ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span>{checkingUpdate ? 'Checking...' : 'Check for Updates'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-xs font-semibold text-white shadow-md shadow-[#EC4899]/25 hover:opacity-95 active:scale-95 transition-all"
            >
              Open Studio
            </button>
          </div>
        </div>

        {/* Update Notification Banner */}
        {hasPwaUpdate && (
          <div className="rounded-2xl p-4 bg-gradient-to-r from-[#8B1CF5]/30 to-[#EC4899]/30 border-2 border-[#EC4899] shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EC4899] text-white flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">New Version Available!</h4>
                <p className="text-xs text-white/80">
                  A fresh update is ready. Tap Update to reload with new features.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onApplyPwaUpdate}
              className="px-4 py-2 rounded-xl bg-white text-[#9333EA] hover:bg-white/90 active:scale-95 font-bold text-xs shadow-lg transition-all self-start sm:self-auto"
            >
              Update Now
            </button>
          </div>
        )}

        {/* Manual check feedback toast */}
        {updateMessage && !hasPwaUpdate && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{updateMessage}</span>
          </div>
        )}

        {/* Hero Current Version Card */}
        <div className="rounded-2xl p-4 sm:p-6 bg-gradient-to-br from-[#160E26] via-[#120B20] to-[#1B0F2E] border border-[#F02DAB]/30 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 end-0 w-64 h-64 bg-gradient-to-bl from-[#F02DAB]/15 to-transparent rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-lg sm:text-xl font-mono font-bold text-white tracking-wider">
                  {CURRENT_APP_VERSION}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-sm">
                  Current Release
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[var(--chikha-text-muted)] font-mono">
                <Clock className="w-3.5 h-3.5 text-[#F02DAB]" />
                <span>December 2026</span>
              </div>
            </div>

            <h3 className="text-base sm:text-lg font-display font-semibold text-white">
              Universal BYOK Architecture & Progressive Web App
            </h3>

            <p className="text-xs sm:text-sm text-[var(--chikha-text-secondary)] leading-relaxed">
              CHIKHA AI STUDIO 2027 now gives you full sovereignty over your AI setup. Add and test
              your own keys for Google Gemini, OpenAI, Anthropic, or OpenRouter with device-only local
              storage, install the studio directly onto your home screen as a standalone PWA, and
              receive live network-first updates.
            </p>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="px-3 py-1.5 rounded-xl bg-[#231438] border border-[#F02DAB]/40 hover:border-[#F02DAB] text-xs font-semibold text-white transition-all"
              >
                Configure API Keys →
              </button>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] overflow-x-auto text-xs">
          {([
            ['all', 'All Changes'],
            ['added', 'Added Only'],
            ['changed', 'Changed Only'],
            ['removed', 'Removed Only'],
          ] as Array<[FilterCategory, string]>).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap ${
                filter === cat
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-sm'
                  : 'text-[var(--chikha-text-secondary)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Version Releases Timeline */}
        <div className="space-y-5">
          {CHANGELOG_DATA.map((release) => {
            const showAdded = filter === 'all' || filter === 'added';
            const showChanged = filter === 'all' || filter === 'changed';
            const showRemoved = filter === 'all' || filter === 'removed';

            const hasVisibleItems =
              (showAdded && release.added.length > 0) ||
              (showChanged && release.changed.length > 0) ||
              (showRemoved && release.removed.length > 0);

            if (!hasVisibleItems) return null;

            return (
              <div
                key={release.version}
                className="rounded-2xl p-4 sm:p-5 bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] space-y-4 shadow-sm"
              >
                {/* Version Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--chikha-border)]">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-mono font-bold text-[var(--chikha-text-primary)]">
                      {release.version}
                    </span>
                    <span className="text-xs font-medium text-[var(--chikha-text-secondary)]">
                      — {release.codename}
                    </span>
                    {release.isCurrent && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                        Installed
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--chikha-text-muted)] font-mono">
                    {release.date}
                  </div>
                </div>

                <p className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed">
                  {release.summary}
                </p>

                {/* Added Items */}
                {showAdded && release.added.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold uppercase tracking-wider">
                      <PlusCircle className="w-3 h-3" />
                      <span>Added ({release.added.length})</span>
                    </div>
                    <ul className="space-y-1.5 pl-1">
                      {release.added.map((item, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-[var(--chikha-text-primary)]"
                        >
                          <span className="text-emerald-400 font-bold shrink-0 mt-0.5">•</span>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Changed Items */}
                {showChanged && release.changed.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-400 text-[11px] font-bold uppercase tracking-wider">
                      <RotateCcw className="w-3 h-3" />
                      <span>Changed ({release.changed.length})</span>
                    </div>
                    <ul className="space-y-1.5 pl-1">
                      {release.changed.map((item, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-[var(--chikha-text-primary)]"
                        >
                          <span className="text-sky-400 font-bold shrink-0 mt-0.5">•</span>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Removed Items */}
                {showRemoved && release.removed.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[11px] font-bold uppercase tracking-wider">
                      <MinusCircle className="w-3 h-3" />
                      <span>Removed ({release.removed.length})</span>
                    </div>
                    <ul className="space-y-1.5 pl-1">
                      {release.removed.map((item, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-[var(--chikha-text-primary)]"
                        >
                          <span className="text-rose-400 font-bold shrink-0 mt-0.5">•</span>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
