import Dexie, { type Table } from 'dexie';

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  driveId?: string;
}

export interface Sheet {
  id: string;
  folderId: string;
  filename: string; // e.g., 2026-12-24_2004.md
  customTitle?: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  driveId?: string;
  syncStatus: 'local' | 'synced' | 'pending';
}

export interface DeletedDriveFile {
  driveId: string;
  deletedAt: number;
}

export class GitdeuldaDB extends Dexie {
  folders!: Table<Folder, string>;
  sheets!: Table<Sheet, string>;
  deletedDriveFiles!: Table<DeletedDriveFile, string>;

  constructor() {
    super('GitdeuldaDB');
    this.version(1).stores({
      folders: 'id, name, updatedAt',
      sheets: 'id, folderId, filename, updatedAt, syncStatus',
    });
    this.version(2).stores({
      folders: 'id, name, createdAt, updatedAt',
      sheets: 'id, folderId, filename, updatedAt, syncStatus',
    });
    this.version(3).stores({
      folders: 'id, name, createdAt, updatedAt',
      sheets: 'id, folderId, filename, updatedAt, syncStatus',
      deletedDriveFiles: 'driveId, deletedAt',
    });
  }
}

export const db = new GitdeuldaDB();

/**
 * Seed default folders and an initial welcome sheet if the database is empty.
 */
export async function ensureDefaultData(): Promise<void> {
  const folderCount = await db.folders.count();
  if (folderCount === 0) {
    const now = Date.now();
    await db.folders.bulkAdd([
      { id: 'inbox', name: 'Inbox', createdAt: now, updatedAt: now },
      { id: 'short-stories', name: 'Short Stories', createdAt: now, updatedAt: now },
      { id: 'essays', name: 'Essays', createdAt: now, updatedAt: now },
    ]);

    const firstSheetId = crypto.randomUUID();
    await db.sheets.add({
      id: firstSheetId,
      folderId: 'inbox',
      filename: generateTimestampFilename(new Date(now)),
      content: '',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local',
    });
  }
}

export function generateTimestampFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}_${hh}${min}.md`;
}
