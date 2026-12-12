import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  label = 'Download App',
}) => {
  const { canNativeInstall, isInstalled, isIosSafari, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';
  const inIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleClick = async () => {
    const outcome = await promptInstall();
    if (outcome === 'manual') {
      setGuideOpen(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadShortcut = () => {
    if (typeof window === 'undefined') return;
    const safeOrigin = window.location.origin;
    if (!/^https?:\/\/[a-zA-Z0-9.:-]+$/i.test(safeOrigin)) return;
    const target = `${safeOrigin}${window.location.pathname}${window.location.search}`;
    const escapedTarget = target.replace(/[&<>"']/g, (ch) =>
      ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
    );
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Angel 0ne Trading App</title>
<meta http-equiv="refresh" content="0;url=${escapedTarget}" />
</head>
<body style="font-family:sans-serif;padding:24px;">
<p>Opening Angel 0ne Trading Terminal...</p>
<p><a href="${escapedTarget}">Click here if not redirected</a></p>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Angel0ne-App.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 font-medium rounded-md border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-xs font-semibold'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        {label}
      </button>

      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Download & Install Angel 0ne App
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Install directly on Android, iPhone, or Windows/Mac as a standalone app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inIframe && !canNativeInstall && (
              <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-2">
                <p className="text-xs text-sky-900 dark:text-sky-100 font-medium">
                  Step 1: Open in a standalone browser tab to trigger direct App Install
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open App in New Tab to Install
                </a>
              </div>
            )}

            {isIosSafari ? (
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal pl-4">
                <li>
                  Tap the <Share className="inline w-3.5 h-3.5 mx-0.5" /> <strong>Share</strong> icon in Safari.
                </li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to install Angel 0ne on your iPhone or iPad.</li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal pl-4">
                <li>
                  <strong>Android Chrome:</strong> Tap the browser menu (<strong>⋮</strong>) at the top right and select{' '}
                  <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  <strong>Desktop Chrome / Edge:</strong> Click the <strong>Install Angel 0ne</strong> icon on the right side of the address bar.
                </li>
              </ol>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadShortcut}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Save App Shortcut (.html)
              </button>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Link Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
