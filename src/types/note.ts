export type NoteColorId =
  | 'paper'
  | 'sand'
  | 'mint'
  | 'sky'
  | 'rose'
  | 'lavender'
  | 'sage'
  | 'butter'
  | 'slate'
  | 'peach';

export type TextColorId =
  | 'ink'
  | 'teal'
  | 'cobalt'
  | 'crimson'
  | 'amber'
  | 'plum'
  | 'forest'
  | 'gray';

export type FontFamilyId =
  | 'cairo'
  | 'tajawal'
  | 'amiri'
  | 'ibm-plex'
  | 'readex'
  | 'ruqaa'
  | 'kufi'
  | 'marhey';

export type FontSizeId = 'sm' | 'base' | 'lg' | 'xl';
export type TextAlignId = 'right' | 'center' | 'left';
export type PaperStyleId = 'plain' | 'ruled' | 'classic' | 'grid' | 'dots' | 'modern' | 'wide' | 'soft' | 'double' | 'margin' | 'ledger' | 'journal' | 'linen' | 'minimal' | 'editorial';
export type NoteCoverStyleId = 'none' | 'sea' | 'forest' | 'space' | 'sunrise' | 'mist';
export type TableAccentId = 'teal' | 'slate' | 'amber' | 'rose' | 'indigo' | 'emerald';

export interface NoteTableRow {
  id: string;
  job: string;
  count: string;
  price: string;
}

export interface NoteTable {
  id: string;
  title: string;
  col1Label: string;
  col2Label: string;
  col3Label: string;
  showTotal: boolean;
  priceUnit?: 'piastre' | 'pound';
  accent: TableAccentId;
  rows: NoteTableRow[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  contentHtml: string;
  plainText: string;
  color: NoteColorId;
  textColor: TextColorId;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  textAlign: TextAlignId;
  paperStyle?: PaperStyleId;
  coverStyle?: NoteCoverStyleId;
  category: string;
  isPinned: boolean;
  isArchived: boolean;
  hasTable: boolean;
  tables: NoteTable[];
  checklists: ChecklistItem[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserPreferences {
  ownerId: string;
  theme: 'light' | 'dark';
  viewMode: 'grid' | 'list';
  defaultFont: FontFamilyId;
  defaultColor: NoteColorId;
}

export type NoteFilter = 'all' | 'pinned' | 'tables' | 'archived';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
