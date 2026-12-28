const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TOKEN_STORAGE_KEY = 'gitdeulda_google_token';
const EXPIRES_STORAGE_KEY = 'gitdeulda_google_token_expires_at';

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
  if (!accessToken) {
    try {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      const storedExpires = Number(localStorage.getItem(EXPIRES_STORAGE_KEY) ?? '0');
      if (storedToken && Number.isFinite(storedExpires)) {
        accessToken = storedToken;
        tokenExpiresAt = storedExpires;
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (!accessToken || Date.now() >= tokenExpiresAt) {
    accessToken = null;
    tokenExpiresAt = 0;
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(EXPIRES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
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
        try {
          localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
          localStorage.setItem(EXPIRES_STORAGE_KEY, String(tokenExpiresAt));
        } catch {
          // Ignore storage errors
        }
        resolve(accessToken);
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function signOutGoogle(): void {
  const token = accessToken || getAccessToken();
  accessToken = null;
  tokenExpiresAt = 0;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(EXPIRES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {});
  }
}
