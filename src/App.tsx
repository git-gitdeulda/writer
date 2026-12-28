import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Folder as FolderIcon,
  FolderPlus,
  FilePlus,
  PanelLeft,
  PanelRight,
  Sun,
  Moon,
  Trash2,
  Pencil,
  Check,
  Cloud,
  CloudOff,
  RefreshCw,
  LogIn,
  LogOut,
  Eye,
  AlignCenter,
  Download,
  BarChart2,
  PenLine,
} from 'lucide-react';
import { db, ensureDefaultData, generateTimestampFilename } from './db';
import { extractAutoTitle, formatTimestamp } from './utils/textStats';
import { buildSigilXhtmlDocument, downloadXhtmlFile } from './utils/sigilExport';
import { MarkdownEditor } from './components/MarkdownEditor';
import { StatsPane } from './components/StatsPane';
import { signInWithGoogle, signOutGoogle, isSignedIn } from './services/googleAuth';
import { pushSheetToDrive, syncWithDrive, trashDriveFile } from './services/driveSync';

type MobileTab = 'library' | 'editor' | 'stats';

export function App() {
  const [ready, setReady] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('inbox');
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<string>('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'syncing' | 'synced' | 'error'>('saved');
  const [signedIn, setSignedIn] = useState<boolean>(() => isSignedIn());

  // Layout & Theme state
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [typewriterMode, setTypewriterMode] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
  const [goalChars, setGoalChars] = useState(2000);
  const [fontOffset, setFontOffset] = useState<number>(() => {
    const saved = localStorage.getItem('gitdeulda_font_offset');
    const parsed = saved ? Number(saved) : 0;
    return Number.isFinite(parsed) ? Math.min(5, Math.max(-2, parsed)) : 0;
  });
  const [mobileTab, setMobileTab] = useState<MobileTab>('editor');
  const [viewportStyle, setViewportStyle] = useState<{ height: number; top: number } | null>(null);

  // Inline rename state
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const saveTimerRef = useRef<number | null>(null);

  // Initialize DB & seed default data
  useEffect(() => {
    ensureDefaultData().then(async () => {
      const latest = await db.sheets.orderBy('updatedAt').reverse().first();
      if (latest) {
        setSelectedFolderId(latest.folderId);
        setSelectedSheetId(latest.id);
        setDraftContent(latest.content);
      }
      setReady(true);
    });
  }, []);

  // Persist font size offset
  useEffect(() => {
    localStorage.setItem('gitdeulda_font_offset', String(fontOffset));
  }, [fontOffset]);

  // Sync dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Keep root shell locked to visualViewport on tablets/mobile so keyboard accessory bars never push header off-screen
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const updateViewport = () => {
      if (window.innerWidth < 1024) {
        setViewportStyle({ height: vv.height, top: vv.offsetTop });
      } else {
        setViewportStyle(null);
      }
    };

    updateViewport();
    vv.addEventListener('resize', updateViewport);
    vv.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);

    return () => {
      vv.removeEventListener('resize', updateViewport);
      vv.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  const folders = useLiveQuery(() => db.folders.orderBy('createdAt').toArray(), []) ?? [];
  const sheets =
    useLiveQuery(
      () =>
        db.sheets
          .where('folderId')
          .equals(selectedFolderId)
          .reverse()
          .sortBy('updatedAt'),
      [selectedFolderId]
    ) ?? [];

  const handleSelectSheet = async (sheetId: string) => {
    const sheet = await db.sheets.get(sheetId);
    if (!sheet) return;
    setSelectedSheetId(sheet.id);
    setDraftContent(sheet.content);
    setMobileTab('editor');
  };

  const handleCreateSheet = async (targetFolderId = selectedFolderId) => {
    const now = Date.now();
    const id = crypto.randomUUID();
    const newSheet = {
      id,
      folderId: targetFolderId,
      filename: generateTimestampFilename(new Date(now)),
      content: '',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local' as const,
    };
    await db.sheets.add(newSheet);
    setSelectedFolderId(targetFolderId);
    setSelectedSheetId(id);
    setDraftContent('');
    setMobileTab('editor');
  };

  const handleCreateFolder = async () => {
    const name = window.prompt('새 폴더 이름을 입력하세요:');
    if (!name || !name.trim()) return;
    const now = Date.now();
    const id = crypto.randomUUID();
    await db.folders.add({
      id,
      name: name.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setSelectedFolderId(id);
  };

  const handleDeleteFolder = async (folderId: string, folderName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (folderId === 'inbox') return;
    if (!window.confirm(`"${folderName}" 폴더와 안의 모든 문서를 삭제할까요?`)) return;

    await db.sheets.where('folderId').equals(folderId).delete();
    await db.folders.delete(folderId);

    if (selectedFolderId === folderId) {
      setSelectedFolderId('inbox');
      const inboxFirst = await db.sheets
        .where('folderId')
        .equals('inbox')
        .reverse()
        .sortBy('updatedAt');
      if (inboxFirst.length > 0) {
        setSelectedSheetId(inboxFirst[0].id);
        setDraftContent(inboxFirst[0].content);
      } else {
        setSelectedSheetId(null);
        setDraftContent('');
      }
    }
  };

  const handleDeleteSheet = async (sheetId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = await db.sheets.get(sheetId);
    await db.sheets.delete(sheetId);

    if (target?.driveId) {
      await db.deletedDriveFiles.put({ driveId: target.driveId, deletedAt: Date.now() });
      if (isSignedIn() && navigator.onLine) {
        trashDriveFile(target.driveId)
          .then(() => db.deletedDriveFiles.delete(target.driveId!))
          .catch(() => {});
      }
    }

    if (selectedSheetId === sheetId) {
      const remaining = await db.sheets
        .where('folderId')
        .equals(selectedFolderId)
        .reverse()
        .sortBy('updatedAt');
      if (remaining.length > 0) {
        setSelectedSheetId(remaining[0].id);
        setDraftContent(remaining[0].content);
      } else {
        setSelectedSheetId(null);
        setDraftContent('');
      }
    }
  };

  const handleCommitRename = async (sheetId: string) => {
    const trimmed = renameValue.trim();
    await db.sheets.update(sheetId, {
      customTitle: trimmed || undefined,
      updatedAt: Date.now(),
    });
    setRenamingSheetId(null);
  };

  // 1-second debounced local IndexedDB save
  const handleEditorChange = (newContent: string) => {
    setDraftContent(newContent);
    if (!selectedSheetId) return;

    setSaveState('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    const targetId = selectedSheetId;
    saveTimerRef.current = window.setTimeout(async () => {
      const now = Date.now();
      await db.sheets.update(targetId, {
        content: newContent,
        updatedAt: now,
        syncStatus: 'local',
      });
      setSaveState('saved');

      if (isSignedIn() && navigator.onLine) {
        const updated = await db.sheets.get(targetId);
        if (updated) {
          setSaveState('syncing');
          pushSheetToDrive(updated)
            .then(() => setSaveState('synced'))
            .catch(() => setSaveState('error'));
        }
      }
    }, 1000);
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
      setSignedIn(true);
      setSaveState('syncing');
      await syncWithDrive();
      setSaveState('synced');
    } catch (err) {
      console.error(err);
      setSaveState('error');
    }
  };

  const handleGoogleSignOut = () => {
    signOutGoogle();
    setSignedIn(false);
    setSaveState('saved');
  };

  const handleManualSync = async () => {
    if (!isSignedIn()) return;
    try {
      setSaveState('syncing');
      await syncWithDrive();
      setSaveState('synced');
    } catch (err) {
      console.error(err);
      setSaveState('error');
    }
  };

  const handleExportSigil = (mergeFolder = false) => {
    if (mergeFolder) {
      const folder = folders.find((f) => f.id === selectedFolderId);
      const title = folder?.name ?? 'Gitdeulda Export';
      const contents = sheets.map((s) =>
        s.id === selectedSheetId ? draftContent : s.content
      );
      const xhtml = buildSigilXhtmlDocument(title, contents);
      downloadXhtmlFile(`${title}.xhtml`, xhtml);
      return;
    }
    const current = sheets.find((s) => s.id === selectedSheetId);
    if (!current) return;
    const xhtml = buildSigilXhtmlDocument(current.filename, [draftContent]);
    downloadXhtmlFile(current.filename, xhtml);
  };

  if (!ready) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-white dark:bg-zinc-950 text-zinc-400 text-sm">
        Loading Gitdeulda…
      </div>
    );
  }

  return (
    <div
      style={
        viewportStyle
          ? { height: `${viewportStyle.height}px`, top: `${viewportStyle.top}px`, position: 'fixed', left: 0, right: 0 }
          : undefined
      }
      className="h-screen h-[100dvh] w-screen flex flex-col overflow-hidden bg-[#fdfcf8] dark:bg-[#131311] text-[#1b1e23] dark:text-[#cccac2]"
    >
      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Mobile Backdrop for Left Library / Right Stats Drawers */}
        {(mobileTab === 'library' || mobileTab === 'stats') && (
          <div
            onClick={() => setMobileTab('editor')}
            className="lg:hidden fixed inset-0 z-20 bg-black/40 backdrop-blur-[1px]"
          />
        )}

        {/* LEFT PANE: Folders & Sheet List (lg: static flex so split-screen never clips, xl: fixed overlay, Mobile 3/4 left drawer) */}
        <aside
          className={`${
            leftOpen ? 'lg:flex lg:w-64 xl:w-72' : 'lg:hidden'
          } ${
            mobileTab === 'library'
              ? 'flex fixed inset-y-0 left-0 w-3/4 z-30 shadow-2xl'
              : 'hidden'
          } lg:static xl:fixed xl:inset-y-0 xl:left-0 xl:z-20 xl:shadow-lg flex-col border-r border-[#eae8e1] dark:border-zinc-800 bg-[#fdfcf8] dark:bg-[#1c1d20] transition-all duration-200 shrink-0`}
        >
          {/* Folder Header */}
          <div className="h-12 px-3 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Library
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={handleCreateFolder}
                title="New Folder"
                className="p-1.5 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleCreateSheet(selectedFolderId)}
                title="New Sheet"
                className="p-1.5 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              >
                <FilePlus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Folder List */}
          <div className="p-2 space-y-0.5 border-b border-zinc-200 dark:border-zinc-800 max-h-44 overflow-y-auto">
            {folders.map((folder) => {
              const active = folder.id === selectedFolderId;
              return (
                <div
                  key={folder.id}
                  onClick={() => setSelectedFolderId(folder.id)}
                  className={`group cursor-pointer w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors ${
                    active
                      ? 'bg-zinc-200/80 dark:bg-zinc-800 font-medium text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/40 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderIcon className="w-4 h-4 shrink-0 text-amber-500" />
                    <span className="truncate">{folder.name}</span>
                  </div>
                  {folder.id !== 'inbox' && (
                    <button
                      onClick={(e) => handleDeleteFolder(folder.id, folder.name, e)}
                      title="Delete Folder"
                      className={`${
                        active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      } p-0.5 text-zinc-400 hover:text-red-500 transition-opacity shrink-0`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Sheet List Section Header */}
          <div className="px-3 py-1.5 border-b border-[#eae8e1] dark:border-zinc-800 bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Sheets ({sheets.length})
            </span>
          </div>

          {/* Sheet List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {sheets.length === 0 ? (
              <div className="text-center py-8 text-xs text-zinc-400">
                No sheets yet.
              </div>
            ) : (
              sheets.map((sheet) => {
                const active = sheet.id === selectedSheetId;
                const displayTitle =
                  sheet.customTitle ||
                  extractAutoTitle(active ? draftContent : sheet.content);
                return (
                  <div
                    key={sheet.id}
                    onClick={() => handleSelectSheet(sheet.id)}
                    className={`group cursor-pointer rounded-md p-2.5 transition-colors ${
                      active
                        ? 'bg-white dark:bg-zinc-800 shadow-xs ring-1 ring-zinc-200 dark:ring-zinc-700'
                        : 'hover:bg-zinc-200/50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate leading-snug">
                      {displayTitle}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
                      {renamingSheetId === sheet.id ? (
                        <div
                          className="flex items-center gap-1 w-full"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCommitRename(sheet.id);
                              if (e.key === 'Escape') setRenamingSheetId(null);
                            }}
                            autoFocus
                            className="flex-1 px-1.5 py-0.5 text-xs rounded border border-amber-500 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                          />
                          <button
                            onClick={() => handleCommitRename(sheet.id)}
                            className="p-0.5 text-amber-600"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="truncate tabular-nums">
                            {formatTimestamp(sheet.updatedAt)}
                          </span>
                          <div
                            className={`flex items-center gap-1 transition-opacity ${
                              active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenamingSheetId(sheet.id);
                                setRenameValue(displayTitle);
                              }}
                              title="Rename"
                              className="p-0.5 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteSheet(sheet.id, e)}
                              title="Delete"
                              className="p-0.5 hover:text-red-500"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER PANE: Editor (Always visible on mobile so it shows behind 3/4 drawers) */}
        <main className="flex flex-1 flex-col min-w-0 overflow-hidden box-border bg-[#fdfcf8] dark:bg-[#131311]">
          {/* Minimal Top Bar */}
          <header className="h-12 border-b border-zinc-100 dark:border-zinc-900 shrink-0 sticky top-0 z-20 bg-[#fdfcf8] dark:bg-[#131311]">
            <div className="h-full w-full max-w-full xl:max-w-2xl mx-auto px-3 sm:px-6 box-border flex items-center justify-between flex-nowrap overflow-x-auto gap-2">
              <div className="flex items-center gap-2">
              <button
                onClick={() => setLeftOpen((v) => !v)}
                title="Toggle Library"
                className="hidden lg:inline-flex p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5">
                {saveState === 'error' ? (
                  <CloudOff className="w-3.5 h-3.5 text-red-500" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                {saveState === 'saving' && 'Saving…'}
                {saveState === 'saved' && 'Saved locally'}
                {saveState === 'syncing' && 'Syncing…'}
                {saveState === 'synced' && 'Synced'}
                {saveState === 'error' && 'Sync error'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {signedIn ? (
                <>
                  <button
                    onClick={handleManualSync}
                    title="Sync with Google Drive"
                    className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${saveState === 'syncing' ? 'animate-spin text-amber-500' : ''}`}
                    />
                  </button>
                  <button
                    onClick={handleGoogleSignOut}
                    title="Sign out of Google"
                    className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={handleGoogleSignIn}
                  title="Sign in with Google Drive"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign in</span>
                </button>
              )}
              <button
                onClick={() => handleCreateSheet('inbox')}
                title="Quick Note in Inbox"
                className="lg:hidden p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <FilePlus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setFocusMode((f) => !f)}
                title="Focus Mode (Dim surrounding lines)"
                className={`p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                  focusMode ? 'text-amber-500' : 'text-zinc-500'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                onClick={() => setTypewriterMode((t) => !t)}
                title="Typewriter Mode (Keep cursor centered)"
                className={`p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                  typewriterMode ? 'text-amber-500' : 'text-zinc-500'
                }`}
              >
                <AlignCenter className="w-4 h-4" />
              </button>
              <button
                onClick={(e) => handleExportSigil(e.shiftKey)}
                title="Export Sigil XHTML (Shift+Click to merge folder)"
                className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                onClick={() => setFontOffset((o) => Math.max(-2, o - 1))}
                disabled={fontOffset <= -2}
                title="Decrease Font Size"
                className="px-1.5 py-1 rounded text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-35"
              >
                A-
              </button>
              <button
                onClick={() => setFontOffset((o) => Math.min(5, o + 1))}
                disabled={fontOffset >= 5}
                title="Increase Font Size"
                className="px-1.5 py-1 rounded text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-35"
              >
                A+
              </button>
              <button
                onClick={() => setIsDark((d) => !d)}
                title="Toggle Theme"
                className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setRightOpen((v) => !v)}
                title="Toggle Statistics"
                className="hidden lg:inline-flex p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <PanelRight className="w-4 h-4" />
              </button>
            </div>
            </div>
          </header>

          {/* CodeMirror 6 Editor Area */}
          <div className="flex-1 overflow-y-auto">
            {selectedSheetId ? (
              <MarkdownEditor
                sheetId={selectedSheetId}
                initialContent={draftContent}
                isDark={isDark}
                focusMode={focusMode}
                typewriterMode={typewriterMode}
                fontSize={17 + fontOffset}
                onChange={handleEditorChange}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-zinc-400 gap-3">
                <p className="text-sm">선택된 문서가 없습니다.</p>
                <button
                  onClick={() => handleCreateSheet(selectedFolderId)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  + New Sheet
                </button>
              </div>
            )}
          </div>
        </main>

        {/* RIGHT PANE: Statistics (lg: static flex so split-screen never clips, xl: fixed overlay, Mobile 3/4 right drawer) */}
        <aside
          className={`${
            rightOpen ? 'lg:flex lg:w-60 xl:w-64' : 'lg:hidden'
          } ${
            mobileTab === 'stats'
              ? 'flex fixed inset-y-0 right-0 w-3/4 z-30 shadow-2xl'
              : 'hidden'
          } lg:static xl:fixed xl:inset-y-0 xl:right-0 xl:z-20 xl:shadow-lg flex-col border-l border-[#eae8e1] dark:border-zinc-800 bg-[#fdfcf8] dark:bg-[#1c1d20] transition-all duration-200 shrink-0`}
        >
          <div className="h-12 px-4 flex items-center border-b border-zinc-200 dark:border-zinc-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Overview
            </span>
          </div>
          <div className="flex-1 overflow-y-auto">
            <StatsPane
              content={draftContent}
              goalChars={goalChars}
              onGoalChange={setGoalChars}
            />
          </div>
        </aside>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (< 1024px) */}
      <nav className="lg:hidden h-11 border-t border-[#eae8e1] dark:border-zinc-800 bg-[#fdfcf8] dark:bg-[#131311] flex items-center justify-around shrink-0 relative z-10">
        <button
          onClick={() => setMobileTab((t) => (t === 'library' ? 'editor' : 'library'))}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            mobileTab === 'library'
              ? 'text-[#997f1a] dark:text-[#dfc369] font-medium'
              : 'text-zinc-500'
          }`}
        >
          <FolderIcon className="w-3.5 h-3.5" />
          <span>Library</span>
        </button>
        <button
          onClick={() => setMobileTab('editor')}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            mobileTab === 'editor'
              ? 'text-[#997f1a] dark:text-[#dfc369] font-medium'
              : 'text-zinc-500'
          }`}
        >
          <PenLine className="w-3.5 h-3.5" />
          <span>Editor</span>
        </button>
        <button
          onClick={() => setMobileTab((t) => (t === 'stats' ? 'editor' : 'stats'))}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            mobileTab === 'stats'
              ? 'text-[#997f1a] dark:text-[#dfc369] font-medium'
              : 'text-zinc-500'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5" />
          <span>Stats</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
