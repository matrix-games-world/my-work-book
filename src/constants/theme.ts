import type {
  FontFamilyId,
  FontSizeId,
  NoteColorId,
  TableAccentId,
  TextAlignId,
  TextColorId,
} from '../types/note';

// Limits strictly synced with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  TITLE_MAX: 200,
  CONTENT_HTML_MAX: 50000,
  PLAIN_TEXT_MAX: 20000,
  CATEGORY_MAX: 40,
  TABLES_MAX: 5,
  TABLE_TITLE_MAX: 80,
  TABLE_COL_LABEL_MAX: 40,
  TABLE_ROWS_MAX: 30,
  TABLE_JOB_MAX: 120,
  TABLE_COUNT_MAX: 32,
  TABLE_PRICE_MAX: 32,
  CHECKLISTS_MAX: 50,
  CHECKLIST_TEXT_MAX: 240,
  ID_MAX: 128,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface NoteColorOption {
  id: NoteColorId;
  label: string;
  swatchHex: string;
  cardClass: string;
  borderClass: string;
  editorBgClass: string;
}

export const NOTE_COLORS: NoteColorOption[] = [
  {
    id: 'paper',
    label: 'ورقي أبيض',
    swatchHex: '#FFFFFF',
    cardClass: 'bg-white dark:bg-[#1C1C19]',
    borderClass: 'border-stone-200/90 dark:border-stone-800',
    editorBgClass: 'bg-[#FCFBFA] dark:bg-[#181815]',
  },
  {
    id: 'sand',
    label: 'رملي دافئ',
    swatchHex: '#F5EFE0',
    cardClass: 'bg-[#F8F3E6] dark:bg-[#262218]',
    borderClass: 'border-[#E6DBC2] dark:border-[#3D3624]',
    editorBgClass: 'bg-[#FAF6EC] dark:bg-[#201C14]',
  },
  {
    id: 'mint',
    label: 'نعناعي هادئ',
    swatchHex: '#DCF2EA',
    cardClass: 'bg-[#E6F5EF] dark:bg-[#142520]',
    borderClass: 'border-[#C1E4D7] dark:border-[#213E36]',
    editorBgClass: 'bg-[#ECF8F3] dark:bg-[#111F1B]',
  },
  {
    id: 'sky',
    label: 'سماوي فاتح',
    swatchHex: '#DCEBF8',
    cardClass: 'bg-[#E7F1FA] dark:bg-[#15202B]',
    borderClass: 'border-[#C2DAEF] dark:border-[#24374A]',
    editorBgClass: 'bg-[#EEF5FC] dark:bg-[#111B24]',
  },
  {
    id: 'rose',
    label: 'وردي ناعم',
    swatchHex: '#F9E1E6',
    cardClass: 'bg-[#FBECEF] dark:bg-[#28191D]',
    borderClass: 'border-[#ECC6CF] dark:border-[#42282F]',
    editorBgClass: 'bg-[#FCF1F3] dark:bg-[#211418]',
  },
  {
    id: 'lavender',
    label: 'لافندر',
    swatchHex: '#EAE3F8',
    cardClass: 'bg-[#F1ECFA] dark:bg-[#201A2B]',
    borderClass: 'border-[#D6C9EC] dark:border-[#352B47]',
    editorBgClass: 'bg-[#F5F1FC] dark:bg-[#1A1524]',
  },
  {
    id: 'sage',
    label: 'أخضر مريمية',
    swatchHex: '#E4EDE0',
    cardClass: 'bg-[#EDF3EA] dark:bg-[#1A2419]',
    borderClass: 'border-[#CBDAC5] dark:border-[#2C3B2A]',
    editorBgClass: 'bg-[#F2F7F0] dark:bg-[#151D14]',
  },
  {
    id: 'butter',
    label: 'أصفر فاتح',
    swatchHex: '#FCF2CE',
    cardClass: 'bg-[#FDF6DD] dark:bg-[#272214]',
    borderClass: 'border-[#EBDAA0] dark:border-[#40371E]',
    editorBgClass: 'bg-[#FEF9E6] dark:bg-[#201C10]',
  },
  {
    id: 'slate',
    label: 'رمادي مزرق',
    swatchHex: '#E4E8EE',
    cardClass: 'bg-[#ECEFF4] dark:bg-[#1B1F26]',
    borderClass: 'border-[#CFD6E1] dark:border-[#2D3440]',
    editorBgClass: 'bg-[#F1F4F7] dark:bg-[#16191F]',
  },
  {
    id: 'peach',
    label: 'خوخي',
    swatchHex: '#FAE4D5',
    cardClass: 'bg-[#FCECE2] dark:bg-[#281C15]',
    borderClass: 'border-[#EBCCB8] dark:border-[#422E22]',
    editorBgClass: 'bg-[#FDF2EA] dark:bg-[#211711]',
  },
];

export const NOTE_COLOR_MAP: Record<NoteColorId, NoteColorOption> = NOTE_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NoteColorId, NoteColorOption>
);

export interface TextColorOption {
  id: TextColorId;
  label: string;
  hex: string;
  darkHex: string;
  className: string;
}

export const TEXT_COLORS: TextColorOption[] = [
  { id: 'ink', label: 'أساسي', hex: '#1B1B18', darkHex: '#F2F1EC', className: 'text-[#1B1B18] dark:text-[#F2F1EC]' },
  { id: 'teal', label: 'زمردي', hex: '#0F766E', darkHex: '#5EEAD4', className: 'text-[#0F766E] dark:text-[#5EEAD4]' },
  { id: 'cobalt', label: 'أزرق', hex: '#1D4ED8', darkHex: '#93C5FD', className: 'text-[#1D4ED8] dark:text-[#93C5FD]' },
  { id: 'crimson', label: 'أحمر', hex: '#BE123C', darkHex: '#FDA4AF', className: 'text-[#BE123C] dark:text-[#FDA4AF]' },
  { id: 'amber', label: 'عنبري', hex: '#B45309', darkHex: '#FCD34D', className: 'text-[#B45309] dark:text-[#FCD34D]' },
  { id: 'plum', label: 'بنفسجي', hex: '#6D28D9', darkHex: '#C4B5FD', className: 'text-[#6D28D9] dark:text-[#C4B5FD]' },
  { id: 'forest', label: 'أخضر', hex: '#15803D', darkHex: '#86EFAC', className: 'text-[#15803D] dark:text-[#86EFAC]' },
  { id: 'gray', label: 'رمادي', hex: '#57534E', darkHex: '#D6D3D1', className: 'text-[#57534E] dark:text-[#D6D3D1]' },
];

export const TEXT_COLOR_MAP: Record<TextColorId, TextColorOption> = TEXT_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TextColorId, TextColorOption>
);

export const HIGHLIGHT_COLORS = [
  { id: 'none', label: 'بدون', hex: 'transparent' },
  { id: 'yellow', label: 'أصفر', hex: '#FEF08A' },
  { id: 'green', label: 'أخضر', hex: '#BBF7D0' },
  { id: 'blue', label: 'أزرق', hex: '#BFDBFE' },
  { id: 'pink', label: 'وردي', hex: '#FBCFE8' },
  { id: 'peach', label: 'خوخي', hex: '#FED7AA' },
];

export interface FontOption {
  id: FontFamilyId;
  label: string;
  sample: string;
  cssFamily: string;
}

export const ARABIC_FONTS: FontOption[] = [
  { id: 'cairo', label: 'القاهرة', sample: 'خط عربي عصري وواضح', cssFamily: "'Cairo', sans-serif" },
  { id: 'tajawal', label: 'تجول', sample: 'خط أنيق وبسيط للملاحظات', cssFamily: "'Tajawal', sans-serif" },
  { id: 'amiri', label: 'أميري', sample: 'خط نسخ كلاسيكي فاخر', cssFamily: "'Amiri', serif" },
  { id: 'ibm-plex', label: 'آي بي إم', sample: 'خط منظم ومريح للقراءة', cssFamily: "'IBM Plex Sans Arabic', sans-serif" },
  { id: 'readex', label: 'ريديكس', sample: 'خط ناعم وهندسي حديث', cssFamily: "'Readex Pro', sans-serif" },
  { id: 'ruqaa', label: 'رقعة', sample: 'خط يدوي جميل ومميز', cssFamily: "'Aref Ruqaa', cursive" },
  { id: 'kufi', label: 'كوفي', sample: 'خط كوفي هندسي بارز', cssFamily: "'Noto Kufi Arabic', sans-serif" },
  { id: 'marhey', label: 'مرحي', sample: 'خط دائري دافئ وخفيف', cssFamily: "'Marhey', sans-serif" },
];

export const FONT_MAP: Record<FontFamilyId, FontOption> = ARABIC_FONTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FontFamilyId, FontOption>
);

export const FONT_SIZES: { id: FontSizeId; label: string; className: string; px: string }[] = [
  { id: 'sm', label: 'صغير', className: 'text-sm', px: '14px' },
  { id: 'base', label: 'عادي', className: 'text-base', px: '16px' },
  { id: 'lg', label: 'متوسط', className: 'text-lg', px: '19px' },
  { id: 'xl', label: 'كبير', className: 'text-xl', px: '22px' },
];

export const FONT_SIZE_MAP = FONT_SIZES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FontSizeId, (typeof FONT_SIZES)[number]>
);

export const TEXT_ALIGN_CLASS: Record<TextAlignId, string> = {
  right: 'text-right',
  center: 'text-center',
  left: 'text-left',
};

export interface TableAccentOption {
  id: TableAccentId;
  label: string;
  swatchHex: string;
  headerBg: string;
  headerText: string;
  border: string;
  totalBg: string;
}

export const TABLE_ACCENTS: TableAccentOption[] = [
  {
    id: 'teal',
    label: 'زمردي',
    swatchHex: '#0F766E',
    headerBg: 'bg-teal-700 dark:bg-teal-800',
    headerText: 'text-white',
    border: 'border-teal-700/30 dark:border-teal-600/40',
    totalBg: 'bg-teal-50 dark:bg-teal-950/60',
  },
  {
    id: 'slate',
    label: 'كحلي داكن',
    swatchHex: '#334155',
    headerBg: 'bg-slate-700 dark:bg-slate-800',
    headerText: 'text-white',
    border: 'border-slate-700/30 dark:border-slate-600/40',
    totalBg: 'bg-slate-100 dark:bg-slate-900/70',
  },
  {
    id: 'amber',
    label: 'عنبري',
    swatchHex: '#B45309',
    headerBg: 'bg-amber-700 dark:bg-amber-800',
    headerText: 'text-white',
    border: 'border-amber-700/30 dark:border-amber-600/40',
    totalBg: 'bg-amber-50 dark:bg-amber-950/50',
  },
  {
    id: 'rose',
    label: 'وردي داكن',
    swatchHex: '#BE123C',
    headerBg: 'bg-rose-700 dark:bg-rose-800',
    headerText: 'text-white',
    border: 'border-rose-700/30 dark:border-rose-600/40',
    totalBg: 'bg-rose-50 dark:bg-rose-950/50',
  },
  {
    id: 'indigo',
    label: 'نيلي',
    swatchHex: '#4338CA',
    headerBg: 'bg-indigo-700 dark:bg-indigo-800',
    headerText: 'text-white',
    border: 'border-indigo-700/30 dark:border-indigo-600/40',
    totalBg: 'bg-indigo-50 dark:bg-indigo-950/50',
  },
  {
    id: 'emerald',
    label: 'أخضر',
    swatchHex: '#047857',
    headerBg: 'bg-emerald-700 dark:bg-emerald-800',
    headerText: 'text-white',
    border: 'border-emerald-700/30 dark:border-emerald-600/40',
    totalBg: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
];

export const TABLE_ACCENT_MAP: Record<TableAccentId, TableAccentOption> = TABLE_ACCENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TableAccentId, TableAccentOption>
);
