import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Calculator,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FilePlus2,
  FileUp,
  Folder,
  HelpCircle,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  Mic,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Star,
  Sun,
  Trash2,
  Table2,
  X,
} from 'lucide-react';
import { NoteCard } from './components/NoteCard';
import { NoteEditor } from './components/NoteEditor';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { NOTE_COLORS } from './constants/theme';
import { auth, googleProvider, isFirebaseConfigured } from './firebase/config';
import {
  createNoteRemote,
  fetchUserNotesRemote,
  deleteNoteRemote,
  loadPreferencesRemote,
  savePreferencesRemote,
  subscribeUserNotes,
  toggleNoteArchiveRemote,
  toggleNotePinRemote,
  updateNoteContentRemote,
} from './firebase/notesService';
import {
  clearLocalNotes,
  loadLocalNotes,
  loadLocalPrefs,
  saveLocalNotes,
  saveLocalPrefs,
} from './hooks/useLocalNotes';
import type {
  NoteColorId,
  NoteFilter,
  NoteItem,
  UserPreferences,
} from './types/note';
import { createDefaultTable, generateSafeId } from './utils/sanitize';

const APP_ICON_PATH = `${import.meta.env.BASE_URL}my-workbook-logo.svg?v=2`;
const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0';
const LATEST_RELEASE_API = 'https://api.github.com/repos/matrix-games-world/my-work-book/releases/latest';

interface ApkInstallerPlugin {
  downloadAndInstall(options: { url: string; fileName: string }): Promise<{ started?: boolean; permissionRequired?: boolean }>;
}
const ApkInstaller = registerPlugin<ApkInstallerPlugin>('ApkInstaller');

interface NativeToastPlugin {
  showSaveToast(): Promise<void>;
  showCloudSaveToast(): Promise<void>;
}
const NativeToast = registerPlugin<NativeToastPlugin>('NativeToast');

interface DriveBackupPlugin {
  authorizeAndUploadBackup(options: { json: string; fileName: string }): Promise<{ fileId: string; fileName: string; webViewLink?: string }>;
}
const DriveBackup = registerPlugin<DriveBackupPlugin>('DriveBackup');

interface OfflineSpeechPlugin {
  getModelStatus(): Promise<{ downloaded: boolean; sizeBytes: number }>;
  downloadModel(): Promise<{ downloaded: boolean; sizeBytes: number }>;
  addListener(eventName: 'modelDownloadProgress', listener: (event: { progress: number }) => void): Promise<{ remove: () => Promise<void> }>;
}
const OfflineSpeech = registerPlugin<OfflineSpeechPlugin>('OfflineSpeech');


function mergeNotes(localNotes: NoteItem[], remoteNotes: NoteItem[]): NoteItem[] {
  const byId = new Map<string, NoteItem>();
  for (const note of [...localNotes, ...remoteNotes]) {
    const current = byId.get(note.id);
    if (!current || note.updatedAtMs >= current.updatedAtMs) byId.set(note.id, note);
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.updatedAtMs - a.updatedAtMs;
  });
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notes, setNotes] = useState<NoteItem[]>(() => loadLocalNotes());
  const [pendingLocalNotes, setPendingLocalNotes] = useState<NoteItem[]>([]);
  const [prefs, setPrefs] = useState<Omit<UserPreferences, 'ownerId'>>(() =>
    loadLocalPrefs()
  );

  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [colorFilter, setColorFilter] = useState<NoteColorId | 'all'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [fabOpen, setFabOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorDisplay, setCalculatorDisplay] = useState('0');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'local'>('local');
  const showSaveToast = () => {
    if (Capacitor.isNativePlatform()) {
      void NativeToast.showSaveToast().catch(() => {});
    }
  };
  const lastCloudToastAtRef = useRef(0);
  const showCloudSaveToast = () => {
    const now = Date.now();
    if (!Capacitor.isNativePlatform() || now - lastCloudToastAtRef.current < 4000) return;
    lastCloudToastAtRef.current = now;
    void NativeToast.showCloudSaveToast().catch(() => {});
  };
  const [syncError, setSyncError] = useState<string | null>(null);
  const [manualSyncing, setManualSyncing] = useState(false);
  const [driveBackupBusy, setDriveBackupBusy] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'installing' | 'error'>('idle');
  const [latestVersion, setLatestVersion] = useState('');
  const [updateUrl, setUpdateUrl] = useState('');
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [offlineModelStatus, setOfflineModelStatus] = useState<'checking' | 'missing' | 'ready' | 'downloading' | 'error'>('checking');
  const [offlineModelProgress, setOfflineModelProgress] = useState(0);

  const createdRemoteIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const splashTimer = window.setTimeout(() => setShowSplash(false), 1900);
    return () => window.clearTimeout(splashTimer);
  }, []);

  // Sync Tailwind v4 class-based dark mode and Android status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', prefs.theme === 'dark' ? '#121210' : '#0F766E');
    }
    saveLocalPrefs(prefs);
  }, [prefs]);

  // Check whether the optional Arabic offline speech model is stored on this device.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setOfflineModelStatus('missing');
      return;
    }
    let active = true;
    let progressListener: { remove: () => Promise<void> } | undefined;
    void OfflineSpeech.addListener('modelDownloadProgress', (event) => {
      if (active) setOfflineModelProgress(Math.max(0, Math.min(100, Math.round(event.progress))));
    }).then((listener) => { progressListener = listener; }).catch(() => {});
    void OfflineSpeech.getModelStatus()
      .then((result) => { if (active) setOfflineModelStatus(result.downloaded ? 'ready' : 'missing'); })
      .catch(() => { if (active) setOfflineModelStatus('error'); });
    return () => {
      active = false;
      if (progressListener) void progressListener.remove();
    };
  }, []);

  const handleDownloadOfflineModel = async () => {
    if (!Capacitor.isNativePlatform() || offlineModelStatus === 'downloading') return;
    setOfflineModelStatus('downloading');
    setOfflineModelProgress(0);
    try {
      const result = await OfflineSpeech.downloadModel();
      setOfflineModelStatus(result.downloaded ? 'ready' : 'error');
      setOfflineModelProgress(result.downloaded ? 100 : 0);
    } catch {
      setOfflineModelStatus('error');
    }
  };

  // Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured) { setUser(null); setAuthReady(true); return; }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setAuthError(null);
      if (currentUser) {
        const localExisting = loadLocalNotes();
        if (localExisting.length > 0) {
          setPendingLocalNotes(localExisting);
        }
        setSaveStatus('saved');
      } else {
        setNotes(loadLocalNotes());
        setPendingLocalNotes([]);
        setSaveStatus('local');
      }
    });
    return unsubscribe;
  }, []);

  // Load remote notes & preferences when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    setSyncError(null);

    void loadPreferencesRemote(uid)
      .then((remotePrefs) => {
        if (remotePrefs) {
          setPrefs({
            theme: remotePrefs.theme,
            viewMode: remotePrefs.viewMode,
            defaultFont: remotePrefs.defaultFont,
            defaultColor: remotePrefs.defaultColor,
          });
        }
      })
      .catch(() => {
        // Keep local preferences gracefully
      });

    const unsubscribe = subscribeUserNotes(
      uid,
      (remoteNotes) => {
        remoteNotes.forEach((n) => createdRemoteIdsRef.current.add(n.id));
        const localNotes = loadLocalNotes();
        const remoteIds = new Set(remoteNotes.map((n) => n.id));
        const localOnly = localNotes.filter((n) => !remoteIds.has(n.id));
        setNotes((current) => mergeNotes(current, remoteNotes));
        if (localOnly.length && navigator.onLine) {
          void (async () => {
            for (const localNote of localOnly) {
              try {
                await createNoteRemote(uid, { ...localNote, ownerId: uid });
                createdRemoteIdsRef.current.add(localNote.id);
              } catch {
                setSyncError('النوتة محفوظة على الجهاز، وسيُعاد رفعها عند اتصال الإنترنت.');
              }
            }
          })();
        }
      },
      (err) => {
        setSyncError(
          err.message.includes('Quota exceeded')
            ? 'تم تجاوز الحد اليومي المجاني لقاعدة البيانات.'
            : 'تعذر مزامنة الملاحظات الآن.'
        );
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  // Retry pending local changes automatically on startup and when connectivity returns.
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const retryPendingNotes = async () => {
      if (!navigator.onLine) return;
      try {
        const localNotes = loadLocalNotes();
        const remoteNotes = await fetchUserNotesRemote(user.uid);
        const remoteById = new Map(remoteNotes.map((note) => [note.id, note]));
        for (const localNote of localNotes) {
          if (!active) return;
          const remoteNote = remoteById.get(localNote.id);
          if (!remoteNote) {
            await createNoteRemote(user.uid, { ...localNote, ownerId: user.uid });
          } else if (localNote.updatedAtMs > remoteNote.updatedAtMs + 1500) {
            await updateNoteContentRemote(user.uid, { ...localNote, ownerId: user.uid });
          }
          createdRemoteIdsRef.current.add(localNote.id);
        }
        if (!active) return;
        const latestRemote = await fetchUserNotesRemote(user.uid);
        const merged = mergeNotes(loadLocalNotes(), latestRemote);
        setNotes(merged);
        saveLocalNotes(merged);
        setSyncError(null);
        setSaveStatus('saved');
      } catch {
        if (active) setSyncError('النوتات محفوظة على الجهاز، وسيُعاد رفعها عند عودة الاتصال.');
      }
    };
    const onOnline = () => { void retryPendingNotes(); };
    window.addEventListener('online', onOnline);
    void retryPendingNotes();
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
    };
  }, [authReady, user]);

  // Keep a durable device copy even while signed in or temporarily offline.
  useEffect(() => {
    if (!authReady) return;
    saveLocalNotes(notes);
  }, [authReady, notes]);

  const updatePrefs = (patch: Partial<Omit<UserPreferences, 'ownerId'>>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      if (user) {
        void savePreferencesRemote(user.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured) { setAuthError('الحفظ المحلي يعمل على هذا الجهاز. لتفعيل المزامنة بين الأجهزة، أضف إعدادات Firebase الخاصة بك أولاً.'); return; }
    setAuthError(null);
    setAccountMenuOpen(false);
    try {
      if (Capacitor.isNativePlatform()) {
        const nativeResult = await FirebaseAuthentication.signInWithGoogle();
        const idToken = nativeResult.credential?.idToken;
        if (!idToken) throw new Error('Google sign-in did not return an ID token');
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch {
      setAuthError('لم يكتمل تسجيل الدخول. حاول مرة أخرى.');
    }
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setActiveNoteId(null);
    createdRemoteIdsRef.current.clear();
    if (Capacitor.isNativePlatform()) {
      await FirebaseAuthentication.signOut();
    }
    await signOut(auth);
  };

  const compareVersions = (left: string, right: string) => {
    const a = left.split('.').map((part) => Number(part) || 0);
    const b = right.split('.').map((part) => Number(part) || 0);
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
      const difference = (a[i] || 0) - (b[i] || 0);
      if (difference !== 0) return difference;
    }
    return 0;
  };

  const checkForUpdates = async () => {
    setUpdateStatus('checking');
    setLatestVersion('');
    setUpdateUrl('');
    try {
      const response = await fetch(LATEST_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) throw new Error('تعذر الوصول إلى خادم التحديثات');
      const release = await response.json();
      const version = String(release.tag_name || '').replace(/^v/, '');
      const apk = Array.isArray(release.assets)
        ? release.assets.find((asset: { name?: string }) => asset.name === 'My-Workbook.apk')
        : null;
      if (!version || !apk?.browser_download_url) {
        throw new Error('ملف التحديث غير جاهز');
      }
      setLatestVersion(version);
      setUpdateUrl(apk.browser_download_url);
      const hasUpdate = compareVersions(version, APP_VERSION) > 0;
      setUpdateStatus(hasUpdate ? 'available' : 'current');
      setShowUpdateModal(hasUpdate);
    } catch {
      setUpdateStatus('error');
    }
  };

  // Automatically check for a newer APK after the launch screen has finished.
  useEffect(() => {
    if (!showSplash && authReady) void checkForUpdates();
  }, [showSplash, authReady]);

  const downloadUpdate = async () => {
    if (!updateUrl) return;
    setAccountMenuOpen(false);
    if (Capacitor.isNativePlatform()) {
      try {
        const result = await ApkInstaller.downloadAndInstall({
          url: updateUrl,
          fileName: 'My-Workbook-update.apk',
        });
        if (result.permissionRequired) {
          window.alert('فعّل السماح بتثبيت التطبيقات من هذا المصدر في الإعدادات، ثم ارجع واضغط «تنزيل وتثبيت التحديث» مرة أخرى.');
          setUpdateStatus('available');
          return;
        }
        setUpdateStatus('downloading');
      } catch {
        setUpdateStatus('error');
      }
    } else {
      window.open(updateUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleCloudSync = async () => {
    if (!user) {
      await handleGoogleSignIn();
      return;
    }
    if (manualSyncing) return;
    setManualSyncing(true);
    setSyncError(null);
    try {
      const remoteNotes = await fetchUserNotesRemote(user.uid);
      remoteNotes.forEach((note) => createdRemoteIdsRef.current.add(note.id));
      const localNotes = loadLocalNotes();
      const remoteIds = new Set(remoteNotes.map((note) => note.id));
      const localOnly = localNotes.filter((note) => !remoteIds.has(note.id));
      for (const note of localOnly) {
        await createNoteRemote(user.uid, { ...note, ownerId: user.uid });
        createdRemoteIdsRef.current.add(note.id);
      }
      const merged = mergeNotes(localNotes, await fetchUserNotesRemote(user.uid));
      setNotes(merged);
      saveLocalNotes(merged);
      setSaveStatus('saved');
      showCloudSaveToast();
    } catch {
      setSyncError('تعذرت المزامنة الآن. تحقق من الإنترنت وحاول مرة أخرى.');
    } finally {
      setManualSyncing(false);
    }
  };


  const handleBackupData = async () => {
    if (driveBackupBusy) return;
    const allNotes = mergeNotes(loadLocalNotes(), notes);
    const payload = {
      app: 'My Workbook',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      account: user?.email ?? null,
      notes: allNotes,
      preferences: prefs,
    };
    const json = JSON.stringify(payload, null, 2);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `My Workbook Backup ${stamp}.json`;
    setAccountMenuOpen(false);
    if (Capacitor.isNativePlatform()) {
      setDriveBackupBusy(true);
      try {
        await DriveBackup.authorizeAndUploadBackup({ json, fileName });
        window.alert('تم حفظ النسخة الاحتياطية بنجاح في Google Drive.');
      } catch (error) {
        const message = String((error as { message?: string })?.message ?? '');
        window.alert(message.toLowerCase().includes('cancel') || message.includes('رفض')
          ? 'لم يتم منح إذن Google Drive، ولم يتم رفع أي ملف.'
          : 'تعذر حفظ النسخة في Google Drive. تأكد من الإنترنت ومن تفعيل Google Drive API ثم حاول مرة أخرى.');
      } finally {
        setDriveBackupBusy(false);
      }
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRestoreData = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const imported = Array.isArray(parsed) ? parsed : parsed.notes;
      if (!Array.isArray(imported) || !imported.every((n) =>
        n && typeof n.id === 'string' && typeof n.title === 'string' &&
        typeof n.contentHtml === 'string' && Array.isArray(n.tables) && Array.isArray(n.checklists)
      )) throw new Error('invalid backup');
      const byId = new Map(notes.map((n) => [n.id, n]));
      imported.forEach((n: NoteItem) => byId.set(n.id, { ...n, ownerId: user?.uid ?? 'local' }));
      const restored = Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      setNotes(restored);
      if (user) {
        for (const note of imported as NoteItem[]) {
          const safeNote = { ...note, ownerId: user.uid };
          if (createdRemoteIdsRef.current.has(note.id)) await updateNoteContentRemote(user.uid, safeNote);
          else {
            await createNoteRemote(user.uid, safeNote);
            createdRemoteIdsRef.current.add(note.id);
          }
        }
      }
      setSyncError(null);
      setAccountMenuOpen(false);
      window.alert('تم استيراد النسخة الاحتياطية ودمجها مع ملاحظاتك.');
    } catch {
      window.alert('ملف النسخة الاحتياطية غير صالح أو تعذرت استعادته.');
    }
  };

  const handleMigrateLocalNotes = async () => {
    if (!user || pendingLocalNotes.length === 0) return;
    setMigrating(true);
    setSyncError(null);
    try {
      // Local storage may contain notes that already exist in Firestore.
      // Check cloud documents first so we never try to create an existing note.
      const remoteNotes = await fetchUserNotesRemote(user.uid);
      const remoteById = new Map(remoteNotes.map((note) => [note.id, note]));
      for (const localNote of pendingLocalNotes) {
        const remoteNote = remoteById.get(localNote.id);
        if (!remoteNote) {
          await createNoteRemote(user.uid, { ...localNote, ownerId: user.uid });
        } else if (localNote.updatedAtMs > remoteNote.updatedAtMs + 1500) {
          await updateNoteContentRemote(user.uid, { ...localNote, ownerId: user.uid });
        }
        createdRemoteIdsRef.current.add(localNote.id);
      }
      const latestRemote = await fetchUserNotesRemote(user.uid);
      const merged = mergeNotes(loadLocalNotes(), latestRemote);
      setNotes(merged);
      saveLocalNotes(merged);
      setPendingLocalNotes([]);
      setSyncError(null);
      setSaveStatus('saved');
      showCloudSaveToast();
    } catch (error) {
      const code = String((error as { code?: string })?.code ?? 'unknown');
      setSyncError(
        code === 'permission-denied'
          ? 'فايربيز رفضت رفع ملاحظة (permission-denied). راجع صلاحية الحساب وقواعد Firestore. ملاحظاتك ما زالت محفوظة على الجهاز.'
          : 'تعذر نقل الملاحظات للسحابة (' + code + '). ملاحظاتك ما زالت محفوظة على الجهاز.'
      );
    } finally {
      setMigrating(false);
    }
  };

  const createNewNote = (withTable: boolean) => {
    setFabOpen(false);
    const now = Date.now();
    const id = generateSafeId('note');
    const newNote: NoteItem = {
      id,
      ownerId: user?.uid ?? 'local',
      title: '',
      contentHtml: '',
      plainText: '',
      color: prefs.defaultColor,
      textColor: 'ink',
      fontFamily: prefs.defaultFont,
      fontSize: 'base',
      textAlign: 'right',
      paperStyle: 'ruled',
      coverStyle: 'sea',
      category: '',
      isPinned: false,
      isArchived: false,
      hasTable: withTable,
      tables: withTable ? [createDefaultTable('teal')] : [],
      checklists: [],
      createdAtMs: now,
      updatedAtMs: now,
    };

    saveLocalNotes([newNote, ...notes.filter((note) => note.id !== id)]);
    setNotes((prev) => [newNote, ...prev.filter((note) => note.id !== id)]);
    setActiveNoteId(id);

    if (user) {
      setSaveStatus('saving');
      void createNoteRemote(user.uid, newNote)
        .then(() => {
          createdRemoteIdsRef.current.add(id);
          setSaveStatus('saved');
          showCloudSaveToast();
        })
        .catch(() => {
          setSyncError('تعذر إنشاء الملاحظة على السحابة.');
        });
    } else {
      setSaveStatus('local');
    }
  };

  const persistNoteUpdate = (updated: NoteItem) => {
    saveLocalNotes(mergeNotes(notes, [updated]));
    setNotes((prev) =>
      prev
        .map((n) => (n.id === updated.id ? updated : n))
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAtMs - a.updatedAtMs;
        })
    );

    if (user) {
      setSaveStatus('saving');
      const existsRemote = createdRemoteIdsRef.current.has(updated.id);
      const op = existsRemote
        ? updateNoteContentRemote(user.uid, updated)
        : createNoteRemote(user.uid, updated).then(() => {
            createdRemoteIdsRef.current.add(updated.id);
          });
      void op
        .then(() => {
          setSaveStatus('saved');
          showCloudSaveToast();
        })
        .catch(() => setSyncError('تعذر حفظ التعديلات على السحابة.'));
    } else {
      setSaveStatus('local');
    }
  };

  const handleTogglePin = (target: NoteItem) => {
    const nextPinned = !target.isPinned;
    setNotes((prev) =>
      prev
        .map((n) =>
          n.id === target.id
            ? { ...n, isPinned: nextPinned, updatedAtMs: Date.now() }
            : n
        )
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAtMs - a.updatedAtMs;
        })
    );

    if (user && createdRemoteIdsRef.current.has(target.id)) {
      void toggleNotePinRemote(user.uid, target.id, nextPinned).catch(() =>
        setSyncError('تعذر تحديث حالة التثبيت.')
      );
    }
  };

  const handleToggleArchive = (target: NoteItem) => {
    const nextArchived = !target.isArchived;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === target.id
          ? {
              ...n,
              isArchived: nextArchived,
              isPinned: false,
              updatedAtMs: Date.now(),
            }
          : n
      )
    );
    if (activeNoteId === target.id) {
      setActiveNoteId(null);
    }

    if (user && createdRemoteIdsRef.current.has(target.id)) {
      void toggleNoteArchiveRemote(user.uid, target.id, nextArchived).catch(() =>
        setSyncError('تعذر أرشفة النوتة.')
      );
    }
  };

  const handleDuplicate = (target: NoteItem) => {
    const now = Date.now();
    const id = generateSafeId('note');
    const copy: NoteItem = {
      ...target,
      id,
      ownerId: user?.uid ?? 'local',
      title: target.title ? `${target.title} (نسخة)` : 'نسخة',
      isPinned: false,
      createdAtMs: now,
      updatedAtMs: now,
      tables: target.tables.map((t) => ({
        ...t,
        id: generateSafeId('tbl'),
        rows: t.rows.map((r) => ({ ...r, id: generateSafeId('row') })),
      })),
      checklists: target.checklists.map((c) => ({ ...c, id: generateSafeId('chk') })),
    };

    setNotes((prev) => [copy, ...prev]);
    setActiveNoteId(id);

    if (user) {
      setSaveStatus('saving');
      void createNoteRemote(user.uid, copy)
        .then(() => {
          createdRemoteIdsRef.current.add(id);
          setSaveStatus('saved');
          showCloudSaveToast();
        })
        .catch(() => setSyncError('تعذر نسخ النوتة.'));
    }
  };

  const confirmDelete = (noteId: string) => {
    setDeleteTargetId(null);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (activeNoteId === noteId) {
      setActiveNoteId(null);
    }
    if (user && createdRemoteIdsRef.current.has(noteId)) {
      createdRemoteIdsRef.current.delete(noteId);
      void deleteNoteRemote(user.uid, noteId).catch(() =>
        setSyncError('تعذر حذف النوتة من السحابة.')
      );
    }
  };

  const isEmptyNote = (n: NoteItem) =>
    !n.title.trim() &&
    !n.plainText.trim() &&
    n.checklists.length === 0 &&
    (n.tables.length === 0 ||
      n.tables.every(
        (t) => t.rows.every((r) => !r.job.trim() && !r.count.trim())
      ));

  const handleCloseEditor = (latest: NoteItem) => {
    setActiveNoteId(null);
    if (isEmptyNote(latest) && !latest.hasTable) {
      confirmDelete(latest.id);
      return;
    }
    persistNoteUpdate(latest);
  };

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? null,
    [notes, activeNoteId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === 'archived') {
        if (!n.isArchived) return false;
      } else {
        if (n.isArchived) return false;
        if (filter === 'pinned' && !n.isPinned) return false;
        if (filter === 'tables' && !n.hasTable) return false;
      }
      if (colorFilter !== 'all' && n.color !== colorFilter) return false;
      if (!q) return true;
      const inTitle = n.title.toLowerCase().includes(q);
      const inText = n.plainText.toLowerCase().includes(q);
      const inCat = n.category.toLowerCase().includes(q);
      const inTable = n.tables.some(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.rows.some((r) => r.job.toLowerCase().includes(q))
      );
      return inTitle || inText || inCat || inTable;
    });
  }, [notes, filter, colorFilter, searchQuery]);

  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.isArchived);
    return {
      all: active.length,
      pinned: active.filter((n) => n.isPinned).length,
      tables: active.filter((n) => n.hasTable).length,
      archived: notes.filter((n) => n.isArchived).length,
    };
  }, [notes]);

  if (showSplash || !authReady) {
    return (
      <div dir="rtl" className="workbook-splash min-h-[100dvh] flex flex-col items-center justify-center overflow-hidden px-6 text-center">
        <div className="splash-orbit splash-orbit-one" />
        <div className="splash-orbit splash-orbit-two" />
        <div className="relative z-10 flex flex-col items-center">
          <div className="splash-logo-wrap">
            <img src={APP_ICON_PATH} alt="شعار My Workbook" className="w-full h-full object-contain" />
          </div>
          <div className="mt-7 text-3xl font-black tracking-tight text-emerald-950">My Workbook</div>
          <div className="mt-2 text-sm font-semibold text-emerald-800/75">نظّم شغلك… وخلي يومك أسهل</div>
          <div className="mt-12 splash-loader" aria-label="جاري تحميل التطبيق"><span /></div>
          <div className="mt-4 text-sm font-bold text-emerald-900/75">جاري تجهيز دفتر شغلك...</div>
        </div>
        <div className="absolute bottom-8 z-10 text-[11px] font-bold tracking-[.22em] text-emerald-900/55">MATRIX GAMES</div>
      </div>
    );
  }

  // Full-screen Android-style Editor View
  if (activeNote) {
    return (
      <>
        <NoteEditor
          note={activeNote}
          saveStatus={saveStatus}
          onSave={persistNoteUpdate}
          onTogglePin={handleTogglePin}
          onToggleArchive={handleToggleArchive}
          onDuplicate={handleDuplicate}
          onDelete={(id) => setDeleteTargetId(id)}
          onBack={handleCloseEditor}
          onShowSaveToast={showSaveToast}
        />
        <OfflineIndicator />
        {deleteTargetId && (
          <DeleteModal
            onCancel={() => setDeleteTargetId(null)}
            onConfirm={() => confirmDelete(deleteTargetId)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F1F5F3] via-[#F7F6F2] to-[#F7F6F2] dark:from-[#101A19] dark:via-[#121210] dark:to-[#121210] text-[#1B1B18] dark:text-[#F2F1EC] flex flex-col">
      {/* Compact Sticky Top App Bar (56px — stays well below 15% mobile cap) */}
      <header className="sticky top-0 z-30 h-14 border-b border-stone-200/80 dark:border-stone-800/80 bg-[#F7F6F2]/95 dark:bg-[#121210]/95 shadow-sm pt-safe">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setColorFilter('all');
              setSearchQuery('');
            }}
            className="flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-xl"
          >
            <div className="w-8 h-8 rounded-xl overflow-hidden bg-teal-700 flex items-center justify-center shrink-0">
              {!iconFailed ? (
                <img
                  src={APP_ICON_PATH}
                  alt="شعار My Workbook"
                  referrerPolicy="no-referrer"
                  onError={() => setIconFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Table2 className="w-4 h-4 text-white" />
              )}
            </div>
            <span className="text-lg font-extrabold tracking-tight text-stone-900 dark:text-white">
              My Workbook
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCalculatorDisplay('0');
              setCalculatorOpen(true);
            }}
            aria-label="فتح الآلة الحاسبة"
            title="الآلة الحاسبة"
            className="w-10 h-10 rounded-xl bg-teal-700 text-white inline-flex items-center justify-center shadow-sm hover:bg-teal-800 shrink-0"
          >
            <Calculator className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => void handleCloudSync()}
            disabled={manualSyncing}
            aria-label={user ? 'مزامنة الملاحظات مع السحابة' : 'تسجيل الدخول والمزامنة السحابية'}
            title={user ? (manualSyncing ? 'جاري المزامنة...' : 'مزامنة السحابة') : 'تسجيل الدخول والمزامنة'}
            className="relative w-10 h-10 rounded-xl border border-teal-700/15 dark:border-teal-400/20 bg-white/80 dark:bg-stone-900/70 text-teal-700 dark:text-teal-300 inline-flex items-center justify-center shadow-sm hover:bg-teal-50 dark:hover:bg-teal-950/50 disabled:opacity-60 shrink-0 transition-colors"
          >
            {user ? <Cloud className={`w-5 h-5 ${manualSyncing ? 'animate-pulse' : ''}`} /> : <CloudOff className="w-5 h-5" />}
            {user && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-900" />}
          </button>

          {/* Compact Utility Actions */}
          <div className="flex items-center gap-0.5 shrink-0 relative">
            <div className="hidden sm:block"><PWAInstallButton compact /></div>

            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-label="فتح القائمة الجانبية"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
            >
              <Menu className="w-6 h-6 text-stone-700 dark:text-stone-200" />
            </button>

            {accountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/40"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <aside
                  dir="rtl"
                  className="fixed right-0 top-0 bottom-0 z-50 w-80 max-w-[88vw] overflow-y-auto bg-white dark:bg-[#1C1C19] border-l border-stone-200 dark:border-stone-700 shadow-2xl p-4 pt-safe space-y-4 animate-in slide-in-from-right duration-200"
                  aria-label="القائمة الجانبية"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-stone-800">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl overflow-hidden bg-teal-700 flex items-center justify-center">
                        {!iconFailed ? (
                          <img src={APP_ICON_PATH} alt="My Workbook" className="w-full h-full object-cover" />
                        ) : (
                          <Table2 className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <div className="font-extrabold text-stone-900 dark:text-white">My Workbook</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAccountMenuOpen(false)}
                      aria-label="إغلاق القائمة"
                      className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
                    className="w-full min-h-[44px] px-3 flex items-center justify-between gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      {prefs.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                      <span>{prefs.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
                    </span>
                    <span className="text-xs text-stone-500 dark:text-stone-400">{prefs.theme === 'dark' ? 'مفعّل' : 'متاح'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void Browser.open({ url: 'https://matrix-games-world.github.io/my-work-book/#rating' });
                    }}
                    className="w-full min-h-[44px] px-3 flex items-center gap-2 rounded-xl text-sm font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors"
                  >
                    <Star className="w-4 h-4 fill-current" />
                    <span>قيّم التطبيق واكتب تعليقك</span>
                  </button>
                  <div className="rounded-2xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/20 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-stone-800 dark:text-stone-100">
                      <Mic className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <span>محرك المايك الأوفلاين</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-stone-600 dark:text-stone-300">
                        {offlineModelStatus === 'checking' ? 'جاري فحص المحرك...' :
                         offlineModelStatus === 'ready' ? 'ملف المحرك مُحمّل على الجهاز' :
                         offlineModelStatus === 'downloading' ? `جاري تحميل المحرك... ${offlineModelProgress}%` :
                         offlineModelStatus === 'error' ? 'تعذر فحص أو تحميل المحرك' :
                         !Capacitor.isNativePlatform() ? 'تنزيل المحرك متاح داخل تطبيق Android' : 'المحرك غير مُحمّل'}
                      </span>
                      {offlineModelStatus === 'ready' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleDownloadOfflineModel()}
                          disabled={!Capacitor.isNativePlatform() || offlineModelStatus === 'checking' || offlineModelStatus === 'downloading'}
                          className="min-h-[36px] px-3 rounded-lg bg-teal-700 text-white text-xs font-bold disabled:opacity-50 shrink-0"
                        >
                          {offlineModelStatus === 'downloading' ? 'تحميل...' : offlineModelStatus === 'checking' ? 'فحص...' : 'تحميل المحرك'}
                        </button>
                      )}
                    </div>
                    {offlineModelStatus === 'downloading' && (
                      <div className="h-1.5 rounded-full bg-teal-100 dark:bg-teal-900 overflow-hidden">
                        <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${offlineModelProgress}%` }} />
                      </div>
                    )}
                    <p className="text-[10px] leading-5 text-stone-500 dark:text-stone-400">تنزيل اختياري لمرة واحدة، ولا يدخل ضمن حجم ملف تثبيت التطبيق.</p>
                  </div>
                  <div className="space-y-1 border-b border-stone-200 dark:border-stone-800 pb-3">
                    <button type="button" onClick={() => void handleBackupData()} disabled={driveBackupBusy} className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60">
                      <Download className="w-5 h-5 text-teal-700 dark:text-teal-400" /><span>{driveBackupBusy ? 'جاري رفع النسخة إلى Google Drive...' : 'نسخة احتياطية إلى Google Drive'}</span>
                    </button>
                    <label className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
                      <FileUp className="w-5 h-5 text-teal-700 dark:text-teal-400" /><span>استعادة نسخة احتياطية</span>
                      <input type="file" accept=".json,application/json" className="hidden" onChange={(event) => { void handleRestoreData(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                    </label>
                    <button type="button" onClick={() => { setFoldersOpen(true); setAccountMenuOpen(false); }} className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800">
                      <Folder className="w-5 h-5 text-amber-600" /><span>المجلدات وتصنيفات الشغل</span>
                    </button>
                    <button type="button" onClick={() => { setFabOpen(true); setAccountMenuOpen(false); }} className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800">
                      <FilePlus2 className="w-5 h-5 text-teal-700 dark:text-teal-400" /><span>اختصارات إنشاء نوتة أو جدول</span>
                    </button>
                    <button type="button" onClick={() => { setCalculatorDisplay('0'); setCalculatorOpen(true); setAccountMenuOpen(false); }} className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800">
                      <Calculator className="w-5 h-5 text-teal-700 dark:text-teal-400" /><span>الآلة الحاسبة</span>
                    </button>
                    <button type="button" onClick={() => { setHelpOpen(true); setAccountMenuOpen(false); }} className="w-full min-h-[46px] px-3 flex items-center gap-3 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800">
                      <HelpCircle className="w-5 h-5 text-stone-500" /><span>مساعدة واستخدام التطبيق</span>
                    </button>
                  </div>
                  <div className="space-y-1 border-b border-stone-200 dark:border-stone-800 pb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen((prev) => !prev);
                        setAccountMenuOpen(false);
                      }}
                      className="w-full min-h-[44px] px-3 flex items-center gap-2 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Search className="w-4 h-4" />
                      <span>البحث في الملاحظات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updatePrefs({ viewMode: prefs.viewMode === 'grid' ? 'list' : 'grid' });
                        setAccountMenuOpen(false);
                      }}
                      className="w-full min-h-[44px] px-3 flex items-center gap-2 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      {prefs.viewMode === 'grid' ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                      <span>{prefs.viewMode === 'grid' ? 'عرض كقائمة' : 'عرض كشبكة'}</span>
                    </button>
                  </div>
                  <div className="space-y-2 border-b border-stone-200 dark:border-stone-800 pb-3">
                    <button
                      type="button"
                      onClick={() => void checkForUpdates()}
                      disabled={updateStatus === 'checking' || updateStatus === 'downloading' || updateStatus === 'installing'}
                      className="w-full min-h-[42px] px-3 flex items-center gap-2 rounded-xl text-sm font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60 transition-colors"
                    >
                      <RefreshCw className={`w-4 h-4 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} />
                      <span>{updateStatus === 'checking' ? 'جاري البحث عن تحديث...' : updateStatus === 'downloading' ? 'جاري تنزيل التحديث...' : updateStatus === 'installing' ? 'جاري فتح التثبيت...' : 'تحديث التطبيق'}</span>
                    </button>
                    {updateStatus === 'current' && (
                      <p className="px-3 text-xs text-teal-700 dark:text-teal-400">أنت تستخدم أحدث إصدار ({APP_VERSION}).</p>
                    )}
                    {updateStatus === 'available' && (
                      <div className="px-3 space-y-2">
                        <p className="text-xs text-teal-700 dark:text-teal-400">يتوفر إصدار جديد: {latestVersion}</p>
                        <button
                          type="button"
                          onClick={() => void downloadUpdate()}
                          className="w-full min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4" />
                          <span>تنزيل وتثبيت التحديث</span>
                        </button>
                        <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">سيتم تنزيل التحديث داخل التطبيق، ثم يطلب منك أندرويد تأكيد التثبيت. لن تُحذف ملاحظاتك المحفوظة على السحابة.</p>
                      </div>
                    )}
                    {updateStatus === 'error' && (
                      <p className="px-3 text-xs text-rose-600 dark:text-rose-400">تعذر التحقق الآن. تأكد من الإنترنت وحاول مرة أخرى.</p>
                    )}
                  </div>
                  {user ? (
                    <>
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold text-stone-900 dark:text-white truncate">
                          {user.displayName || 'مستخدم My Workbook'}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {user.email}
                        </div>
                        <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 pt-1">
                          المزامنة السحابية مفعّلة
                        </div>
                      </div>
                      <div className="border-t border-stone-200 dark:border-stone-800 pt-2">
                        <button
                          type="button"
                          onClick={() => void handleSignOut()}
                          className="w-full min-h-[42px] px-3 flex items-center justify-center gap-2 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>تسجيل الخروج</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-stone-900 dark:text-white">
                          الحفظ على الجهاز فقط
                        </div>
                        <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                          الملاحظات محفوظة على هذا الجهاز. يمكن تفعيل المزامنة بين الأجهزة لاحقاً بإعداد Firebase الخاص بك.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleGoogleSignIn()}
                        className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
                      >
                        {isFirebaseConfigured ? 'تسجيل الدخول بحساب Google' : 'المزامنة غير مفعّلة'}
                      </button>
                    </>
                  )}
                  <div className="mt-4 pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-stone-500 dark:text-stone-400">الإصدار الحالي</span>
                    <span dir="ltr" className="font-extrabold tabular-nums text-teal-700 dark:text-teal-400">v{APP_VERSION}</span>
                  </div>
                </aside>
              </>
            )}
          </div>
        </div>
      </header>

      {foldersOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" onClick={() => setFoldersOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="مجلدات النوتات" className="w-full max-w-sm rounded-3xl bg-white dark:bg-stone-900 shadow-2xl p-5 space-y-3" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">مجلدات النوتات</h2><button type="button" onClick={() => setFoldersOpen(false)} aria-label="إغلاق" className="w-9 h-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"><X className="w-5 h-5 mx-auto" /></button></div>
            <button type="button" onClick={() => { setSearchQuery(''); setFilter('all'); setFoldersOpen(false); }} className="w-full min-h-[42px] rounded-xl text-right px-3 hover:bg-stone-100 dark:hover:bg-stone-800">كل النوتات ({notes.filter(n => !n.isArchived).length})</button>
            {Array.from(new Set(notes.filter(n => !n.isArchived && n.category.trim()).map(n => n.category.trim()))).sort().map(folder => (
              <button key={folder} type="button" onClick={() => { setSearchQuery(folder); setFilter('all'); setFoldersOpen(false); }} className="w-full min-h-[42px] rounded-xl text-right px-3 flex items-center gap-2 hover:bg-stone-100 dark:hover:bg-stone-800"><Folder className="w-4 h-4 text-amber-600" />{folder}<span className="mr-auto text-xs text-stone-500">{notes.filter(n => !n.isArchived && n.category.trim() === folder).length}</span></button>
            ))}
            <p className="text-xs text-stone-500">المجلدات هنا مبنية على خانة التصنيف داخل كل نوتة.</p>
          </section>
        </div>
      )}
      {helpOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" onClick={() => setHelpOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="مساعدة My Workbook" className="w-full max-w-sm rounded-3xl bg-white dark:bg-stone-900 shadow-2xl p-5 space-y-3" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">مساعدة My Workbook</h2><button type="button" onClick={() => setHelpOpen(false)} aria-label="إغلاق" className="w-9 h-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"><X className="w-5 h-5 mx-auto" /></button></div>
            <p className="text-sm leading-7 text-stone-600 dark:text-stone-300">اضغط + لإنشاء نوتة أو جدول. افتح النوتة لتغيير الخط واللون ونوع الورق. استخدم زر السحابة لمزامنة بيانات حسابك، والنسخ الاحتياطي لحفظ ملف على جهازك.</p>
            <button type="button" onClick={() => { setHelpOpen(false); void Browser.open({ url: 'https://matrix-games-world.github.io/my-work-book/' }); }} className="w-full min-h-[44px] rounded-xl bg-teal-700 text-white font-bold">فتح موقع My Workbook</button>
          </section>
        </div>
      )}
      {calculatorOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4" onClick={() => setCalculatorOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="الآلة الحاسبة"
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-stone-900 shadow-2xl p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">الآلة الحاسبة</h2>
              <button type="button" onClick={() => setCalculatorOpen(false)} aria-label="إغلاق الآلة الحاسبة" className="w-9 h-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div dir="ltr" className="rounded-2xl bg-stone-100 dark:bg-stone-800 px-4 py-5 mb-3 text-right text-3xl font-bold tabular-nums overflow-x-auto text-stone-900 dark:text-white">
              {calculatorDisplay}
            </div>
            <div dir="ltr" className="grid grid-cols-4 gap-2">
              {['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCalculatorDisplay((current) => {
                      if (key === 'C') return '0';
                      if (key === '⌫') return current.length > 1 ? current.slice(0, -1) : '0';
                      if (key === '±') return String(-(Number(current) || 0));
                      if (key === '=') {
                        try {
                          const tokens = current.match(/(?:^|[+−×÷])\s*-?\d*\.?\d+/g);
                          if (!tokens) return current;
                          const normalized = current.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
                          const parts = normalized.match(/\d*\.?\d+|[+*/-]/g) || [];
                          let total = Number(parts[0]);
                          for (let i = 1; i < parts.length; i += 2) {
                            const n = Number(parts[i + 1]);
                            if (parts[i] === '+') total += n;
                            else if (parts[i] === '-') total -= n;
                            else if (parts[i] === '*') total *= n;
                            else if (parts[i] === '/') total = n === 0 ? NaN : total / n;
                          }
                          return Number.isFinite(total) ? String(Number(total.toFixed(8))) : 'خطأ';
                        } catch { return 'خطأ'; }
                      }
                      if (key === '%') return String((Number(current) || 0) / 100);
                      if (['÷', '×', '−', '+'].includes(key)) {
                        if (current === '0' && key !== '−') return current;
                        return /[+−×÷]$/.test(current) ? current.slice(0, -1) + key : current + key;
                      }
                      if (key === '.') {
                        const last = current.split(/[+−×÷]/).pop() || '';
                        if (last.includes('.')) return current;
                      }
                      if (current === '0' && /\d/.test(key)) return key;
                      if (current === 'خطأ') return /\d/.test(key) ? key : '0';
                      return current + key;
                    });
                  }}
                  className={`min-h-14 rounded-2xl text-lg font-bold transition-colors ${['÷', '×', '−', '+', '='].includes(key) ? 'bg-teal-700 text-white hover:bg-teal-800' : ['C', '⌫', '%'].includes(key) ? 'bg-stone-200 dark:bg-stone-700 text-stone-900 dark:text-white' : 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-white hover:bg-stone-200 dark:hover:bg-stone-700'}`}
                >
                  {key}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Subtle MATRIX background watermark */}
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none select-none flex items-center justify-center overflow-hidden">
        <span className="text-[clamp(4rem,18vw,12rem)] font-black tracking-[0.18em] text-stone-300/35 dark:text-stone-400/10">MATRIX</span>
      </div>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 pb-28 space-y-5">
        {/* Notifications (error or migration offer) */}
        {(authError || syncError) && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-rose-800 dark:text-rose-200">
            <span>{authError || syncError}</span>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setSyncError(null);
              }}
              aria-label="إخفاء"
              className="shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {user && pendingLocalNotes.length > 0 && (
          <div className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/80 dark:bg-teal-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-teal-900 dark:text-teal-100">
              لديك {pendingLocalNotes.length} ملاحظات محفوظة محلياً — هل تريد نقلها لحسابك؟
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={migrating}
                onClick={() => void handleMigrateLocalNotes()}
                className="min-h-[38px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold disabled:opacity-50"
              >
                {migrating ? 'جاري النقل...' : 'نقل للسحابة'}
              </button>
              <button
                type="button"
                onClick={() => setPendingLocalNotes([])}
                className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-black/5 dark:hover:bg-white/10"
              >
                لاحقاً
              </button>
            </div>
          </div>
        )}

        {/* Inline Expandable Search */}
        {(searchOpen || searchQuery) && (
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في العنوان، النص، أو أسماء الشغل..."
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1C19] pr-10 pl-10 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 absolute left-1.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Interactive Filter Tabs & Color Filter Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div
            role="tablist"
            aria-label="تصفية الملاحظات"
            className="flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-[#1C1C19] overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'all', label: 'الكل', count: counts.all },
                { id: 'pinned', label: 'المثبتة', count: counts.pinned },
                { id: 'tables', label: 'جداول', count: counts.tables },
                { id: 'archived', label: 'الأرشيف', count: counts.archived },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'bg-white dark:bg-stone-800 text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span className="tabular-nums opacity-70">{tab.count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            {/* Compact Color Filter Dots */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => setColorFilter('all')}
                aria-label="كل الألوان"
                className={`min-h-[28px] px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  colorFilter === 'all'
                    ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                    : 'text-stone-500 hover:text-stone-900 dark:text-stone-400'
                }`}
              >
                كل الألوان
              </button>
              {NOTE_COLORS.slice(0, 7).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`تصفية بلون ${c.label}`}
                  title={c.label}
                  onClick={() =>
                    setColorFilter((prev) => (prev === c.id ? 'all' : c.id))
                  }
                  className={`w-6 h-6 rounded-full border transition-transform shrink-0 ${
                    colorFilter === c.id
                      ? 'ring-2 ring-teal-700 dark:ring-teal-400 scale-110 border-white dark:border-stone-900'
                      : 'border-stone-300 dark:border-stone-600'
                  }`}
                  style={{ backgroundColor: c.swatchHex }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Desktop quick action strip + PWA install prompt */}
        {!user && notes.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#1C1C19] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-stone-600 dark:text-stone-300">
              <Cloud className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>ابدأ فوراً على جهازك، أو سجّل الدخول لحفظ ملاحظاتك على السحابة.</span>
            </div>
            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="min-h-[40px] px-4 rounded-xl border border-teal-700/40 dark:border-teal-400/40 text-teal-800 dark:text-teal-300 text-xs font-bold hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors whitespace-nowrap"
              >
                {isFirebaseConfigured ? 'حفظ بحساب Google' : 'الحفظ المحلي مفعّل'}
              </button>
            </div>
          </div>
        )}

        {/* Notes Grid / List or Clean Empty State */}
        {filteredNotes.length === 0 ? (
          <div className="py-14 sm:py-20 flex flex-col items-center text-center gap-5 px-4">
            <div className="w-20 h-20 rounded-3xl overflow-hidden bg-teal-700 flex items-center justify-center shadow-sm">
              {!iconFailed ? (
                <img
                  src={APP_ICON_PATH}
                  alt="تطبيق My Workbook"
                  referrerPolicy="no-referrer"
                  onError={() => setIconFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Table2 className="w-9 h-9 text-white" />
              )}
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h2 className="text-xl font-bold text-stone-900 dark:text-white">
                {searchQuery || colorFilter !== 'all'
                  ? 'لا توجد نتائج مطابقة'
                  : filter === 'archived'
                  ? 'الأرشيف فارغ'
                  : 'مفكرتك جاهزة للكتابة'}
              </h2>
              <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
                {searchQuery || colorFilter !== 'all'
                  ? 'جرّب تغيير كلمات البحث أو اختيار لون آخر.'
                  : 'اكتب ملاحظتك بخطوط وألوان متنوعة، أو افتح جدولاً مربعاً منظماً للشغل والعدد.'}
              </p>
            </div>

            {filter !== 'archived' && !searchQuery && colorFilter === 'all' && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => createNewNote(false)}
                  className="min-h-[48px] px-6 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>نوتة جديدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => createNewNote(true)}
                  className="min-h-[48px] px-6 rounded-2xl bg-white dark:bg-[#1C1C19] border border-stone-300 dark:border-stone-700 hover:border-teal-700 text-stone-900 dark:text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Table2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <span>جدول شغل وعدد</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            className={
              prefs.viewMode === 'list'
                ? 'flex flex-col gap-3 max-w-2xl mx-auto'
                : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-start'
            }
          >
            {filteredNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onOpen={(n) => setActiveNoteId(n.id)}
                onTogglePin={handleTogglePin}
                compact={prefs.viewMode === 'grid'}
              />
            ))}
          </div>
        )}
      </main>

      {/* Thumb-Zone Floating Action Button (Speed Dial: Note / Square Table) */}
      <div className="fixed bottom-5 left-5 sm:bottom-7 sm:left-7 z-40 flex flex-col items-start gap-2.5 pb-safe">
        {fabOpen && (
          <>
            <div
              className="fixed inset-0 -z-10 bg-black/25 dark:bg-black/50 backdrop-blur-[1px]"
              onClick={() => setFabOpen(false)}
            />
            <button
              type="button"
              onClick={() => createNewNote(true)}
              className="min-h-[46px] px-4 rounded-2xl bg-white dark:bg-[#1E1E1A] border border-stone-200 dark:border-stone-700 shadow-lg text-sm font-bold text-stone-900 dark:text-white inline-flex items-center gap-2.5 active:scale-95 transition-transform whitespace-nowrap"
            >
              <Table2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>جدول شغل وعدد</span>
            </button>
            <button
              type="button"
              onClick={() => createNewNote(false)}
              className="min-h-[46px] px-4 rounded-2xl bg-white dark:bg-[#1E1E1A] border border-stone-200 dark:border-stone-700 shadow-lg text-sm font-bold text-stone-900 dark:text-white inline-flex items-center gap-2.5 active:scale-95 transition-transform whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>نوتة جديدة</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((prev) => !prev)}
          aria-label={fabOpen ? 'إغلاق قائمة الإضافة' : 'إضافة نوتة أو جدول'}
          className="h-14 w-14 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white shadow-lg shadow-teal-900/20 inline-flex items-center justify-center active:scale-95 transition-all"
        >
          <Plus
            className={`w-6 h-6 transition-transform duration-200 ${
              fabOpen ? 'rotate-45' : ''
            }`}
          />
        </button>
      </div>

      <OfflineIndicator />

      {showUpdateModal && updateStatus === 'available' && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="update-dialog-title">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-[#1C1C19] p-6 shadow-2xl text-center space-y-4">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center">
              <Download className="h-8 w-8 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="space-y-1">
              <h2 id="update-dialog-title" className="text-xl font-black text-stone-900 dark:text-white">نزل تحديث جديد!</h2>
              <p className="text-sm text-stone-600 dark:text-stone-300">يتوفر إصدار جديد من My Workbook ({latestVersion}). حدّث التطبيق للاستفادة من التحسينات الجديدة.</p>
            </div>
            <button type="button" onClick={() => void downloadUpdate()} className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2">
              <Download className="h-4 w-4" />
              <span>تحديث الآن</span>
            </button>
            <button type="button" onClick={() => setShowUpdateModal(false)} className="w-full min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800">
              لاحقًا
            </button>
            <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">سيطلب منك أندرويد تأكيد تثبيت التحديث. ملاحظاتك المحفوظة لن تُحذف.</p>
          </div>
        </div>
      )}
      {deleteTargetId && (
        <DeleteModal
          onCancel={() => setDeleteTargetId(null)}
          onConfirm={() => confirmDelete(deleteTargetId)}
        />
      )}
    </div>
  );
}

function DeleteModal({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1C1C19] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
        <h3 className="text-base font-bold text-stone-900 dark:text-white">
          هل تريد حذف هذه النوتة؟
        </h3>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          سيتم حذف النوتة وما بداخلها من نصوص وجداول نهائياً.
        </p>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition-colors"
          >
            نعم، احذف
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
