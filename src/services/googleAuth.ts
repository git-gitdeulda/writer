const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

// In-memory only — never persisted to localStorage or IndexedDB
let accessToken: string | null = null;
let tokenExpiresAt = 0;

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
          }) => TokenClient;
          revoke: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

export function getAccessToken(): string | null {
  if (!accessToken || Date.now() >= tokenExpiresAt) {
    accessToken = null;
    return null;
  }
  return accessToken;
}

export function isSignedIn(): boolean {
  return getAccessToken() !== null;
}

export function signInWithGoogle(): Promise<string> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  if (!clientId) {
    return Promise.reject(
      new Error('VITE_GOOGLE_CLIENT_ID is not configured in .env')
    );
  }

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    return Promise.reject(
      new Error('Google Identity Services script is not loaded yet.')
    );
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_FILE_SCOPE,
      callback: (response: TokenResponse) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error || 'Failed to obtain access token'));
          return;
        }
        accessToken = response.access_token;
        const expiresInMs = (response.expires_in ?? 3600) * 1000;
        // Refresh slightly before actual expiry
        tokenExpiresAt = Date.now() + expiresInMs - 60_000;
        resolve(accessToken);
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function signOutGoogle(): void {
  const token = accessToken;
  accessToken = null;
  tokenExpiresAt = 0;
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {});
  }
}
