import { useState } from 'react';
import {
  Folder as FolderIcon,
  FolderPlus,
  FilePlus,
  Trash2,
  Pencil,
  Check,
  Cloud,
  Laptop,
} from 'lucide-react';
import type { Folder, Sheet } from '../db';
import { extractAutoTitle, formatTimestamp } from '../utils/textStats';
import { StatsPane } from './StatsPane';

interface LibraryPaneProps {
  leftOpen: boolean;
  isMobileLibraryOpen: boolean;
  signedIn: boolean;
  folders: Folder[];
  sheets: Sheet[];
  selectedFolderId: string;
  selectedSheetId: string | null;
  draftContent: string;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (storage: 'cloud' | 'local') => void;
  onDeleteFolder: (folderId: string, folderName: string, e: React.MouseEvent) => void;
  onSelectSheet: (sheetId: string) => void;
  onCreateSheet: (folderId: string) => void;
  onDeleteSheet: (sheetId: string, e: React.MouseEvent) => void;
  onRenameSheet: (sheetId: string, newTitle: string) => void;
}

export function LibraryPane({
  leftOpen,
  isMobileLibraryOpen,
  signedIn,
  folders,
  sheets,
  selectedFolderId,
  selectedSheetId,
  draftContent,
  onSelectFolder,
  onCreateFolder,
  onDeleteFolder,
  onSelectSheet,
  onCreateSheet,
  onDeleteSheet,
  onRenameSheet,
}: LibraryPaneProps) {
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const commitRename = (sheetId: string) => {
    onRenameSheet(sheetId, renameValue.trim());
    setRenamingSheetId(null);
  };

  return (
    <aside
      className={`${
        leftOpen ? 'lg:flex lg:w-64 xl:w-72 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30' : 'lg:hidden'
      } ${
        isMobileLibraryOpen
          ? 'flex fixed inset-y-0 left-0 w-3/4 z-30 shadow-2xl'
          : 'hidden'
      } lg:shadow-none flex-col border-r border-[#eae8e1] dark:border-zinc-800 bg-[#fdfcf8] dark:bg-[#1c1d20] transition-all duration-200 shrink-0`}
    >
      {/* Folder Header */}
      <div className="h-12 min-h-12 shrink-0 px-3 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          FOLDER
        </span>
      </div>

      {/* Folder List: 클라우드 / 내 기기 */}
      <div className="p-2 space-y-3 border-b border-zinc-200 dark:border-zinc-800 max-h-56 overflow-y-auto shrink-0">
        {/* 클라우드 */}
        <div className={!signedIn ? 'opacity-40' : ''}>
          <div className="px-2.5 py-1 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              <Cloud className="w-3 h-3" />
              클라우드
            </span>
            <button
              onClick={() => onCreateFolder('cloud')}
              disabled={!signedIn}
              title={signedIn ? '클라우드 새 폴더' : '로그인 후 사용 가능'}
              className={`p-0.5 rounded transition-opacity ${
                signedIn
                  ? 'hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300'
                  : 'text-zinc-400 dark:text-zinc-500 cursor-not-allowed'
              }`}
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {signedIn &&
              folders
                .filter((f) => f.storage === 'cloud')
                .map((folder) => {
                  const active = folder.id === selectedFolderId;
                  return (
                    <div
                      key={folder.id}
                      onClick={() => onSelectFolder(folder.id)}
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
                          onClick={(e) => onDeleteFolder(folder.id, folder.name, e)}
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
        </div>

        {/* 내 기기 */}
        <div>
          <div className="px-2.5 py-1 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              <Laptop className="w-3 h-3" />
              내 기기
            </span>
            <button
              onClick={() => onCreateFolder('local')}
              title="내 기기 새 폴더"
              className="p-0.5 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {folders
              .filter((f) => f.storage !== 'cloud')
              .map((folder) => {
                const active = folder.id === selectedFolderId;
                return (
                  <div
                    key={folder.id}
                    onClick={() => onSelectFolder(folder.id)}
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
                        onClick={(e) => onDeleteFolder(folder.id, folder.name, e)}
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
        </div>
      </div>

      {/* Sheet List Section Header */}
      <div className="px-4 py-1.5 shrink-0 border-b border-[#eae8e1] dark:border-zinc-800 bg-black/[0.02] dark:bg-white/[0.02] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          Sheets ({sheets.length})
        </span>
        <button
          onClick={() => onCreateSheet(selectedFolderId)}
          title="New Sheet"
          className="hidden lg:inline-flex p-0.5 rounded hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
        >
          <FilePlus className="w-3.5 h-3.5" />
        </button>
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
            const folder = folders.find((f) => f.id === sheet.folderId);
            const isCloud = folder?.storage === 'cloud';
            const displayTitle =
              sheet.customTitle ||
              extractAutoTitle(active ? draftContent : sheet.content);
            return (
              <div
                key={sheet.id}
                onClick={() => onSelectSheet(sheet.id)}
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
                          if (e.key === 'Enter') commitRename(sheet.id);
                          if (e.key === 'Escape') setRenamingSheetId(null);
                        }}
                        autoFocus
                        className="flex-1 px-1.5 py-0.5 text-xs rounded border border-amber-500 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                      />
                      <button
                        onClick={() => commitRename(sheet.id)}
                        className="p-0.5 text-amber-600"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="flex items-center gap-1.5 truncate tabular-nums">
                        {isCloud ? (
                          <Cloud className="w-3 h-3 shrink-0" />
                        ) : (
                          <Laptop className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate">{formatTimestamp(sheet.updatedAt)}</span>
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
                          onClick={(e) => onDeleteSheet(sheet.id, e)}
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

      {/* Overview / Statistics at bottom of left sidebar */}
      <div className="shrink-0 border-t border-zinc-200 dark:border-zinc-800 max-h-80 overflow-y-auto">
        <StatsPane content={draftContent} />
      </div>
    </aside>
  );
}
