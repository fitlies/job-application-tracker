import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidClientId, requestGoogleToken } from '../site/src/auth.mjs';

test('isValidClientId accepts a Google web client ID and rejects other input', () => {
  assert.equal(isValidClientId('123-example.apps.googleusercontent.com'), true);
  assert.equal(isValidClientId('not-a-client-id'), false);
});

test('requestGoogleToken requests only the read-only Sheets scope', async () => {
  let configuration;
  const oauth = {
    initTokenClient(options) {
      configuration = options;
      return {
        requestAccessToken() {
          options.callback({ access_token: 'token-123' });
        }
      };
    }
  };

  const token = await requestGoogleToken('123-example.apps.googleusercontent.com', oauth);

  assert.equal(token, 'token-123');
  assert.equal(configuration.scope, 'https://www.googleapis.com/auth/spreadsheets.readonly');
  assert.equal(configuration.client_id, '123-example.apps.googleusercontent.com');
});
