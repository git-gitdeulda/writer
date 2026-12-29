import {
  FilePlus,
  PanelLeft,
  PanelRight,
  Sun,
  Moon,
  Cloud,
  CloudOff,
  RefreshCw,
  LogIn,
  LogOut,
  Eye,
  AlignCenter,
  Download,
  Camera,
} from 'lucide-react';
import type { SaveState } from '../hooks/useDriveSync';

interface EditorTopBarProps {
  saveState: SaveState;
  signedIn: boolean;
  focusMode: boolean;
  typewriterMode: boolean;
  isDark: boolean;
  fontOffset: number;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onManualSync: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleFocus: () => void;
  onToggleTypewriter: () => void;
  onExportSigil: (mergeFolder: boolean) => void;
  onCaptureImage: () => void;
  onFontOffsetChange: (delta: number) => void;
  onToggleTheme: () => void;
  onQuickNote: () => void;
}

export function EditorTopBar({
  saveState,
  signedIn,
  focusMode,
  typewriterMode,
  isDark,
  fontOffset,
  onToggleLeft,
  onToggleRight,
  onManualSync,
  onSignIn,
  onSignOut,
  onToggleFocus,
  onToggleTypewriter,
  onExportSigil,
  onCaptureImage,
  onFontOffsetChange,
  onToggleTheme,
  onQuickNote,
}: EditorTopBarProps) {
  return (
    <header className="h-12 border-b border-zinc-100 dark:border-zinc-900 shrink-0 sticky top-0 z-20 bg-[#fdfcf8] dark:bg-[#131311]">
      <div className="h-full w-full max-w-full xl:max-w-2xl mx-auto px-3 sm:px-6 box-border flex items-center justify-between flex-nowrap overflow-x-auto gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onToggleLeft}
            title="Toggle Library"
            className="hidden lg:inline-flex p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <span className="text-xs text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5 whitespace-nowrap">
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

        <div className="flex items-center gap-1.5 shrink-0">
          {signedIn ? (
            <>
              <button
                onClick={onManualSync}
                title="Sync with Google Drive"
                className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <RefreshCw
                  className={`w-4 h-4 ${saveState === 'syncing' ? 'animate-spin text-amber-500' : ''}`}
                />
              </button>
              <button
                onClick={onSignOut}
                title="Signed in with Google (Click to sign out)"
                className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-amber-500"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={onSignIn}
              title="Sign in with Google Drive"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}
          <button
            onClick={onQuickNote}
            title="Quick Note in Inbox"
            className="lg:hidden p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <FilePlus className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleFocus}
            title="Focus Mode (Dim surrounding lines)"
            className={`p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
              focusMode ? 'text-amber-500' : 'text-zinc-500'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleTypewriter}
            title="Center Align (Align text to center)"
            className={`p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
              typewriterMode ? 'text-amber-500' : 'text-zinc-500'
            }`}
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => onExportSigil(e.shiftKey)}
            title="Export Sigil XHTML (Shift+Click to merge folder)"
            className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={onCaptureImage}
            title="Rolling Capture (Save as PNG)"
            className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={() => onFontOffsetChange(-1)}
            disabled={fontOffset <= -2}
            title="Decrease Font Size"
            className="px-1.5 py-1 rounded text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-35"
          >
            A-
          </button>
          <button
            onClick={() => onFontOffsetChange(1)}
            disabled={fontOffset >= 5}
            title="Increase Font Size"
            className="px-1.5 py-1 rounded text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 disabled:opacity-35"
          >
            A+
          </button>
          <button
            onClick={onToggleTheme}
            title="Toggle Theme"
            className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={onToggleRight}
            title="Toggle Statistics"
            className="hidden lg:inline-flex p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
