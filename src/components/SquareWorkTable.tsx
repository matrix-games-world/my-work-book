import React, { useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

interface OfflineSpeechPlugin {
  startRecognition(): Promise<void>;
  stopRecognition(): Promise<void>;
  addListener(eventName: 'speechResult', listener: (event: { text?: string; isPartial?: boolean; isFinal?: boolean; error?: string }) => void): Promise<{ remove: () => Promise<void> }>;
}
const OfflineSpeech = registerPlugin<OfflineSpeechPlugin>('OfflineSpeech');

interface OnlineSpeechPlugin {
  startRecognition(): Promise<void>;
  stopRecognition(): Promise<void>;
  addListener(eventName: 'onlineSpeechResult', listener: (event: { text?: string; isPartial?: boolean; isFinal?: boolean; error?: string }) => void): Promise<{ remove: () => Promise<void> }>;
}
const OnlineSpeech = registerPlugin<OnlineSpeechPlugin>('OnlineSpeech');
import { Calculator, Mic, MicOff, Minus, Palette, Plus, Trash2, X } from 'lucide-react';
import { LIMITS, TABLE_ACCENT_MAP, TABLE_ACCENTS } from '../constants/theme';
import type { NoteTable, TableAccentId } from '../types/note';
import {
  computeRowSubtotal,
  computeTableGrandPrice,
  formatNumber,
  generateSafeId,
  parseArabicNumber,
} from '../utils/sanitize';

interface SquareWorkTableProps {
  table: NoteTable;
  onChange?: (updated: NoteTable) => void;
  onDelete?: () => void;
  compact?: boolean;
}

export const SquareWorkTable: React.FC<SquareWorkTableProps> = ({
  table,
  onChange,
  onDelete,
  compact = false,
}) => {
  const [showAccents, setShowAccents] = useState(false);
  const [isCalculated, setIsCalculated] = useState(false);
  const [listeningRowId, setListeningRowId] = useState<string | null>(null);
  const [onlineListeningRowId, setOnlineListeningRowId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState('');
  const speechBaseTextRef = useRef('');
  const speechFinalTextRef = useRef('');
  const speechListenerRef = useRef<{ remove: () => Promise<void> } | null>(null);
  const onlineSpeechListenerRef = useRef<{ remove: () => Promise<void> } | null>(null);
  const onlineSpeechBaseTextRef = useRef('');
  const onlineSpeechFinalTextRef = useRef('');

  const accent = TABLE_ACCENT_MAP[table.accent] ?? TABLE_ACCENT_MAP.teal;
  const grandPrice = computeTableGrandPrice(table);

  // Compact 3-column preview inside a NoteCard — zero scroll, zero auto-total
  if (compact) {
    const previewRows = table.rows.slice(0, 4);
    const remaining = Math.max(0, table.rows.length - previewRows.length);

    return (
      <div
        className={`w-full rounded-xl border ${accent.border} bg-white/85 dark:bg-[#171714]/85 overflow-hidden`}
      >
        {table.title.trim() && (
          <div className="px-2.5 py-1 text-[11px] font-semibold text-stone-600 dark:text-stone-300 border-b border-stone-200/70 dark:border-stone-800 truncate text-center">
            {table.title}
          </div>
        )}
        <div
          className={`grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)_minmax(0,0.9fr)] text-[11px] font-bold ${accent.headerBg} ${accent.headerText}`}
        >
          <div className="px-2 py-1.5 truncate border-l border-white/20 text-center">
            {table.col1Label || 'الشغل'}
          </div>
          <div className="px-1.5 py-1.5 truncate border-l border-white/20 text-center">
            {table.col2Label || 'العدد'}
          </div>
          <div className="px-1.5 py-1.5 truncate text-center">
            {table.col3Label === 'السعر' ? 'السعر (قرش)' : (table.col3Label || 'السعر (قرش)')}
          </div>
        </div>
        <div className="divide-y divide-stone-200/80 dark:divide-stone-800">
          {previewRows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)_minmax(0,0.9fr)] text-[11px]"
            >
              <div className="px-2 py-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] border-l border-stone-200/80 dark:border-stone-800 text-stone-800 dark:text-stone-100">
                {row.job || '—'}
              </div>
              <div className="px-1.5 py-1.5 truncate border-l border-stone-200/80 dark:border-stone-800 text-center tabular-nums font-semibold text-stone-700 dark:text-stone-200">
                {row.count || '0'}
              </div>
              <div className="px-1.5 py-1.5 truncate text-center tabular-nums font-semibold text-stone-700 dark:text-stone-200">
                {row.price || '0'}
              </div>
            </div>
          ))}
        </div>
        {remaining > 0 && (
          <div className="px-2 py-1 text-[10px] text-center text-stone-500 dark:text-stone-400 border-t border-stone-200/70 dark:border-stone-800">
            + {remaining} صفوف أخرى
          </div>
        )}
      </div>
    );
  }

  const updateField = <K extends keyof NoteTable>(key: K, value: NoteTable[K]) => {
    onChange?.({ ...table, [key]: value });
  };

  const updateRow = (
    rowId: string,
    field: 'job' | 'count' | 'price',
    value: string
  ) => {
    const maxLen =
      field === 'job'
        ? LIMITS.TABLE_JOB_MAX
        : field === 'count'
        ? LIMITS.TABLE_COUNT_MAX
        : LIMITS.TABLE_PRICE_MAX;
    const clipped = value.slice(0, maxLen);
    if (field === 'count' || field === 'price') {
      setIsCalculated(false);
    }
    onChange?.({
      ...table,
      rows: table.rows.map((r) => (r.id === rowId ? { ...r, [field]: clipped } : r)),
    });
  };

  const stepRowCount = (rowId: string, delta: number) => {
    setIsCalculated(false);
    onChange?.({
      ...table,
      rows: table.rows.map((r) => {
        if (r.id !== rowId) return r;
        const current = parseArabicNumber(r.count);
        const next = Math.max(0, current + delta);
        return { ...r, count: formatNumber(next) };
      }),
    });
  };

  const addRow = () => {
    if (table.rows.length >= LIMITS.TABLE_ROWS_MAX) return;
    setIsCalculated(false);
    onChange?.({
      ...table,
      rows: [...table.rows, { id: generateSafeId('row'), job: '', count: '', price: '' }],
    });
  };

  const removeRow = (rowId: string) => {
    setIsCalculated(false);
    if (table.rows.length <= 1) {
      onChange?.({
        ...table,
        rows: [{ ...table.rows[0], job: '', count: '', price: '' }],
      });
      return;
    }
    onChange?.({
      ...table,
      rows: table.rows.filter((r) => r.id !== rowId),
    });
  };

  const handleCalculate = () => {
    setIsCalculated(true);
  };

  return (
    <div
      className={`w-full max-w-[460px] sm:max-w-[540px] mx-auto my-4 rounded-2xl border ${accent.border} bg-white dark:bg-[#191916] overflow-hidden shadow-sm`}
    >
      {/* Compact table title & utility header */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-[#20201C]">
        <input
          type="text"
          value={table.title}
          onChange={(e) => updateField('title', e.target.value.slice(0, LIMITS.TABLE_TITLE_MAX))}
          placeholder="عنوان الجدول"
          className="min-w-0 flex-1 bg-transparent text-sm font-bold text-stone-800 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none py-1 px-1"
        />
        <button
          type="button"
          onClick={() => setShowAccents((prev) => !prev)}
          aria-label="تغيير لون الجدول"
          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors shrink-0"
        >
          <Palette className="w-4 h-4" />
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="حذف الجدول"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Inline accent swatch bar */}
      {showAccents && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-stone-200/80 dark:border-stone-800 bg-stone-50 dark:bg-[#20201C]">
          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap">
            لون الجدول
          </span>
          <div className="flex items-center gap-2">
            {TABLE_ACCENTS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-label={opt.label}
                onClick={() => {
                  updateField('accent', opt.id as TableAccentId);
                  setShowAccents(false);
                }}
                className={`w-6 h-6 rounded-full border-2 transition-transform active:scale-90 ${
                  table.accent === opt.id
                    ? 'border-stone-900 dark:border-white scale-110'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: opt.swatchHex }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Three-Column Header: الشغل | العدد | السعر — fits strictly 100% screen width, zero scroll */}
      <div
        className={`grid grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,0.95fr)] ${accent.headerBg} ${accent.headerText}`}
      >
        <div className="border-l border-white/25 px-1.5 py-2.5 min-w-0">
          <input
            type="text"
            value={table.col1Label}
            onChange={(e) =>
              updateField('col1Label', e.target.value.slice(0, LIMITS.TABLE_COL_LABEL_MAX))
            }
            placeholder="الشغل"
            aria-label="عنوان العمود الأول"
            className="w-full min-w-0 bg-transparent text-center text-sm font-bold text-white placeholder:text-white/70 focus:outline-none"
          />
        </div>
        <div className="border-l border-white/25 px-1 py-2.5 min-w-0">
          <input
            type="text"
            value={table.col2Label}
            onChange={(e) =>
              updateField('col2Label', e.target.value.slice(0, LIMITS.TABLE_COL_LABEL_MAX))
            }
            placeholder="العدد"
            aria-label="عنوان العمود الثاني"
            className="w-full min-w-0 bg-transparent text-center text-sm font-bold text-white placeholder:text-white/70 focus:outline-none"
          />
        </div>
        <div className="px-1 py-2.5 min-w-0">
          <input
            type="text"
            value={table.col3Label === 'السعر' ? 'السعر (قرش)' : (table.col3Label || 'السعر (قرش)')}
            onChange={(e) =>
              updateField('col3Label', e.target.value.slice(0, LIMITS.TABLE_COL_LABEL_MAX))
            }
            placeholder="السعر (قرش)"
            aria-label="عنوان العمود الثالث"
            className="w-full min-w-0 bg-transparent text-center text-sm font-bold text-white placeholder:text-white/70 focus:outline-none"
          />
        </div>
      </div>

      <div className="px-3 py-1.5 text-center text-[11px] font-medium text-stone-500 dark:text-stone-400 bg-stone-50/60 dark:bg-[#20201C] border-b border-stone-200/70 dark:border-stone-800">اكتب سعر القطعة بالقروش، والإجمالي سيظهر بالجنيه بعد الضغط على «احسب إجمالي».</div>

      {/* Rows — wraps cleanly with zero horizontal overflow */}
      <div className="divide-y divide-stone-200 dark:divide-stone-800 min-h-[180px] flex flex-col">
        {table.rows.map((row, idx) => {
          const rowSubtotal = computeRowSubtotal(row);
          const hasAnyInput =
            row.job.trim() !== '' || row.count.trim() !== '' || row.price.trim() !== '';

          return (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,0.95fr)] items-stretch flex-1 min-h-[54px]"
            >
              {/* Column 1: الشغل */}
              <div className="flex items-start gap-0.5 border-l border-stone-200 dark:border-stone-800 px-1.5 py-1.5 min-w-0">
                <textarea
                  rows={1}
                  ref={(element) => {
                    if (element) {
                      element.style.height = 'auto';
                      element.style.height = `${element.scrollHeight}px`;
                    }
                  }}
                  value={row.job}
                  onChange={(e) => {
                    updateRow(row.id, 'job', e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  placeholder={`شغل ${idx + 1}`}
                  aria-label={`${table.col1Label || 'الشغل'} ${idx + 1}`}
                  className="w-full min-w-0 resize-none overflow-y-hidden bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none leading-snug py-1 px-0.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
                />
                <button
                  type="button"
                  aria-label={listeningRowId === row.id ? 'إيقاف التسجيل الصوتي' : 'إملاء اسم الشغل بالصوت'}
                  title={listeningRowId === row.id ? 'إيقاف التسجيل' : 'اتكلم لإدخال الشغل'}
                  onClick={async () => {
                    setVoiceError('');
                    if (listeningRowId === row.id) {
                      try { await OfflineSpeech.stopRecognition(); } catch {}
                      if (speechListenerRef.current) {
                        await speechListenerRef.current.remove().catch(() => {});
                        speechListenerRef.current = null;
                      }
                      setListeningRowId(null);
                      return;
                    }

                    if (!Capacitor.isNativePlatform()) {
                      setVoiceError('المايك الخاص بدون إنترنت متاح داخل تطبيق Android بعد تنزيل المحرك.');
                      return;
                    }

                    try {
                      if (listeningRowId) {
                        await OfflineSpeech.stopRecognition().catch(() => {});
                        setListeningRowId(null);
                      }
                      if (speechListenerRef.current) {
                        await speechListenerRef.current.remove().catch(() => {});
                        speechListenerRef.current = null;
                      }
                      speechBaseTextRef.current = table.rows.find((r) => r.id === row.id)?.job ?? '';
                      speechFinalTextRef.current = '';
                      const listener = await OfflineSpeech.addListener('speechResult', (event) => {
                        if (event.error) {
                          setVoiceError(event.error);
                          setListeningRowId(null);
                          return;
                        }
                        const finalPart = String(event.text ?? '').trim();
                        if (event.isFinal && finalPart) {
                          speechFinalTextRef.current = [speechFinalTextRef.current, finalPart].filter(Boolean).join(' ');
                        }
                        const visibleSpeech = [speechFinalTextRef.current, event.isPartial ? finalPart : ''].filter(Boolean).join(' ');
                        const combined = [speechBaseTextRef.current, visibleSpeech].filter(Boolean).join(' ').trim();
                        if (combined) updateRow(row.id, 'job', combined);
                      });
                      speechListenerRef.current = listener;
                      await OfflineSpeech.startRecognition();
                      setListeningRowId(row.id);
                    } catch (error: any) {
                      const message = String(error?.message ?? error ?? '');
                      setVoiceError(
                        message === 'permission'
                          ? 'اسمح للتطبيق باستخدام الميكروفون من إعدادات الهاتف.'
                          : /model|download|offline/i.test(message)
                            ? 'حمّل محرك المايك الأوفلاين من القائمة الجانبية أولًا.'
                            : message || 'تعذر تشغيل المايك الخاص بالتطبيق.'
                      );
                      if (speechListenerRef.current) {
                        await speechListenerRef.current.remove().catch(() => {});
                        speechListenerRef.current = null;
                      }
                      setListeningRowId(null);
                    }
                  }}
                  className={`shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-full border transition-colors shadow-sm ${listeningRowId === row.id ? 'bg-emerald-500 border-emerald-600 text-white animate-pulse' : 'bg-white border-stone-300 text-stone-500 dark:bg-stone-800 dark:border-stone-600 dark:text-white hover:border-emerald-500'}`}
                >
                  {listeningRowId === row.id ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  aria-label={onlineListeningRowId === row.id ? 'إيقاف المايك الأونلاين' : 'تشغيل المايك الأونلاين'}
                  title={onlineListeningRowId === row.id ? 'إيقاف المايك الأونلاين' : 'مايك أونلاين بالإنترنت'}
                  onClick={async () => {
                    setVoiceError('');
                    if (onlineListeningRowId === row.id) {
                      try { await OnlineSpeech.stopRecognition(); } catch {}
                      if (onlineSpeechListenerRef.current) {
                        await onlineSpeechListenerRef.current.remove().catch(() => {});
                        onlineSpeechListenerRef.current = null;
                      }
                      setOnlineListeningRowId(null);
                      return;
                    }
                    if (!Capacitor.isNativePlatform()) {
                      setVoiceError('المايك الأونلاين متاح من تطبيق Android فقط.');
                      return;
                    }
                    try {
                      if (listeningRowId) {
                        await OfflineSpeech.stopRecognition().catch(() => {});
                        setListeningRowId(null);
                        if (speechListenerRef.current) {
                          await speechListenerRef.current.remove().catch(() => {});
                          speechListenerRef.current = null;
                        }
                      }
                      if (onlineListeningRowId) {
                        await OnlineSpeech.stopRecognition().catch(() => {});
                        setOnlineListeningRowId(null);
                      }
                      if (onlineSpeechListenerRef.current) {
                        await onlineSpeechListenerRef.current.remove().catch(() => {});
                        onlineSpeechListenerRef.current = null;
                      }
                      onlineSpeechBaseTextRef.current = table.rows.find((r) => r.id === row.id)?.job ?? '';
                      onlineSpeechFinalTextRef.current = '';
                      const listener = await OnlineSpeech.addListener('onlineSpeechResult', (event) => {
                        if (event.error) {
                          setVoiceError(event.error);
                          setOnlineListeningRowId(null);
                          return;
                        }
                        const part = String(event.text ?? '').trim();
                        if (event.isFinal && part) {
                          onlineSpeechFinalTextRef.current = [onlineSpeechFinalTextRef.current, part].filter(Boolean).join(' ');
                        }
                        const visible = [onlineSpeechFinalTextRef.current, event.isPartial ? part : ''].filter(Boolean).join(' ');
                        const combined = [onlineSpeechBaseTextRef.current, visible].filter(Boolean).join(' ').trim();
                        if (combined) updateRow(row.id, 'job', combined);
                      });
                      onlineSpeechListenerRef.current = listener;
                      await OnlineSpeech.startRecognition();
                      setOnlineListeningRowId(row.id);
                    } catch (error: any) {
                      const message = String(error?.message ?? error ?? '');
                      setVoiceError(message === 'permission'
                        ? 'اسمح للتطبيق باستخدام الميكروفون من إعدادات الهاتف.'
                        : message || 'تعذر تشغيل المايك الأونلاين. تأكد من الإنترنت وخدمة التعرف على الكلام.');
                      if (onlineSpeechListenerRef.current) {
                        await onlineSpeechListenerRef.current.remove().catch(() => {});
                        onlineSpeechListenerRef.current = null;
                      }
                      setOnlineListeningRowId(null);
                    }
                  }}
                  className={`shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-full border transition-colors shadow-sm ${onlineListeningRowId === row.id ? 'bg-sky-600 border-sky-700 text-white animate-pulse' : 'bg-sky-50 border-sky-300 text-sky-700 dark:bg-sky-950 dark:border-sky-700 dark:text-sky-300 hover:border-sky-500'}`}
                >
                  {onlineListeningRowId === row.id ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                {table.rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    aria-label="حذف الصف"
                    className="shrink-0 w-5 h-5 inline-flex items-center justify-center rounded-md text-stone-300 hover:text-rose-500 dark:text-stone-600 dark:hover:text-rose-400 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Column 2: العدد with compact thumb steppers */}
              <div className="flex items-center justify-between border-l border-stone-200 dark:border-stone-800 px-0.5 py-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => stepRowCount(row.id, -1)}
                  aria-label="إنقاص العدد"
                  className="shrink-0 w-6 h-6 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-md text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 active:scale-90 transition-all"
                >
                  <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  value={row.count}
                  onChange={(e) => updateRow(row.id, 'count', e.target.value)}
                  placeholder="0"
                  aria-label={`${table.col2Label || 'العدد'} ${idx + 1}`}
                  className="w-full min-w-0 bg-transparent text-center text-sm font-bold tabular-nums text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none py-1"
                />
                <button
                  type="button"
                  onClick={() => stepRowCount(row.id, 1)}
                  aria-label="زيادة العدد"
                  className="shrink-0 w-6 h-6 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-md text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60 active:scale-90 transition-all"
                >
                  <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>

              {/* Column 3: السعر (+ line total revealed ONLY after pressing احسب إجمالي) */}
              <div className="flex flex-col items-center justify-center px-1 py-1.5 min-w-0">
                <input
                  type="text"
                  inputMode="decimal"
                  value={row.price}
                  onChange={(e) => updateRow(row.id, 'price', e.target.value)}
                  placeholder="قرش"
                  aria-label={`${table.col3Label === 'السعر' ? 'السعر (قرش)' : (table.col3Label || 'السعر (قرش)')} ${idx + 1}`}
                  className="w-full min-w-0 bg-transparent text-center text-sm font-bold tabular-nums text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none py-0.5"
                />
                {isCalculated && hasAnyInput && (
                  <div className="w-full truncate text-center text-[11px] font-bold tabular-nums text-teal-700 dark:text-teal-300 leading-tight pt-0.5 border-t border-dashed border-stone-200 dark:border-stone-700">
                    = {formatNumber(rowSubtotal)} جنيه
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {voiceError && <p role="status" className="px-3 py-2 text-[11px] text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30">{voiceError}</p>}

      {/* Calculated Result Box — hidden until user presses احسب إجمالي */}
      {isCalculated && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 border-t ${accent.border} ${accent.totalBg}`}
        >
          <span className="text-sm font-bold text-stone-800 dark:text-stone-100">
            إجمالي الشغل بالجنيه
          </span>
          <span className="text-lg font-extrabold tabular-nums text-stone-900 dark:text-white">
            {formatNumber(grandPrice)} جنيه
          </span>
        </div>
      )}

      {/* Footer Controls: Add Row + Calculate Button */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-[#20201C]">
        <button
          type="button"
          onClick={addRow}
          disabled={table.rows.length >= LIMITS.TABLE_ROWS_MAX}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-bold text-stone-700 dark:text-stone-200 border border-stone-300/80 dark:border-stone-700 bg-white dark:bg-[#191916] hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة صف</span>
        </button>

        <button
          type="button"
          onClick={handleCalculate}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-all active:scale-95 whitespace-nowrap ${accent.headerBg} ${accent.headerText} hover:opacity-95 shadow-xs`}
        >
          <Calculator className="w-4 h-4" />
          <span>{isCalculated ? 'إعادة الحساب' : 'احسب إجمالي'}</span>
        </button>
      </div>
    </div>
  );
};
