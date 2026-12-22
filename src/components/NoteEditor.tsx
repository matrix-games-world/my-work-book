import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Copy,
  MoreVertical,
  Pin,
  Plus,
  Share2,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  FONT_MAP,
  FONT_SIZE_MAP,
  LIMITS,
  NOTE_COLOR_MAP,
  TEXT_ALIGN_CLASS,
  TEXT_COLOR_MAP,
} from '../constants/theme';
import type {
  ChecklistItem,
  FontFamilyId,
  FontSizeId,
  NoteColorId,
  PaperStyleId,
  NoteCoverStyleId,
  NoteItem,
  NoteTable,
  TextAlignId,
  TextColorId,
} from '../types/note';
import {
  computeRowSubtotal,
  computeTableGrandPrice,
  createDefaultTable,
  extractPlainText,
  formatNumber,
  generateSafeId,
  sanitizeNoteHtml,
} from '../utils/sanitize';
import { RichToolbar } from './RichToolbar';
import { SquareWorkTable } from './SquareWorkTable';

interface NoteEditorProps {
  note: NoteItem;
  saveStatus: 'saved' | 'saving' | 'local';
  onSave: (updated: NoteItem) => void;
  onTogglePin: (note: NoteItem) => void;
  onToggleArchive: (note: NoteItem) => void;
  onDuplicate: (note: NoteItem) => void;
  onDelete: (noteId: string) => void;
  onBack: (latestNote: NoteItem) => void;
  onShowSaveToast: () => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  saveStatus,
  onSave,
  onTogglePin,
  onToggleArchive,
  onDuplicate,
  onDelete,
  onBack,
  onShowSaveToast,
}) => {
  const [draft, setDraft] = useState<NoteItem>(note);
  const [showMenu, setShowMenu] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const caretHoldTimerRef = useRef<number | null>(null);
  const [caretMagnifier, setCaretMagnifier] = useState<{ x: number; y: number; before: string; after: string } | null>(null);
  const caretDraggingRef = useRef(false);
  const draftRef = useRef<NoteItem>(note);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Hydrate contentEditable HTML safely once per opened note ID
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeNoteHtml(note.contentHtml);
    }
    setDraft(note);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id]);

  // Keep pin/archive flags synced if toggled externally
  useEffect(() => {
    setDraft((prev) => ({
      ...prev,
      isPinned: note.isPinned,
      isArchived: note.isArchived,
    }));
  }, [note.isPinned, note.isArchived]);

  // Flush the latest draft when the editor closes or the app is backgrounded.
  useEffect(() => {
    const flushDraft = () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      onSave(draftRef.current);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDraft();
        onShowSaveToast();
      }
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [onSave]);

  const scheduleSave = (next: NoteItem) => {
    setDraft(next);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      onSave(next);
    }, 1100);
  };

  const handleBack = () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    onShowSaveToast();
    onBack(draftRef.current);
  };

  const handleBodyInput = () => {
    if (!editorRef.current) return;
    const rawHtml = editorRef.current.innerHTML;
    const safeHtml = sanitizeNoteHtml(rawHtml);
    const plain = extractPlainText(safeHtml);
    scheduleSave({
      ...draft,
      contentHtml: safeHtml,
      plainText: plain,
      updatedAtMs: Date.now(),
    });
  };

  const updateCaretMagnifier = (clientX: number, clientY: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    const doc = document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    };
    let range: Range | null = null;
    if (doc.caretRangeFromPoint) {
      range = doc.caretRangeFromPoint(clientX, clientY);
    } else if (doc.caretPositionFromPoint) {
      const position = doc.caretPositionFromPoint(clientX, clientY);
      if (position) {
        range = document.createRange();
        range.setStart(position.offsetNode, position.offset);
        range.collapse(true);
      }
    }
    if (!range || !editor.contains(range.startContainer)) return;
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const nodeText = range.startContainer.nodeType === Node.TEXT_NODE
      ? range.startContainer.textContent ?? ''
      : range.startContainer.textContent ?? '';
    const offset = Math.min(range.startOffset, nodeText.length);
    setCaretMagnifier({
      x: Math.max(76, Math.min(window.innerWidth - 76, clientX)),
      y: Math.max(120, clientY - 18),
      before: nodeText.slice(Math.max(0, offset - 9), offset),
      after: nodeText.slice(offset, Math.min(nodeText.length, offset + 9)),
    });
  };

  const handleEditorPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    caretDraggingRef.current = true;
    if (caretHoldTimerRef.current) window.clearTimeout(caretHoldTimerRef.current);
    const x = event.clientX;
    const y = event.clientY;
    caretHoldTimerRef.current = window.setTimeout(() => {
      updateCaretMagnifier(x, y);
    }, 280);
  };

  const handleEditorPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!caretDraggingRef.current) return;
    if (caretHoldTimerRef.current) {
      window.clearTimeout(caretHoldTimerRef.current);
      caretHoldTimerRef.current = null;
    }
    updateCaretMagnifier(event.clientX, event.clientY);
  };

  const handleEditorPointerUp = () => {
    caretDraggingRef.current = false;
    if (caretHoldTimerRef.current) {
      window.clearTimeout(caretHoldTimerRef.current);
      caretHoldTimerRef.current = null;
    }
    setCaretMagnifier(null);
  };

  const handleApplyFontSize = (size: FontSizeId) => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;

    const span = document.createElement('span');
    span.style.fontSize = FONT_SIZE_MAP[size].px;
    try {
      const fragment = range.extractContents();
      span.appendChild(fragment);
      range.insertNode(span);
      selection.removeAllRanges();
      const nextRange = document.createRange();
      nextRange.selectNodeContents(span);
      selection.addRange(nextRange);
      handleBodyInput();
    } catch {
      // Keep the note unchanged if the browser cannot safely format this selection.
    }
  };

  const handleExecCommand = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch {
      // gracefully ignore unsupported browser command
    }
    handleBodyInput();
  };

  const handleAddTable = () => {
    if (draft.tables.length >= LIMITS.TABLES_MAX) return;
    const nextTables = [...draft.tables, createDefaultTable('teal')];
    scheduleSave({
      ...draft,
      tables: nextTables,
      hasTable: true,
      updatedAtMs: Date.now(),
    });
  };

  const handleUpdateTable = (updatedTable: NoteTable) => {
    const nextTables = draft.tables.map((t) =>
      t.id === updatedTable.id ? updatedTable : t
    );
    scheduleSave({
      ...draft,
      tables: nextTables,
      hasTable: nextTables.length > 0,
      updatedAtMs: Date.now(),
    });
  };

  const handleDeleteTable = (tableId: string) => {
    const nextTables = draft.tables.filter((t) => t.id !== tableId);
    scheduleSave({
      ...draft,
      tables: nextTables,
      hasTable: nextTables.length > 0,
      updatedAtMs: Date.now(),
    });
  };

  const handleAddChecklistItem = () => {
    if (draft.checklists.length >= LIMITS.CHECKLISTS_MAX) return;
    const item: ChecklistItem = {
      id: generateSafeId('chk'),
      text: '',
      checked: false,
    };
    scheduleSave({
      ...draft,
      checklists: [...draft.checklists, item],
      updatedAtMs: Date.now(),
    });
  };

  const handleUpdateChecklistItem = (
    id: string,
    patch: Partial<ChecklistItem>
  ) => {
    const next = draft.checklists.map((c) =>
      c.id === id
        ? {
            ...c,
            ...patch,
            text:
              patch.text !== undefined
                ? patch.text.slice(0, LIMITS.CHECKLIST_TEXT_MAX)
                : c.text,
          }
        : c
    );
    scheduleSave({
      ...draft,
      checklists: next,
      updatedAtMs: Date.now(),
    });
  };

  const handleRemoveChecklistItem = (id: string) => {
    scheduleSave({
      ...draft,
      checklists: draft.checklists.filter((c) => c.id !== id),
      updatedAtMs: Date.now(),
    });
  };

  const handleCopyShareText = async () => {
    const lines: string[] = [];
    if (draft.title.trim()) lines.push(draft.title.trim());
    if (draft.plainText.trim()) lines.push(draft.plainText.trim());
    draft.checklists.forEach((c) => {
      if (c.text.trim()) lines.push(`${c.checked ? '☑' : '☐'} ${c.text.trim()}`);
    });
    draft.tables.forEach((t) => {
      lines.push(`\n${t.title || 'جدول الشغل'} (${t.col1Label} | ${t.col2Label} | ${t.col3Label || 'السعر'})`);
      t.rows.forEach((r) => {
        if (r.job.trim() || r.count.trim() || r.price.trim()) {
          const sub = computeRowSubtotal(r, t.priceUnit ?? 'piastre');
          lines.push(`• ${r.job || '—'} : عدد ${r.count || '0'} × سعر ${r.price || '0'} ${(t.priceUnit ?? 'piastre') === 'pound' ? 'جنيه' : 'قرش'} = ${formatNumber(sub)} جنيه`);
        }
      });
      lines.push(`إجمالي الشغل: ${formatNumber(computeTableGrandPrice(t))} جنيه`);
    });
    const fullText = lines.join('\n').trim();
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
    } catch {
      // clipboard blocked
    }
    setShowMenu(false);
  };

  const colorOpt = NOTE_COLOR_MAP[draft.color] ?? NOTE_COLOR_MAP.paper;
  const fontOpt = FONT_MAP[draft.fontFamily] ?? FONT_MAP.cairo;
  const sizeOpt = FONT_SIZE_MAP[draft.fontSize] ?? FONT_SIZE_MAP.base;
  const textColorOpt = TEXT_COLOR_MAP[draft.textColor] ?? TEXT_COLOR_MAP.ink;

  const statusText =
    saveStatus === 'saving'
      ? 'جاري الحفظ...'
      : saveStatus === 'local'
      ? 'محفوظ على الجهاز'
      : 'تم الحفظ';

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${colorOpt.editorBgClass}`}
    >
      {/* Compact Sticky Editor Top Bar (56px) */}
      <header className="sticky top-0 z-30 h-14 px-2 sm:px-4 flex items-center justify-between gap-2 border-b border-black/5 dark:border-white/5 bg-inherit/95 backdrop-blur-md pt-safe">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="العودة للملاحظات"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400 truncate">
            {copiedNotice ? 'تم نسخ النوتة' : statusText}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">

          <button
            type="button"
            onClick={() => {
              if (saveTimerRef.current) {
                window.clearTimeout(saveTimerRef.current);
                saveTimerRef.current = null;
              }
              onSave({ ...draftRef.current, updatedAtMs: Date.now() });
              onShowSaveToast();
            }}
            className="min-h-[38px] px-3 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            aria-label="Save"
          >
            <Check className="w-4 h-4" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => onTogglePin(draft)}
            aria-label={draft.isPinned ? 'إلغاء التثبيت' : 'تثبيت النوتة'}
            className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl transition-colors ${
              draft.isPinned
                ? 'text-teal-700 dark:text-teal-400 bg-teal-700/10 dark:bg-teal-400/15'
                : 'text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className={`w-5 h-5 ${draft.isPinned ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-label="خيارات النوتة"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowMenu(false)}
              />
              <div className="absolute left-0 top-12 z-50 w-48 rounded-2xl bg-white dark:bg-[#1E1E1A] border border-stone-200 dark:border-stone-700 shadow-lg py-1.5 overflow-hidden">
                <button
                  type="button"
                  onClick={() => void handleCopyShareText()}
                  className="w-full min-h-[42px] px-4 flex items-center gap-2.5 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <Share2 className="w-4 h-4" />
                  <span>نسخ النص والجدول</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDuplicate(draft);
                    setShowMenu(false);
                  }}
                  className="w-full min-h-[42px] px-4 flex items-center gap-2.5 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <Copy className="w-4 h-4" />
                  <span>إنشاء نسخة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleArchive(draft);
                    setShowMenu(false);
                  }}
                  className="w-full min-h-[42px] px-4 flex items-center gap-2.5 text-sm text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  {draft.isArchived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4" />
                      <span>استعادة من الأرشيف</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>أرشفة</span>
                    </>
                  )}
                </button>
                <div className="my-1 border-t border-stone-200 dark:border-stone-800" />
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onDelete(draft.id);
                  }}
                  className="w-full min-h-[42px] px-4 flex items-center gap-2.5 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف النوتة</span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Main Writing Canvas */}
      <main className={`flex-1 w-full max-w-3xl mx-auto px-3 sm:px-6 pt-3 pb-36 space-y-4`}>
        <div className={`note-cover cover-${draft.coverStyle ?? 'sea'} rounded-2xl px-3 py-4 space-y-2`}>
          <input
            type="text"
            value={draft.title}
            onChange={(e) =>
              scheduleSave({
                ...draft,
                title: e.target.value.slice(0, LIMITS.TITLE_MAX),
                updatedAtMs: Date.now(),
              })
            }
            placeholder="العنوان..."
            className={`w-full bg-transparent text-2xl sm:text-3xl font-bold placeholder:opacity-35 focus:outline-none ${textColorOpt.className} ${TEXT_ALIGN_CLASS[draft.textAlign]}`}
            style={{ fontFamily: fontOpt.cssFamily }}
          />
          <input
            type="text"
            value={draft.category}
            onChange={(e) =>
              scheduleSave({
                ...draft,
                category: e.target.value.slice(0, LIMITS.CATEGORY_MAX),
                updatedAtMs: Date.now(),
              })
            }
            placeholder="تصنيف اختياري (مثلاً: شغل، يوميات، طلبات)"
            className="w-full bg-transparent text-xs font-medium text-stone-500 dark:text-stone-400 placeholder:text-stone-400/80 focus:outline-none"
          />
        </div>

        {/* Square Two-Column Work Tables */}
        {draft.tables.length > 0 && (
          <section aria-label="جداول الشغل والعدد" className="space-y-4">
            {draft.tables.map((table) => (
              <SquareWorkTable
                key={table.id}
                table={table}
                onChange={handleUpdateTable}
                onDelete={() => handleDeleteTable(table.id)}
              />
            ))}
          </section>
        )}

        {/* Interactive Checklists */}
        {draft.checklists.length > 0 && (
          <section aria-label="قائمة المهام" className="space-y-1.5 pt-1">
            {draft.checklists.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateChecklistItem(item.id, { checked: !item.checked })
                  }
                  aria-label={item.checked ? 'إلغاء تحديد المهمة' : 'تحديد المهمة كمكتملة'}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  {item.checked ? (
                    <Check className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  ) : (
                    <Square className="w-4 h-4 text-stone-400" />
                  )}
                </button>
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) =>
                    handleUpdateChecklistItem(item.id, { text: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChecklistItem();
                    }
                  }}
                  placeholder="اكتب مهمة..."
                  className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none py-1.5 ${
                    item.checked
                      ? 'line-through opacity-55 text-stone-500'
                      : textColorOpt.className
                  }`}
                  style={{ fontFamily: fontOpt.cssFamily }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveChecklistItem(item.id)}
                  aria-label="حذف المهمة"
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-500 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={handleAddChecklistItem}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-700/10 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة عنصر</span>
            </button>
          </section>
        )}

        {/* Rich Text Writing Area */}
        <div className={`paper-sheet paper-${draft.paperStyle ?? 'ruled'} min-h-[58vh] rounded-xl px-3 py-3`}>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir={draft.textAlign === 'left' ? 'ltr' : 'rtl'}
          data-placeholder="اكتب ملاحظتك هنا... أو اضغط زر «جدول» بالأسفل لإدراج جدول مربع للشغل والعدد."
          onInput={handleBodyInput}
          onPointerDown={handleEditorPointerDown}
          onPointerMove={handleEditorPointerMove}
          onPointerUp={handleEditorPointerUp}
          onPointerCancel={handleEditorPointerUp}
          onPointerLeave={handleEditorPointerUp}
          className={`note-editor-body ${sizeOpt.className} ${textColorOpt.className} ${TEXT_ALIGN_CLASS[draft.textAlign]}`}
          style={{ fontFamily: fontOpt.cssFamily }}
        />
        {caretMagnifier && (
          <div
            aria-hidden="true"
            className="note-caret-magnifier"
            style={{ left: caretMagnifier.x, top: caretMagnifier.y, transform: 'translate(-50%, -100%)' }}
          >
            <div className="note-caret-magnifier-text" dir={draft.textAlign === 'left' ? 'ltr' : 'rtl'}>
              <span>{caretMagnifier.before}</span><i /><span>{caretMagnifier.after}</span>
            </div>
            <span className="note-caret-magnifier-tip" />
          </div>
        )}
        </div>
      </main>

      {/* Docked Thumb-Zone Rich Formatting Toolbar */}
      <RichToolbar
        noteColor={draft.color}
        coverStyle={draft.coverStyle ?? 'sea'}
        onChangeCoverStyle={(coverStyle: NoteCoverStyleId) => scheduleSave({ ...draft, coverStyle, updatedAtMs: Date.now() })}
        paperStyle={draft.paperStyle ?? 'plain'}
        onChangePaperStyle={(paperStyle: PaperStyleId) =>
          scheduleSave({ ...draft, paperStyle, updatedAtMs: Date.now() })
        }
        textColor={draft.textColor}
        fontFamily={draft.fontFamily}
        fontSize={draft.fontSize}
        textAlign={draft.textAlign}
        canAddTable={draft.tables.length < LIMITS.TABLES_MAX}
        onExecCommand={handleExecCommand}
        onChangeNoteColor={(color: NoteColorId) =>
          scheduleSave({ ...draft, color, updatedAtMs: Date.now() })
        }
        onChangeTextColor={(textColor: TextColorId) =>
          scheduleSave({ ...draft, textColor, updatedAtMs: Date.now() })
        }
        onChangeFontFamily={(fontFamily: FontFamilyId) =>
          scheduleSave({ ...draft, fontFamily, updatedAtMs: Date.now() })
        }
        onChangeFontSize={(fontSize: FontSizeId) =>
          scheduleSave({ ...draft, fontSize, updatedAtMs: Date.now() })
        }
        onApplyFontSize={handleApplyFontSize}
        onChangeTextAlign={(textAlign: TextAlignId) =>
          scheduleSave({ ...draft, textAlign, updatedAtMs: Date.now() })
        }
        onAddChecklistItem={handleAddChecklistItem}
        onAddTable={handleAddTable}
      />
    </div>
  );
};
