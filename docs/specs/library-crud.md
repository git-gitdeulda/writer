# Library CRUD & Metadata Spec
- **IndexedDB (`GitdeuldaDB` v3)**: `folders` (`id, name, createdAt, updatedAt`), `sheets` (`id, folderId, filename, updatedAt, syncStatus`), `deletedDriveFiles` (`driveId, deletedAt`).
- **Default Seed**: `Inbox`, `Short Stories`, `Essays` + 1 empty sheet on first launch.
- **Folder Actions**: Create folder (`+`), delete non-`inbox` folder (cascades to its sheets).
- **Sheet Actions**: Create (`YYYY-MM-DD_HHmm.md`), inline rename (`customTitle`), delete (removes locally + queues/trashes on Drive).
- **Sidebar Item (2 lines)**:
  1. Line 1: `customTitle` or first ~10 chars of body (`extractAutoTitle`, fallback `Untitled Sheet`).
  2. Line 2: Last modified timestamp (`YYYY-MM-DD HH:mm`).
