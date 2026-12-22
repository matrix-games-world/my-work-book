import DOMPurify from 'dompurify';
import {
  ARABIC_FONTS,
  ID_PATTERN,
  LIMITS,
  NOTE_COLORS,
  TABLE_ACCENTS,
  TEXT_COLORS,
} from '../constants/theme';
import type {
  ChecklistItem,
  FontFamilyId,
  FontSizeId,
  NoteColorId,
  NoteCoverStyleId,
  PaperStyleId,
  NoteItem,
  NoteTable,
  TableAccentId,
  TextAlignId,
  TextColorId,
} from '../types/note';

const ALLOWED_TAGS = [
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del',
  'ul', 'ol', 'li', 'br', 'div', 'p', 'span', 'font',
];
const ALLOWED_ATTR = ['style', 'color', 'face', 'size', 'dir'];

export function sanitizeNoteHtml(raw: string): string {
  const clean = DOMPurify.sanitize(raw, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    KEEP_CONTENT: true,
  });
  return clean.slice(0, LIMITS.CONTENT_HTML_MAX);
}

export function extractPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.PLAIN_TEXT_MAX);
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizeNoteHtml(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.PLAIN_TEXT_MAX);
}

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
  const rand = Math.random().toString(36).slice(2, 10);
  const candidate = `${cleanPrefix}_${Date.now()}_${rand}`.slice(0, LIMITS.ID_MAX);
  return ID_PATTERN.test(candidate) ? candidate : `${cleanPrefix}_${Date.now()}`;
}

export function parseArabicNumber(raw: string): number {
  if (!raw) return 0;
  // Convert Eastern Arabic (٠-٩) & Persian (۰-۹) digits to Western digits
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٬|,/g, '')
    .replace(/٫/g, '.')
    .trim();
  const match = normalized.match(/-?\d+(\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : 0;
}

export function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(2).replace(/\.?0+$/, '');
}

export function computeTableTotal(table: NoteTable): number {
  return table.rows.reduce((sum, row) => sum + parseArabicNumber(row.count), 0);
}

export function computeRowSubtotal(row: { count: string; price: string }, priceUnit: 'piastre' | 'pound' = 'piastre'): number {
  const qty = parseArabicNumber(row.count);
  const unitPrice = parseArabicNumber(row.price);
  return (qty * unitPrice) / (priceUnit === 'piastre' ? 100 : 1);
}

export function computeTableGrandPrice(table: NoteTable): number {
  return table.rows.reduce((sum, row) => sum + computeRowSubtotal(row, table.priceUnit ?? 'piastre'), 0);
}

const VALID_COLORS = new Set<string>(NOTE_COLORS.map((c) => c.id));
const VALID_TEXT_COLORS = new Set<string>(TEXT_COLORS.map((c) => c.id));
const VALID_FONTS = new Set<string>(ARABIC_FONTS.map((f) => f.id));
const VALID_SIZES = new Set<string>(['sm', 'base', 'lg', 'xl']);
const VALID_ALIGNS = new Set<string>(['right', 'center', 'left']);
const VALID_ACCENTS = new Set<string>(TABLE_ACCENTS.map((a) => a.id));

export function createDefaultTable(accent: TableAccentId = 'teal'): NoteTable {
  return {
    id: generateSafeId('tbl'),
    title: 'جدول الشغل',
    col1Label: 'الشغل',
    col2Label: 'العدد',
    col3Label: 'السعر',
    showTotal: false,
    priceUnit: 'piastre',
    accent,
    rows: [
      { id: generateSafeId('row'), job: '', count: '', price: '' },
      { id: generateSafeId('row'), job: '', count: '', price: '' },
      { id: generateSafeId('row'), job: '', count: '', price: '' },
    ],
  };
}

export function sanitizeTables(tables: NoteTable[]): NoteTable[] {
  return tables.slice(0, LIMITS.TABLES_MAX).map((table) => ({
    id: ID_PATTERN.test(table.id) ? table.id.slice(0, LIMITS.ID_MAX) : generateSafeId('tbl'),
    title: String(table.title ?? '').slice(0, LIMITS.TABLE_TITLE_MAX),
    col1Label: (String(table.col1Label ?? '').trim() || 'الشغل').slice(0, LIMITS.TABLE_COL_LABEL_MAX),
    col2Label: (String(table.col2Label ?? '').trim() || 'العدد').slice(0, LIMITS.TABLE_COL_LABEL_MAX),
    col3Label: (String(table.col3Label ?? '').trim().replace(/\s*\(قرش\)\s*$/, '') || 'السعر').slice(0, LIMITS.TABLE_COL_LABEL_MAX),
    showTotal: Boolean(table.showTotal),
    priceUnit: table.priceUnit === 'pound' ? 'pound' : 'piastre',
    accent: VALID_ACCENTS.has(table.accent) ? table.accent : 'teal',
    rows: (Array.isArray(table.rows) ? table.rows : []).slice(0, LIMITS.TABLE_ROWS_MAX).map((row) => ({
      id: ID_PATTERN.test(row.id) ? row.id.slice(0, LIMITS.ID_MAX) : generateSafeId('row'),
      job: String(row.job ?? '').slice(0, LIMITS.TABLE_JOB_MAX),
      count: String(row.count ?? '').slice(0, LIMITS.TABLE_COUNT_MAX),
      price: String(row.price ?? '').slice(0, LIMITS.TABLE_PRICE_MAX),
    })),
  }));
}

export function sanitizeChecklists(items: ChecklistItem[]): ChecklistItem[] {
  return (Array.isArray(items) ? items : []).slice(0, LIMITS.CHECKLISTS_MAX).map((item) => ({
    id: ID_PATTERN.test(item.id) ? item.id.slice(0, LIMITS.ID_MAX) : generateSafeId('chk'),
    text: String(item.text ?? '').slice(0, LIMITS.CHECKLIST_TEXT_MAX),
    checked: Boolean(item.checked),
  }));
}

export function normalizeNoteForWrite(note: NoteItem, ownerId: string) {
  const safeHtml = sanitizeNoteHtml(note.contentHtml);
  const safePlain = extractPlainText(safeHtml);
  const safeTables = sanitizeTables(note.tables);
  const safeChecklists = sanitizeChecklists(note.checklists);
  const color: NoteColorId = VALID_COLORS.has(note.color) ? note.color : 'paper';
  const textColor: TextColorId = VALID_TEXT_COLORS.has(note.textColor) ? note.textColor : 'ink';
  const fontFamily: FontFamilyId = VALID_FONTS.has(note.fontFamily) ? note.fontFamily : 'cairo';
  const fontSize: FontSizeId = VALID_SIZES.has(note.fontSize) ? note.fontSize : 'base';
  const textAlign: TextAlignId = VALID_ALIGNS.has(note.textAlign) ? note.textAlign : 'right';
  const validCovers: NoteCoverStyleId[] = ['none', 'sea', 'forest', 'space', 'sunrise', 'mist'];
  const coverStyle: NoteCoverStyleId = validCovers.includes(note.coverStyle ?? 'sea') ? (note.coverStyle ?? 'sea') : 'sea';
  const validPaperStyles: PaperStyleId[] = ['plain', 'ruled', 'classic', 'grid', 'dots', 'modern', 'wide', 'soft', 'double', 'margin', 'ledger'];
  const paperStyle: PaperStyleId = validPaperStyles.includes(note.paperStyle ?? 'ruled') ? (note.paperStyle ?? 'ruled') : 'ruled';

  return {
    ownerId,
    title: String(note.title ?? '').slice(0, LIMITS.TITLE_MAX),
    contentHtml: safeHtml,
    plainText: safePlain,
    color,
    textColor,
    fontFamily,
    fontSize,
    textAlign,
    paperStyle,
    coverStyle,
    category: String(note.category ?? '').slice(0, LIMITS.CATEGORY_MAX),
    isPinned: Boolean(note.isPinned),
    isArchived: Boolean(note.isArchived),
    hasTable: safeTables.length > 0,
    tables: safeTables,
    checklists: safeChecklists,
  };
}

export function formatRelativeArabicDate(ms: number): string {
  const diff = Date.now() - ms;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'الآن';
  if (diff < hour) return `منذ ${Math.floor(diff / minute)} د`;
  if (diff < day) return `منذ ${Math.floor(diff / hour)} س`;
  if (diff < day * 2) return 'أمس';
  try {
    return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}
