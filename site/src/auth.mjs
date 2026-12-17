export const READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
export const WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

export function isValidClientId(value) {
  return /^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(String(value || '').trim());
}

export function requestGoogleToken(clientId, oauth = globalThis.google?.accounts?.oauth2, {
  scope = READONLY_SCOPE,
  prompt = 'consent'
} = {}) {
  return new Promise((resolve, reject) => {
    if (!isValidClientId(clientId)) {
      reject(new Error('Enter a valid Google OAuth web client ID.'));
      return;
    }
    if (!oauth) {
      reject(new Error('Google sign-in could not load. Check your connection and try again.'));
      return;
    }
    const tokenClient = oauth.initTokenClient({
      client_id: clientId.trim(),
      scope,
      callback(response) {
        if (response.error) reject(new Error(response.error_description || response.error));
        else if (response.access_token) resolve(response.access_token);
        else reject(new Error('Google did not return an access token.'));
      },
      error_callback(response) {
        reject(new Error(response.message || response.type || 'Google sign-in was not completed.'));
      }
    });
    tokenClient.requestAccessToken({ prompt });
  });
}
