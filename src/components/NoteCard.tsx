import React from 'react';
import { Check, Pin, Square } from 'lucide-react';
import {
  FONT_MAP,
  NOTE_COLOR_MAP,
  TEXT_COLOR_MAP,
} from '../constants/theme';
import type { NoteItem } from '../types/note';
import { formatRelativeArabicDate } from '../utils/sanitize';
import { SquareWorkTable } from './SquareWorkTable';

interface NoteCardProps {
  note: NoteItem;
  onOpen: (note: NoteItem) => void;
  onTogglePin: (note: NoteItem) => void;
  compact?: boolean;
}

export const NoteCard: React.FC<NoteCardProps> = ({ note, onOpen, onTogglePin, compact = false }) => {
  const colorOpt = NOTE_COLOR_MAP[note.color] ?? NOTE_COLOR_MAP.paper;
  const fontOpt = FONT_MAP[note.fontFamily] ?? FONT_MAP.cairo;
  const textColorOpt = TEXT_COLOR_MAP[note.textColor] ?? TEXT_COLOR_MAP.ink;

  const doneCount = note.checklists.filter((c) => c.checked).length;
  const previewChecks = note.checklists.slice(0, compact ? 2 : 3);
  const firstTable = note.tables[0];

  return (
    <article
      onClick={() => onOpen(note)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(note);
        }
      }}
      className={`group relative rounded-2xl border ${colorOpt.cardClass} ${colorOpt.borderClass} ${compact ? 'aspect-square overflow-hidden p-3 gap-2' : 'p-4 gap-3'} cursor-pointer transition-transform duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 flex flex-col`}
    >
      {/* Scenic title strip */}
      <div className={`note-card-cover cover-${note.coverStyle ?? 'sea'} -mx-2 -mt-2 ${compact ? 'min-h-[58px] px-2 py-2' : 'px-3 py-2.5'} rounded-xl flex items-center justify-between gap-2`}>
        <h3
          className={`${compact ? 'text-[13px]' : 'text-base'} font-bold leading-snug line-clamp-2 min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-white drop-shadow`}
          style={{ fontFamily: fontOpt.cssFamily }}
        >
          {note.title.trim() || (firstTable ? firstTable.title || 'جدول جديد' : 'نوتة بدون عنوان')}
        </h3>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(note);
          }}
          aria-label={note.isPinned ? 'إلغاء تثبيت النوتة' : 'تثبيت النوتة'}
          className={`min-h-[34px] min-w-[34px] -m-1 inline-flex items-center justify-center rounded-xl transition-colors shrink-0 ${
            note.isPinned
              ? 'text-teal-700 dark:text-teal-400 bg-teal-700/10 dark:bg-teal-400/15'
              : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <Pin className={`w-4 h-4 ${note.isPinned ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Plain Text Preview */}
      {note.plainText.trim() && (
        <p
          className={`${compact ? 'text-xs line-clamp-3' : 'text-sm line-clamp-4'} leading-relaxed opacity-85 break-words ${textColorOpt.className}`}
          style={{ fontFamily: fontOpt.cssFamily }}
        >
          {note.plainText}
        </p>
      )}

      {/* Checklist Preview */}
      {previewChecks.length > 0 && (
        <div className="space-y-1.5">
          {previewChecks.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300"
            >
              {item.checked ? (
                <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              ) : (
                <Square className="w-3.5 h-3.5 text-stone-400 shrink-0" />
              )}
              <span className={`truncate ${item.checked ? 'line-through opacity-60' : ''}`}>
                {item.text || 'مهمة'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Square Two-Column Table Mini Preview */}
      {firstTable && (
        <div className="pt-0.5">
          <SquareWorkTable table={firstTable} compact />
        </div>
      )}

      {/* Clean Unboxed Metadata Footer (Zero Pills) */}
      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 ${compact ? 'text-[9px]' : 'text-[11px]'} text-stone-500 dark:text-stone-400 pt-1 border-t border-black/5 dark:border-white/5 mt-auto">
        <span className="tabular-nums">{formatRelativeArabicDate(note.updatedAtMs)}</span>
        {note.tables.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {note.tables.length === 1 ? 'جدول' : `${note.tables.length} جداول`}
            </span>
          </>
        )}
        {note.checklists.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {doneCount}/{note.checklists.length} مهام
            </span>
          </>
        )}
        {note.category.trim() && (
          <>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[90px]">{note.category}</span>
          </>
        )}
      </div>
    </article>
  );
};
