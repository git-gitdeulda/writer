import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Folder as FolderIcon, PenLine, FilePlus } from 'lucide-react';
import { db, ensureDefaultData, generateTimestampFilename } from './db';
import { buildSigilXhtmlDocument, downloadXhtmlFile } from './utils/sigilExport';
import { captureDocumentAsPng } from './utils/captureImage';
import { MarkdownEditor } from './components/MarkdownEditor';
import { LibraryPane } from './components/LibraryPane';
import { EditorTopBar } from './components/EditorTopBar';
import { useDriveSync } from './hooks/useDriveSync';
import { isSignedIn } from './services/googleAuth';
import { trashDriveFile } from './services/driveSync';

type MobileTab = 'library' | 'editor';

export function App() {
  const [ready, setReady] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('inbox');
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<string>('');

  const {
    saveState,
    setSaveState,
    signedIn,
    handleGoogleSignIn,
    handleGoogleSignOut,
    handleManualSync,
    pushSheetIfSignedIn,
  } = useDriveSync();

  // Layout & Theme state
  const [leftOpen, setLeftOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [typewriterMode, setTypewriterMode] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('gitdeulda_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
  const [fontOffset, setFontOffset] = useState<number>(() => {
    const saved = localStorage.getItem('gitdeulda_font_offset');
    const parsed = saved ? Number(saved) : 0;
    return Number.isFinite(parsed) ? Math.min(5, Math.max(-2, parsed)) : 0;
  });
  const [mobileTab, setMobileTab] = useState<MobileTab>('editor');
  const [viewportStyle, setViewportStyle] = useState<{ height: number; top: number } | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  // Initialize DB & seed default data, then auto-sync if signed in
  useEffect(() => {
    ensureDefaultData().then(async () => {
      const latest = await db.sheets.orderBy('updatedAt').reverse().first();
      if (latest) {
        setSelectedFolderId(latest.folderId);
        setSelectedSheetId(latest.id);
        setDraftContent(latest.content);
      }
      setReady(true);
      if (isSignedIn() && navigator.onLine) {
        handleManualSync();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist font size offset
  useEffect(() => {
    localStorage.setItem('gitdeulda_font_offset', String(fontOffset));
  }, [fontOffset]);

  // Sync dark class on <html> and persist user choice
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('gitdeulda_theme', isDark ? 'dark' : 'light');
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

  const handleSignInAndMigrateActive = async () => {
    if (selectedSheetId) {
      const activeSheet = await db.sheets.get(selectedSheetId);
      if (activeSheet) {
        const currentFolder = await db.folders.get(activeSheet.folderId);
        if (!currentFolder || currentFolder.storage !== 'cloud') {
          const inboxFolder = await db.folders.get('inbox');
          if (!inboxFolder) {
            const now = Date.now();
            await db.folders.add({
              id: 'inbox',
              name: 'Inbox',
              storage: 'cloud',
              createdAt: now,
              updatedAt: now,
            });
          } else if (inboxFolder.storage !== 'cloud') {
            await db.folders.update('inbox', { storage: 'cloud' });
          }

          await db.sheets.update(activeSheet.id, {
            folderId: 'inbox',
            syncStatus: 'pending',
            updatedAt: Date.now(),
          });
          setSelectedFolderId('inbox');
        }
      }
    }
    await handleGoogleSignIn();
  };

  const handleSignOutAndSwitchToLocal = async () => {
    await handleGoogleSignOut();
    const localFolders = await db.folders.filter((f) => f.storage !== 'cloud').toArray();
    if (localFolders.length > 0) {
      const targetFolder = localFolders[0];
      setSelectedFolderId(targetFolder.id);
      const localSheets = await db.sheets
        .where('folderId')
        .equals(targetFolder.id)
        .reverse()
        .sortBy('updatedAt');
      if (localSheets.length > 0) {
        setSelectedSheetId(localSheets[0].id);
        setDraftContent(localSheets[0].content);
      } else {
        setSelectedSheetId(null);
        setDraftContent('');
      }
    } else {
      setSelectedSheetId(null);
      setDraftContent('');
    }
  };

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

  const handleCreateFolder = async (storage: 'cloud' | 'local') => {
    const name = window.prompt('새 폴더 이름을 입력하세요:');
    if (!name || !name.trim()) return;
    const now = Date.now();
    const id = crypto.randomUUID();
    await db.folders.add({
      id,
      name: name.trim(),
      storage,
      createdAt: now,
      updatedAt: now,
    });
    setSelectedFolderId(id);
    if (storage === 'cloud' && isSignedIn() && navigator.onLine) {
      handleManualSync();
    }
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

  const handleRenameSheet = async (sheetId: string, newTitle: string) => {
    await db.sheets.update(sheetId, {
      customTitle: newTitle || undefined,
      updatedAt: Date.now(),
    });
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
      await pushSheetIfSignedIn(targetId);
    }, 1000);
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

  const handleCaptureImage = () => {
    const current = sheets.find((s) => s.id === selectedSheetId);
    const title = current ? current.filename.replace(/\.[^.]+$/, '') : 'document';
    captureDocumentAsPng({
      title,
      content: draftContent,
      isDark,
      fontSize: 17 + fontOffset,
      centerAlign: typewriterMode,
    });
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
        {/* Mobile Backdrop for Left Library Drawer */}
        {mobileTab === 'library' && (
          <div
            onClick={() => setMobileTab('editor')}
            className="lg:hidden fixed inset-0 z-20 bg-black/40 backdrop-blur-[1px]"
          />
        )}

        <LibraryPane
          leftOpen={leftOpen}
          isMobileLibraryOpen={mobileTab === 'library'}
          signedIn={signedIn}
          folders={folders}
          sheets={sheets}
          selectedFolderId={selectedFolderId}
          selectedSheetId={selectedSheetId}
          draftContent={draftContent}
          onSelectFolder={setSelectedFolderId}
          onCreateFolder={handleCreateFolder}
          onDeleteFolder={handleDeleteFolder}
          onSelectSheet={handleSelectSheet}
          onCreateSheet={handleCreateSheet}
          onDeleteSheet={handleDeleteSheet}
          onRenameSheet={handleRenameSheet}
        />

        {/* CENTER PANE: Editor (Always visible on mobile so it shows behind 3/4 drawers) */}
        <main
          className={`flex flex-1 flex-col min-w-0 overflow-hidden box-border bg-[#fdfcf8] dark:bg-[#131311] transition-[padding] duration-200 ${
            leftOpen ? 'lg:pl-64 xl:pl-72 min-[1600px]:!pl-0' : ''
          }`}
        >
          <EditorTopBar
            saveState={saveState}
            signedIn={signedIn}
            focusMode={focusMode}
            typewriterMode={typewriterMode}
            isDark={isDark}
            fontOffset={fontOffset}
            onToggleLeft={() => setLeftOpen((v) => !v)}
            onManualSync={handleManualSync}
            onSignIn={handleSignInAndMigrateActive}
            onSignOut={handleSignOutAndSwitchToLocal}
            onToggleFocus={() => setFocusMode((f) => !f)}
            onToggleTypewriter={() => setTypewriterMode((t) => !t)}
            onExportSigil={handleExportSigil}
            onCaptureImage={handleCaptureImage}
            onFontOffsetChange={(delta) =>
              setFontOffset((o) => Math.min(5, Math.max(-2, o + delta)))
            }
            onToggleTheme={() => setIsDark((d) => !d)}
            onQuickNote={() => handleCreateSheet('inbox')}
          />

          {/* CodeMirror 6 Editor Area (responsive up to 1024px inside main so sidebars never clip text) */}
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
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (< 1024px) */}
      <nav className="lg:hidden h-9 border-t border-[#eae8e1] dark:border-zinc-800 bg-[#fdfcf8] dark:bg-[#131311] flex items-center justify-around shrink-0 relative z-10">
        <button
          onClick={() => setMobileTab((t) => (t === 'library' ? 'editor' : 'library'))}
          title="Library"
          aria-label="Library"
          className={`p-1.5 ${
            mobileTab === 'library'
              ? 'text-[#997f1a] dark:text-[#dfc369]'
              : 'text-zinc-500'
          }`}
        >
          <FolderIcon className="w-4 h-4" />
        </button>
        <button
          onClick={() => setMobileTab('editor')}
          title="Editor"
          aria-label="Editor"
          className={`p-1.5 ${
            mobileTab === 'editor'
              ? 'text-[#997f1a] dark:text-[#dfc369]'
              : 'text-zinc-500'
          }`}
        >
          <PenLine className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleCreateSheet(selectedFolderId)}
          title="New Sheet"
          aria-label="New Sheet"
          className="p-1.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          <FilePlus className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
}

export default App;
