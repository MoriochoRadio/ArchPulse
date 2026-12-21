import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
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
  const leftPanelOpen = useWorkspaceStore((s) => s.leftPanelOpen);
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

  if (!leftPanelOpen) return null;

  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>, kind: NodeKind) => {
    e.dataTransfer.setData('application/x-archpulse-node', kind);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside
      data-tour="node-palette"
      className={`flex h-full w-56 shrink-0 flex-col border-r ${
        isDark
          ? 'border-white/[0.08] bg-[#131418] text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-900'
      }`}
    >
      {/* Search Bar */}
      <div className={`border-b p-2.5 ${isDark ? 'border-white/[0.07]' : 'border-neutral-200'}`}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.searchPlaceholder}
            className={`w-full rounded-md border py-1.5 pl-8 pr-2 text-xs focus:outline-none transition-colors ${
              isDark
                ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-200 placeholder:text-neutral-500 focus:border-white/20'
                : 'border-neutral-200 bg-neutral-50 text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400'
            }`}
          />
        </div>
      </div>

      {/* Slim Single-Line Categorized Catalog */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2.5">
        {grouped.length === 0 ? (
          <p className="py-8 text-center text-xs text-neutral-500">{t.palette.noMatches}</p>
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
                  className={`flex w-full items-center justify-between rounded px-1.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider transition-colors ${
                    isDark
                      ? 'text-neutral-500 hover:text-neutral-300'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {isClosed ? (
                      <ChevronRight className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                    <span>{t.palette.categories[category]}</span>
                  </span>
                  <span className={`font-mono-num text-[10px] ${isDark ? 'opacity-60' : 'opacity-85'}`}>
                    {items.length}
                  </span>
                </button>

                {!isClosed && (
                  <div className="mt-0.5 space-y-0.5">
                    {items.map((entry) => (
                      <button
                        key={entry.kind}
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStart(e, entry.kind)}
                        onClick={() => addNodeAtViewportCenter(entry.kind)}
                        title={entry.description[locale]}
                        className={`group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                          isDark
                            ? 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                            : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: accent }}
                        />
                        <span className="truncate flex-1 text-xs font-medium">
                          {entry.defaultLabel[locale]}
                        </span>
                        <span
                          className={`font-mono-num text-[9.5px] shrink-0 transition-opacity group-hover:hidden ${
                            isDark ? 'text-neutral-500' : 'text-neutral-600'
                          }`}
                        >
                          {entry.shortTag}
                        </span>
                        <Plus className="hidden h-3.5 w-3.5 shrink-0 text-neutral-400 group-hover:block" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Subtle footer tip */}
      <div
        className={`border-t px-3 py-2 text-[10.5px] ${
          isDark
            ? 'border-white/[0.07] text-neutral-500'
            : 'border-neutral-200 text-neutral-600'
        }`}
      >
        {t.palette.dragHint}
      </div>
    </aside>
  );
};
