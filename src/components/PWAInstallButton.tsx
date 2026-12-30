import React, { useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../services/pwaService';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  // If already installed, hide the button
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    setInstalling(true);
    await install();
    setInstalling(false);
  };

  // Standard Chromium / Android / Desktop flow
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={installing}
        title="Install CHIKHA AI STUDIO as a progressive web app"
        className={`inline-flex items-center gap-1.5 rounded-xl border border-[#EC20A5]/50 bg-gradient-to-r from-[#8B1CF5]/30 to-[#EC20A5]/30 hover:from-[#8B1CF5]/50 hover:to-[#EC20A5]/50 text-white font-semibold shadow-sm shadow-[#EC20A5]/20 active:scale-95 transition-all text-xs ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#F02DAB] shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  // iOS Safari flow (beforeinstallprompt is not supported by WebKit)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install CHIKHA AI STUDIO on your iPhone or iPad"
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] hover:border-[#EC20A5]/50 text-[var(--chikha-text-secondary)] hover:text-white font-medium active:scale-95 transition-all text-xs ${
            compact ? 'px-2 py-1.5' : 'px-3 py-1.5'
          } ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#EC20A5] shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#130E20] border border-[#EC20A5]/40 p-5 shadow-2xl text-white space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B1CF5] to-[#EC20A5] p-1 flex items-center justify-center">
                    <Smartphone className="w-4 h-4 text-white" />
                  </div>
                  <h3 className="text-sm font-bold font-display">Install on iPhone / iPad</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-[#A9A0B8]">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#08060D] border border-[#1E152F]">
                  <Share2 className="w-4 h-4 text-[#F02DAB] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block mb-0.5">Step 1: Tap Share</strong>
                    Tap the <strong>Share</strong> icon in the Safari toolbar (at the bottom or top of screen).
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#08060D] border border-[#1E152F]">
                  <Download className="w-4 h-4 text-[#8B1CF5] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block mb-0.5">Step 2: Add to Home Screen</strong>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong> in the top-right corner.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8B1CF5] to-[#EC20A5] font-semibold text-xs text-white shadow-md transition-all active:scale-98"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
