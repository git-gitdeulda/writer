import { useState } from 'react';
import { db } from '../db';
import { signInWithGoogle, signOutGoogle, isSignedIn } from '../services/googleAuth';
import { pushSheetToDrive, syncWithDrive } from '../services/driveSync';

export type SaveState = 'saved' | 'saving' | 'syncing' | 'synced' | 'error';

export function useDriveSync() {
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [signedIn, setSignedIn] = useState<boolean>(() => isSignedIn());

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

  const pushSheetIfSignedIn = async (sheetId: string) => {
    if (isSignedIn() && navigator.onLine) {
      const updated = await db.sheets.get(sheetId);
      if (updated) {
        setSaveState('syncing');
        pushSheetToDrive(updated)
          .then(() => setSaveState('synced'))
          .catch(() => setSaveState('error'));
      }
    }
  };

  return {
    saveState,
    setSaveState,
    signedIn,
    handleGoogleSignIn,
    handleGoogleSignOut,
    handleManualSync,
    pushSheetIfSignedIn,
  };
}
