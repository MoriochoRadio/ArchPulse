import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Search, Sparkles } from 'lucide-react';
import {
  CATEGORY_COLORS,
  CATEGORY_ORDER,
  NODE_CATALOG,
  type NodeCategory,
  type NodeKind,
} from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const NodePalette: React.FC = () => {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<NodeCategory, boolean>>({
    ingress: false,
    compute: false,
    data: false,
    ai: false,
    external: false,
  });

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const addNodeAtViewportCenter = useWorkspaceStore((s) => s.addNodeAtViewportCenter);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_ORDER.map((category) => {
      const items = NODE_CATALOG.filter((entry) => {
        if (entry.category !== category) return false;
        if (!q) return true;
        return (
          entry.defaultLabel.ko.toLowerCase().includes(q) ||
          entry.defaultLabel.en.toLowerCase().includes(q) ||
          entry.shortTag.toLowerCase().includes(q) ||
          entry.kind.toLowerCase().includes(q) ||
          entry.description[locale].toLowerCase().includes(q)
        );
      });
      return { category, items };
    }).filter((g) => g.items.length > 0);
  }, [query, locale]);

  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>, kind: NodeKind) => {
    e.dataTransfer.setData('application/x-archpulse-node', kind);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside
      className={`flex h-full w-64 shrink-0 flex-col border-r ${
        isDark
          ? 'border-slate-800/90 bg-[#0e1524] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Header + Search */}
      <div className={`border-b p-3 ${isDark ? 'border-slate-800/80' : 'border-slate-200'}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.palette.title}
          </h2>
          <span className="font-mono-num text-[10px] text-slate-500">17</span>
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.searchPlaceholder}
            className={`w-full rounded-lg border py-1.5 pl-8 pr-2.5 text-xs focus:outline-none transition-colors ${
              isDark
                ? 'border-slate-800 bg-slate-900/90 text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/60'
                : 'border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:border-cyan-500'
            }`}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">{t.palette.dragHint}</p>
      </div>

      {/* Category List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2">
        {grouped.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t.palette.noMatches}</p>
        ) : (
          grouped.map(({ category, items }) => {
            const isClosed = collapsed[category] && !query.trim();
            const accent = CATEGORY_COLORS[category];

            return (
              <div key={category}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [category]: !prev[category] }))
                  }
                  className={`flex w-full items-center justify-between rounded-md px-1.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                    isDark ? 'text-slate-400 hover:bg-slate-800/50' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {isClosed ? (
                      <ChevronRight className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <span>{t.palette.categories[category]}</span>
                    {category === 'ai' && (
                      <Sparkles className="h-3 w-3 text-violet-400" />
                    )}
                  </span>
                  <span className="font-mono-num text-[10px] opacity-70">{items.length}</span>
                </button>

                {!isClosed && (
                  <div className="mt-1 space-y-1">
                    {items.map((entry) => (
                      <button
                        key={entry.kind}
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStart(e, entry.kind)}
                        onClick={() => addNodeAtViewportCenter(entry.kind)}
                        title={entry.description[locale]}
                        className={`group flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-all ${
                          isDark
                            ? 'border-slate-800/70 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-800/80'
                            : 'border-slate-200/80 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          className="font-mono-num inline-flex h-6 min-w-[44px] items-center justify-center rounded-md px-1.5 text-[10px] font-semibold shrink-0"
                          style={{
                            backgroundColor: `${entry.accentColor}20`,
                            color: entry.accentColor,
                            border: `1px solid ${entry.accentColor}50`,
                          }}
                        >
                          {entry.shortTag}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium">
                            {entry.defaultLabel[locale]}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {entry.description[locale]}
                          </div>
                        </div>
                        <Plus className="h-3.5 w-3.5 shrink-0 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
