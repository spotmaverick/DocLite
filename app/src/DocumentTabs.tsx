import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, FilePlus, FileText, FolderOpen, Plus, X } from 'lucide-react';
import { translate, type Language } from './i18n';

export interface DocTabMeta {
  id: string;
  fileName?: string;
  path?: string;
  dirty: boolean;
  untitled: boolean;
  untitledIndex: number;
}

export function DocumentTabs({
  tabs,
  activeId,
  onActivate,
  onClose,
  onNew,
  onOpen,
  onCloseActive,
  language = 'zh'
}: {
  tabs: DocTabMeta[];
  activeId: string;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
  onOpen: () => void;
  onCloseActive: () => void;
  language?: Language;
}) {
  const t = (zh: string, en?: string) => translate(language, zh, en);
  const titleFor = (tab: DocTabMeta) =>
    tab.fileName ||
    (tab.untitled
      ? `${t('未命名')}${tab.untitledIndex > 0 ? tab.untitledIndex : ''}.md`
      : `${t('示例')}.md`);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  useEffect(() => {
    const active = scrollRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeId}"]`);
    active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId, tabs.length]);

  return (
    <div className="doc-tabs" ref={rootRef} role="tablist" aria-label={t('打开的文档')}>
      <div
        className="doc-tabs-scroll"
        ref={scrollRef}
        onClick={() => setMenuOpen(false)}
        onWheel={(event) => {
          const node = scrollRef.current;
          if (!node || node.scrollWidth <= node.clientWidth) return;
          const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
          if (!delta) return;
          node.scrollLeft += delta;
        }}
      >
        {tabs.map((tab) => (
          <div
            key={tab.id}
            data-tab-id={tab.id}
            className={`doc-tab ${tab.id === activeId ? 'active' : ''} ${tab.dirty ? 'dirty' : ''}`}
            role="tab"
            aria-selected={tab.id === activeId}
            tabIndex={tab.id === activeId ? 0 : -1}
            title={tab.path || titleFor(tab)}
            onClick={() => {
              setMenuOpen(false);
              onActivate(tab.id);
            }}
            onAuxClick={(event) => {
              if (event.button === 1) {
                event.preventDefault();
                onClose(tab.id);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onActivate(tab.id);
              } else if (event.key === 'Delete') {
                event.preventDefault();
                onClose(tab.id);
              }
            }}
          >
            <FileText size={13} className="doc-tab-icon" aria-hidden="true" />
            <span className="doc-tab-title">{titleFor(tab)}</span>
            {tab.dirty ? <span className="doc-tab-dirty" aria-label={t('未保存')} /> : null}
            <button
              type="button"
              className="doc-tab-close"
              aria-label={`${t('关闭')} ${titleFor(tab)}`}
              title={t('关闭')}
              onClick={(event) => {
                event.stopPropagation();
                setMenuOpen(false);
                onClose(tab.id);
              }}
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
      <div className="doc-tab-actions">
        <button
          type="button"
          className="doc-tab-new"
          title={t('新建 Markdown 文件')}
          aria-label={t('新建文件')}
          onClick={() => {
            setMenuOpen(false);
            onNew();
          }}
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          className={`doc-tab-menu-toggle ${menuOpen ? 'active' : ''}`}
          title={t('更多新建选项')}
          aria-label={t('更多新建选项')}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          <ChevronDown size={13} />
        </button>
        {menuOpen ? (
          <div className="doc-tab-menu" role="menu" aria-label={t('文档操作')}>
            <button
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onNew();
              }}
            >
              <FilePlus size={14} /> {t('新建 Markdown')}
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpen();
              }}
            >
              <FolderOpen size={14} /> {t('打开文件')}…
            </button>
            <div className="doc-tab-menu-sep" />
            <button
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onCloseActive();
              }}
            >
              <X size={14} /> {t('关闭当前页签')}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
