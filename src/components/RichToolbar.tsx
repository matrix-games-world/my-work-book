import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Highlighter,
  Image,
  Italic,
  List,
  ListOrdered,
  Palette,
  BookOpen,
  Redo2,
  Strikethrough,
  Table2,
  Type,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import {
  ARABIC_FONTS,
  FONT_SIZES,
  HIGHLIGHT_COLORS,
  NOTE_COLORS,
  TEXT_COLORS,
} from '../constants/theme';
import type {
  FontFamilyId,
  FontSizeId,
  NoteColorId,
  PaperStyleId,
  TextAlignId,
  TextColorId,
} from '../types/note';

type DrawerTab = null | 'font' | 'color' | 'textColor' | 'size' | 'paper' | 'cover';

interface RichToolbarProps {
  noteColor: NoteColorId;
  coverStyle: import('../types/note').NoteCoverStyleId;
  onChangeCoverStyle: (style: import('../types/note').NoteCoverStyleId) => void;
  paperStyle: PaperStyleId;
  onChangePaperStyle: (style: PaperStyleId) => void;
  textColor: TextColorId;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  textAlign: TextAlignId;
  canAddTable: boolean;
  onExecCommand: (cmd: string, value?: string) => void;
  onChangeNoteColor: (color: NoteColorId) => void;
  onChangeTextColor: (color: TextColorId) => void;
  onChangeFontFamily: (font: FontFamilyId) => void;
  onChangeFontSize: (size: FontSizeId) => void;
  onApplyFontSize: (size: FontSizeId) => void;
  onChangeTextAlign: (align: TextAlignId) => void;
  onAddChecklistItem: () => void;
  onAddTable: () => void;
}

export const RichToolbar: React.FC<RichToolbarProps> = ({
  noteColor,
  coverStyle,
  onChangeCoverStyle,
  paperStyle,
  onChangePaperStyle,
  textColor,
  fontFamily,
  fontSize,
  textAlign,
  canAddTable,
  onExecCommand,
  onChangeNoteColor,
  onChangeTextColor,
  onChangeFontFamily,
  onChangeFontSize,
  onApplyFontSize,
  onChangeTextAlign,
  onAddChecklistItem,
  onAddTable,
}) => {
  const [openDrawer, setOpenDrawer] = useState<DrawerTab>(null);

  const toggleDrawer = (tab: DrawerTab) => {
    setOpenDrawer((prev) => (prev === tab ? null : tab));
  };

  const preventFocusLoss = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const btnBase =
    'min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 active:scale-95 transition-all shrink-0';

  const activeBtn =
    'bg-teal-700/12 dark:bg-teal-400/15 text-teal-800 dark:text-teal-300';

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-[#191916]/95 backdrop-blur-md pb-safe">
      {/* Contextual Expandable Sheet Drawer */}
      {openDrawer && (
        <div className="max-w-3xl mx-auto px-4 pt-3 pb-2 border-b border-stone-200/70 dark:border-stone-800">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
              {openDrawer === 'font' && 'اختر نوع الخط'}
              {openDrawer === 'color' && 'لون خلفية النوتة'}
              {openDrawer === 'paper' && 'اختر شكل الورقة'}
              {openDrawer === 'cover' && 'اختر صورة غلاف العنوان'}
              {openDrawer === 'textColor' && 'لون النص والتمييز'}
              {openDrawer === 'size' && 'حجم الخط والمحاذاة'}
            </span>
            <button
              type="button"
              onClick={() => setOpenDrawer(null)}
              aria-label="إغلاق اللوحة"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {openDrawer === 'font' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[210px] overflow-y-auto pb-1">
              {ARABIC_FONTS.map((f) => {
                const selected = f.id === fontFamily;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onMouseDown={preventFocusLoss}
                    onClick={() => {
                      onChangeFontFamily(f.id);
                      setOpenDrawer(null);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-right transition-colors ${
                      selected
                        ? 'border-teal-700 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/50 text-teal-900 dark:text-teal-100'
                        : 'border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-[#22221E] text-stone-800 dark:text-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="text-xs font-bold mb-0.5">{f.label}</div>
                    <div
                      className="text-sm truncate opacity-85"
                      style={{ fontFamily: f.cssFamily }}
                    >
                      {f.sample}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {openDrawer === 'color' && (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 pb-1">
              {NOTE_COLORS.map((c) => {
                const selected = c.id === noteColor;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeNoteColor(c.id)}
                    aria-label={c.label}
                    title={c.label}
                    className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-transform active:scale-95 ${
                      selected ? 'ring-2 ring-teal-700 dark:ring-teal-400' : ''
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full border border-stone-300 dark:border-stone-600 shadow-inner"
                      style={{ backgroundColor: c.swatchHex }}
                    />
                    <span className="text-[10px] text-stone-600 dark:text-stone-300 truncate max-w-[54px]">
                      {c.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {openDrawer === 'paper' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pb-1">
              {([
                { id: 'ruled', label: 'دفتر عادي' },
                { id: 'classic', label: 'ورق كلاسيكي' },
                { id: 'wide', label: 'سطر واسع' },
                { id: 'soft', label: 'خطوط هادئة' },
                { id: 'double', label: 'خط مزدوج' },
                { id: 'margin', label: 'هامش جانبي' },
                { id: 'ledger', label: 'دفتر حسابات' },
                { id: 'journal', label: 'يوميات كلاسيك' },
                { id: 'linen', label: 'ورق كتان' },
                { id: 'minimal', label: 'مودرن ناعم' },
                { id: 'editorial', label: 'تحريري أنيق' },
                { id: 'plain', label: 'سادة' },
              ] as { id: PaperStyleId; label: string }[]).map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    onChangePaperStyle(style.id);
                    setOpenDrawer(null);
                  }}
                  className={`rounded-xl border p-1.5 text-center transition-colors ${
                    paperStyle === style.id
                      ? 'border-teal-700 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/40'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                  aria-pressed={paperStyle === style.id}
                >
                  <div className={`paper-sheet paper-${style.id} h-14 rounded-lg border border-stone-200/70 dark:border-stone-700/70`} />
                  <span className="mt-1 block text-[11px] font-semibold text-stone-700 dark:text-stone-200">{style.label}</span>
                </button>
              ))}
            </div>
          )}

          {openDrawer === 'cover' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pb-1">
              {([
                { id: 'sea', label: 'البحر' },
                { id: 'forest', label: 'الغابة' },
                { id: 'space', label: 'الفضاء' },
                { id: 'sunrise', label: 'الشروق' },
                { id: 'mist', label: 'الضباب' },
                { id: 'none', label: 'بدون غلاف' },
              ] as { id: import('../types/note').NoteCoverStyleId; label: string }[]).map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    onChangeCoverStyle(style.id);
                    setOpenDrawer(null);
                  }}
                  aria-pressed={coverStyle === style.id}
                  className={`rounded-xl border p-1.5 text-center transition-colors ${coverStyle === style.id ? 'border-teal-700 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/40' : 'border-stone-200 dark:border-stone-700'}`}
                >
                  <div className={`note-card-cover cover-${style.id} h-14 rounded-lg border border-stone-200/70 dark:border-stone-700/70`} />
                  <span className="mt-1 block text-[11px] font-semibold text-stone-700 dark:text-stone-200">{style.label}</span>
                </button>
              ))}
            </div>
          )}

          {openDrawer === 'textColor' && (
            <div className="space-y-3 pb-1">
              <div>
                <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                  لون الكتابة
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  {TEXT_COLORS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      onMouseDown={preventFocusLoss}
                      onClick={() => {
                        onChangeTextColor(tc.id);
                        onExecCommand('foreColor', tc.hex);
                      }}
                      title={tc.label}
                      aria-label={`لون الخط ${tc.label}`}
                      className={`min-h-[38px] min-w-[38px] rounded-full border-2 flex items-center justify-center transition-transform active:scale-90 shrink-0 ${
                        textColor === tc.id
                          ? 'border-teal-700 dark:border-teal-400 scale-105'
                          : 'border-stone-200 dark:border-stone-700'
                      }`}
                      style={{ backgroundColor: tc.hex }}
                    >
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                  تظليل النص المحدد
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  {HIGHLIGHT_COLORS.map((hc) => (
                    <button
                      key={hc.id}
                      type="button"
                      onMouseDown={preventFocusLoss}
                      onClick={() => onExecCommand('hiliteColor', hc.hex)}
                      className="min-h-[36px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      style={{
                        backgroundColor: hc.id === 'none' ? undefined : hc.hex,
                      }}
                    >
                      {hc.id === 'none' ? (
                        <span className="text-stone-600 dark:text-stone-300">إزالة التظليل</span>
                      ) : (
                        <span>{hc.label}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {openDrawer === 'size' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80">
                {FONT_SIZES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onMouseDown={preventFocusLoss}
                    onClick={() => onApplyFontSize(s.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      fontSize === s.id
                        ? 'bg-white dark:bg-[#191916] text-teal-800 dark:text-teal-300 shadow-xs'
                        : 'text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80">
                <button
                  type="button"
                  onClick={() => onChangeTextAlign('right')}
                  aria-label="محاذاة لليمين"
                  className={`min-h-[36px] min-w-[40px] inline-flex items-center justify-center rounded-lg ${
                    textAlign === 'right'
                      ? 'bg-white dark:bg-[#191916] text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <AlignRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTextAlign('center')}
                  aria-label="توسيط"
                  className={`min-h-[36px] min-w-[40px] inline-flex items-center justify-center rounded-lg ${
                    textAlign === 'center'
                      ? 'bg-white dark:bg-[#191916] text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <AlignCenter className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTextAlign('left')}
                  aria-label="محاذاة لليسار"
                  className={`min-h-[36px] min-w-[40px] inline-flex items-center justify-center rounded-lg ${
                    textAlign === 'left'
                      ? 'bg-white dark:bg-[#191916] text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <AlignLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Primary Thumb-Zone Formatting Strip */}
      <div className="max-w-3xl mx-auto flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar">
        {/* Highlighted Quick Action: Insert Square Work Table */}
        <button
          type="button"
          onClick={onAddTable}
          disabled={!canAddTable}
          aria-label="إضافة جدول شغل وعدد"
          className="min-h-[42px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        >
          <Table2 className="w-4 h-4" />
          <span>جدول</span>
        </button>

        <div className="w-px h-6 bg-stone-200 dark:bg-stone-800 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => toggleDrawer('font')}
          aria-label="نوع الخط"
          className={`${btnBase} px-2.5 w-auto gap-1 ${openDrawer === 'font' ? activeBtn : ''}`}
        >
          <Type className="w-4 h-4" />
          <span className="text-xs font-semibold whitespace-nowrap">خط</span>
        </button>

        <button
          type="button"
          onClick={() => toggleDrawer('size')}
          aria-label="حجم الخط والمحاذاة"
          className={`${btnBase} px-2.5 w-auto text-xs font-bold whitespace-nowrap ${
            openDrawer === 'size' ? activeBtn : ''
          }`}
        >
          أأ
        </button>

        <button
          type="button"
          onClick={() => toggleDrawer('textColor')}
          aria-label="لون النص والتظليل"
          className={`${btnBase} ${openDrawer === 'textColor' ? activeBtn : ''}`}
        >
          <Highlighter className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => toggleDrawer('color')}
          aria-label="لون النوتة"
          className={`${btnBase} ${openDrawer === 'color' ? activeBtn : ''}`}
        >
          <Palette className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => toggleDrawer('cover')}
          aria-label="صورة غلاف العنوان"
          className={`${btnBase} ${openDrawer === 'cover' ? activeBtn : ''}`}
        >
          <Image className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => toggleDrawer('paper')}
          aria-label="شكل الورقة والخطوط"
          className={`${btnBase} px-2.5 w-auto gap-1 ${openDrawer === 'paper' ? activeBtn : ''}`}
        >
          <BookOpen className="w-4 h-4" />
          <span className="text-xs font-semibold whitespace-nowrap">ورق</span>
        </button>

        <div className="w-px h-6 bg-stone-200 dark:bg-stone-800 mx-0.5 shrink-0" />

        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('bold')}
          aria-label="خط عريض"
          className={btnBase}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('italic')}
          aria-label="خط مائل"
          className={btnBase}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('underline')}
          aria-label="تسطير"
          className={btnBase}
        >
          <Underline className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('strikeThrough')}
          aria-label="يتوسطه خط"
          className={btnBase}
        >
          <Strikethrough className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-stone-200 dark:bg-stone-800 mx-0.5 shrink-0" />

        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('insertUnorderedList')}
          aria-label="قائمة نقطية"
          className={btnBase}
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('insertOrderedList')}
          aria-label="قائمة مرقمة"
          className={btnBase}
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onAddChecklistItem}
          aria-label="إضافة قائمة مهام"
          className={btnBase}
        >
          <CheckSquare className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-stone-200 dark:bg-stone-800 mx-0.5 shrink-0" />

        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('undo')}
          aria-label="تراجع"
          className={btnBase}
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onExecCommand('redo')}
          aria-label="إعادة"
          className={btnBase}
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
