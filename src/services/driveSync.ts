// Source of Truth: Google Drive (when signed in), synced bidirectionally with local IndexedDB.
import { db, type Folder, type Sheet } from '../db';
import { getAccessToken } from './googleAuth';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const ROOT_FOLDER_NAME = 'GITDEULDA_WRITE';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  parents?: string[];
}

async function driveFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  if (!token) throw new Error('Not signed in to Google Drive');

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Drive API error (${res.status}): ${text || res.statusText}`);
  }
  return res;
}

async function findOrCreateFolder(name: string, parentId?: string): Promise<string> {
  const parentQuery = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentQuery}`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as { files: DriveFile[] };
  if (data.files.length > 0) {
    return data.files[0].id;
  }

  const createRes = await driveFetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = (await createRes.json()) as DriveFile;
  return created.id;
}

async function listChildren(parentId: string): Promise<DriveFile[]> {
  const q = `'${parentId}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id, name, mimeType, modifiedTime, parents)',
    pageSize: '200',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as { files: DriveFile[] };
  return data.files;
}

async function downloadFileContent(fileId: string): Promise<string> {
  const res = await driveFetch(`${DRIVE_API}/files/${fileId}?alt=media`);
  return res.text();
}

async function uploadFile(
  filename: string,
  content: string,
  parentId: string,
  existingDriveId?: string
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name: filename,
    mimeType: 'text/markdown',
  };
  if (!existingDriveId) {
    metadata.parents = [parentId];
  }

  const boundary = '-------gitdeulda_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/markdown; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existingDriveId
    ? `${UPLOAD_API}/files/${existingDriveId}?uploadType=multipart&fields=id,name,modifiedTime`
    : `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,modifiedTime`;

  const res = await driveFetch(url, {
    method: existingDriveId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  return (await res.json()) as DriveFile;
}

function formatConflictFilename(filename: string): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const base = filename.replace(/\.md$/i, '');
  return `${base}_conflict_${yyyy}${mm}${dd}.md`;
}

/**
 * Move a file to trash on Google Drive.
 */
export async function trashDriveFile(driveId: string): Promise<void> {
  await driveFetch(`${DRIVE_API}/files/${driveId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  });
}

/**
 * Push a single local sheet to Google Drive.
 */
export async function pushSheetToDrive(sheet: Sheet): Promise<void> {
  if (!getAccessToken() || !navigator.onLine) return;

  const folder = await db.folders.get(sheet.folderId);
  if (!folder || folder.storage !== 'cloud') return;

  const rootId = await findOrCreateFolder(ROOT_FOLDER_NAME);
  let folderDriveId = folder.driveId;
  if (!folderDriveId) {
    folderDriveId = await findOrCreateFolder(folder.name, rootId);
    await db.folders.update(folder.id, { driveId: folderDriveId });
  }

  const uploaded = await uploadFile(
    sheet.filename,
    sheet.content,
    folderDriveId,
    sheet.driveId
  );

  await db.sheets.update(sheet.id, {
    driveId: uploaded.id,
    syncStatus: 'synced',
  });
}

/**
 * Bidirectional sync between local IndexedDB and /Gitdeulda_Drafts/ on Google Drive.
 */
export async function syncWithDrive(): Promise<{ conflicts: number }> {
  if (!getAccessToken()) throw new Error('Not signed in');
  if (!navigator.onLine) throw new Error('Offline');

  let conflicts = 0;
  const rootId = await findOrCreateFolder(ROOT_FOLDER_NAME);

  // 0. Flush any queued local deletions to Google Drive so they are never resurrected
  const queuedDeletes = await db.deletedDriveFiles.toArray();
  const deletedDriveIdSet = new Set(queuedDeletes.map((d) => d.driveId));
  for (const item of queuedDeletes) {
    try {
      await trashDriveFile(item.driveId);
      await db.deletedDriveFiles.delete(item.driveId);
      deletedDriveIdSet.delete(item.driveId);
    } catch {
      // Keep in queue if trashing failed (e.g. offline); still skip during pull
    }
  }

  // 1. Discover remote folders in /GITDEULDA_WRITE/ (Drive-first for cloud folders only)
  const cloudFolders = await db.folders.filter((f) => f.storage === 'cloud').toArray();
  const folderByDriveId = new Map<string, Folder>();
  const pendingCloudFolders: Folder[] = [];
  for (const f of cloudFolders) {
    if (f.driveId) {
      folderByDriveId.set(f.driveId, f);
    } else {
      pendingCloudFolders.push(f);
    }
  }

  const rootChildren = await listChildren(rootId);
  const remoteFolderIds = new Set<string>();
  for (const child of rootChildren) {
    if (child.mimeType !== 'application/vnd.google-apps.folder') continue;
    remoteFolderIds.add(child.id);

    const existingByDriveId = folderByDriveId.get(child.id);
    if (existingByDriveId) {
      // Reflect folder rename from Drive
      if (existingByDriveId.name !== child.name) {
        await db.folders.update(existingByDriveId.id, {
          name: child.name,
          updatedAt: Date.now(),
        });
        existingByDriveId.name = child.name;
      }
      continue;
    }

    const existingByNameIdx = pendingCloudFolders.findIndex((f) => f.name === child.name);
    if (existingByNameIdx !== -1) {
      const existingByName = pendingCloudFolders.splice(existingByNameIdx, 1)[0];
      await db.folders.update(existingByName.id, { driveId: child.id });
      existingByName.driveId = child.id;
      folderByDriveId.set(child.id, existingByName);
    } else {
      const now = Date.now();
      const newFolder: Folder = {
        id: crypto.randomUUID(),
        name: child.name,
        storage: 'cloud',
        createdAt: now,
        updatedAt: now,
        driveId: child.id,
      };
      await db.folders.add(newFolder);
      folderByDriveId.set(child.id, newFolder);
    }
  }

  // Remove cloud folders that were deleted on Drive
  for (const [driveId, folder] of Array.from(folderByDriveId.entries())) {
    if (!remoteFolderIds.has(driveId)) {
      await db.sheets.where('folderId').equals(folder.id).delete();
      await db.folders.delete(folder.id);
      folderByDriveId.delete(driveId);
    }
  }

  // Create any newly created PWA cloud folders on Drive
  for (const folder of pendingCloudFolders) {
    const driveId = await findOrCreateFolder(folder.name, rootId);
    await db.folders.update(folder.id, { driveId });
    folder.driveId = driveId;
    folderByDriveId.set(driveId, folder);
  }

  // 2. Pull/sync sheets from remote folders (cloud folders only)
  const cloudFolderIds = new Set(Array.from(folderByDriveId.values()).map((f) => f.id));
  const localCloudSheets = await db.sheets
    .filter((s) => cloudFolderIds.has(s.folderId))
    .toArray();
  const sheetByDriveId = new Map<string, Sheet>();
  for (const s of localCloudSheets) {
    if (s.driveId) sheetByDriveId.set(s.driveId, s);
  }

  const seenRemoteFileIds = new Set<string>();
  for (const [folderDriveId, folder] of folderByDriveId.entries()) {
    const remoteFiles = await listChildren(folderDriveId);
    for (const remote of remoteFiles) {
      if (remote.mimeType === 'application/vnd.google-apps.folder') continue;
      if (deletedDriveIdSet.has(remote.id)) continue;
      seenRemoteFileIds.add(remote.id);

      const remoteModified = remote.modifiedTime
        ? new Date(remote.modifiedTime).getTime()
        : Date.now();
      const local = sheetByDriveId.get(remote.id);

      if (!local) {
        const content = await downloadFileContent(remote.id);
        await db.sheets.add({
          id: crypto.randomUUID(),
          folderId: folder.id,
          filename: remote.name,
          content,
          createdAt: remoteModified,
          updatedAt: remoteModified,
          driveId: remote.id,
          syncStatus: 'synced',
        });
      } else if (local.syncStatus !== 'synced') {
        if (remoteModified > local.updatedAt) {
          conflicts++;
          await db.sheets.add({
            id: crypto.randomUUID(),
            folderId: local.folderId,
            filename: formatConflictFilename(local.filename),
            content: local.content,
            createdAt: Date.now(),
            updatedAt: local.updatedAt,
            syncStatus: 'local',
          });
          const remoteContent = await downloadFileContent(remote.id);
          await db.sheets.update(local.id, {
            content: remoteContent,
            filename: remote.name,
            updatedAt: remoteModified,
            syncStatus: 'synced',
          });
        } else {
          await pushSheetToDrive(local);
        }
      } else if (remoteModified > local.updatedAt + 2000) {
        const remoteContent = await downloadFileContent(remote.id);
        await db.sheets.update(local.id, {
          content: remoteContent,
          filename: remote.name,
          updatedAt: remoteModified,
          syncStatus: 'synced',
        });
      }
    }
  }

  // Remove cloud sheets that were deleted on Drive
  for (const [driveId, sheet] of sheetByDriveId.entries()) {
    if (!seenRemoteFileIds.has(driveId)) {
      await db.sheets.delete(sheet.id);
    }
  }

  // 3. Push any remaining unsynced cloud sheets
  const remainingCloud = await db.sheets
    .filter((s) => cloudFolderIds.has(s.folderId) && (!s.driveId || s.syncStatus !== 'synced'))
    .toArray();
  for (const sheet of remainingCloud) {
    await pushSheetToDrive(sheet);
  }

  return { conflicts };
}
