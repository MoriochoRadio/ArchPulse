import React, { useRef } from 'react';
import {
  Activity,
  Download,
  FilePlus2,
  Languages,
  Moon,
  Redo2,
  RotateCcw,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { triggerJsonDownload } from '../../store/persistence';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const StudioToolbar: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const document = useWorkspaceStore((s) => s.document);
  const canUndo = useWorkspaceStore((s) => s.history.past.length > 0);
  const canRedo = useWorkspaceStore((s) => s.history.future.length > 0);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);

  const undo = useWorkspaceStore((s) => s.undo);
  const redo = useWorkspaceStore((s) => s.redo);
  const updateDocumentMeta = useWorkspaceStore((s) => s.updateDocumentMeta);
  const importJsonString = useWorkspaceStore((s) => s.importJsonString);
  const resetToStarter = useWorkspaceStore((s) => s.resetToStarter);
  const newBlankCanvas = useWorkspaceStore((s) => s.newBlankCanvas);
  const toggleLocale = useWorkspaceStore((s) => s.toggleLocale);
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme);
  const showToast = useWorkspaceStore((s) => s.showToast);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const handleExport = () => {
    triggerJsonDownload(document);
    showToast('success', t.toasts.exported);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => importJsonString(raw));
    e.target.value = '';
  };

  const btnBase = isDark
    ? 'inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors'
    : 'inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors';

  const divider = `h-5 w-px ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`;

  return (
    <header
      className={`flex h-13 shrink-0 items-center justify-between border-b px-4 ${
        isDark
          ? 'border-slate-800/90 bg-[#0d1320] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Brand + Editable Document Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 shadow-md shadow-cyan-500/20">
            <Activity className="h-4.5 w-4.5 text-white" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d1320] bg-emerald-400" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight">ArchPulse</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold font-mono-num ${
                  isDark
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                }`}
              >
                {t.toolbar.phaseBadge}
              </span>
            </div>
          </div>
        </div>

        <div className={divider} />

        <input
          type="text"
          value={document.name}
          onChange={(e) => updateDocumentMeta({ name: e.target.value })}
          aria-label={t.inspector.docName}
          className={`w-44 lg:w-56 min-w-0 shrink truncate rounded-md border border-transparent px-2 py-1 text-xs font-medium focus:outline-none transition-colors ${
            isDark
              ? 'bg-transparent text-slate-200 hover:bg-slate-800/70 focus:border-cyan-500/60 focus:bg-slate-900'
              : 'bg-transparent text-slate-800 hover:bg-slate-100 focus:border-cyan-500 focus:bg-white'
          }`}
        />
      </div>

      {/* Center Edit & File Controls */}
      <div className="flex items-center gap-1">
        <button type="button" onClick={undo} disabled={!canUndo} title={t.toolbar.undo} className={btnBase}>
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} title={t.toolbar.redo} className={btnBase}>
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className={`mx-1.5 ${divider}`} />

        <button type="button" onClick={newBlankCanvas} className={btnBase}>
          <FilePlus2 className="h-3.5 w-3.5 text-slate-400" />
          <span>{t.toolbar.newCanvas}</span>
        </button>
        <button type="button" onClick={resetToStarter} className={btnBase}>
          <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
          <span>{t.toolbar.resetStarter}</span>
        </button>

        <div className={`mx-1.5 ${divider}`} />

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.archpulse.json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={btnBase}
        >
          <Upload className="h-3.5 w-3.5 text-cyan-400" />
          <span>{t.toolbar.importJson}</span>
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-sm hover:bg-cyan-400 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{t.toolbar.exportJson}</span>
        </button>
      </div>

      {/* Right Locale & Theme Toggles */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLocale}
          title={t.toolbar.toggleLocale}
          className={`${btnBase} font-mono-num`}
        >
          <Languages className="h-3.5 w-3.5 text-violet-400" />
          <span>{locale.toUpperCase()}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          title={t.toolbar.toggleTheme}
          className={btnBase}
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-600" />
          )}
        </button>
      </div>
    </header>
  );
};
