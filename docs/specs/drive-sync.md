# Google Drive Sync & Auth Spec
- **Auth (`googleAuth.ts`)**: GIS OAuth 2.0 (`VITE_GOOGLE_CLIENT_ID`), scope `https://www.googleapis.com/auth/drive.file`.
- **Token Security**: Access token & `tokenExpiresAt` held strictly in memory (never `localStorage` or IndexedDB).
- **Source of Truth**: Google Drive (`/Gitdeulda_Drafts/`) when signed in, synced bidirectionally with local IndexedDB.
- **Conflict Handling**: Compare `modifiedTime` vs `updatedAt`; keep newest, save local conflict copy as `filename_conflict_YYYYMMDD.md`.
- **Deletion**: Deleting a sheet records `driveId` in `deletedDriveFiles`, trashes on Drive (`trashed: true`), and skips queued IDs during pull.
