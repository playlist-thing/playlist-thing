import { get } from 'svelte/store';
import {
  PUBLIC_API_CLIENT_ID,
  PUBLIC_API_AUTH_METADATA_URL,
  PUBLIC_API_SCOPE
} from '$app/env/public';

import * as openid from 'openid-client';
import type { IDToken } from 'openid-client';

import localStorageStore from '#lib/localStorageStore.js';

const scope = `openid offline_access ${PUBLIC_API_SCOPE}`;

const apiAuthReturnToKey = 'apiAuthReturnTo';

function currentReturnTo() {
  return `${location.pathname}${location.search}${location.hash}`;
}

function safeReturnTo(value: string | null) {
  if (!value) {
    return '/';
  }

  const url = URL.parse(value, location.origin);
  if (!url || url.origin !== location.origin) {
    return '/';
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

export const apiToken = localStorageStore('apiToken', '');
export const apiTokenRefresh = localStorageStore('apiTokenRefresh', '');
export const apiTokenExpiry = localStorageStore('apiTokenExpiry', 0);
export const apiTokenClaims = localStorageStore<IDToken | null>('apiTokenClaims', null);

export function tokenNeedsRefresh() {
  if (Date.now() > get(apiTokenExpiry)) return true;

  return false;
}

async function config() {
  if (!PUBLIC_API_CLIENT_ID) {
    throw new Error('API client ID missing');
  }

  if (!PUBLIC_API_AUTH_METADATA_URL) {
    throw new Error('API metadata URL missing');
  }

  if (!PUBLIC_API_SCOPE) {
    throw new Error('API scope missing');
  }

  const metadata_url = URL.parse(PUBLIC_API_AUTH_METADATA_URL);
  if (!metadata_url) {
    throw new Error('Invalid PUBLIC_API_AUTH_METADATA_URL');
  }

  const configuration = await openid.discovery(metadata_url, PUBLIC_API_CLIENT_ID);
  return configuration;
}

export async function redirectToSSOAuthorize() {
  const codeVerifier = openid.randomPKCECodeVerifier();
  const codeChallenge = openid.calculatePKCECodeChallenge(codeVerifier);

  sessionStorage.setItem('apiAuthCodeVerifier', codeVerifier);

  const state = openid.randomState();

  sessionStorage.setItem('apiAuthState', state);
  sessionStorage.setItem(apiAuthReturnToKey, currentReturnTo());

  const authUrl = openid.buildAuthorizationUrl(await config(), {
    redirect_uri: `${location.origin}/oauth2/api/callback`,
    scope,
    code_challenge_method: 'S256',
    code_challenge: await codeChallenge,
    state
  });

  window.location.href = authUrl.toString();
}

export async function redirectToSSOLogout() {
  const state = openid.randomState();

  sessionStorage.setItem('apiLogoutState', state);
  sessionStorage.setItem(apiAuthReturnToKey, currentReturnTo());

  const logoutUrl = openid.buildEndSessionUrl(await config(), {
    post_logout_redirect_uri: `${location.origin}/oauth2/api/logout/callback`,
    state
  });
  window.location.href = logoutUrl.toString();
}

export function consumeAuthReturnTo() {
  const returnTo = safeReturnTo(sessionStorage.getItem(apiAuthReturnToKey));
  sessionStorage.removeItem(apiAuthReturnToKey);
  return returnTo;
}

function saveToken(response: openid.TokenEndpointResponse & openid.TokenEndpointResponseHelpers) {
  if (!response.refresh_token) {
    throw new Error('Response has no refresh_token');
  }

  if (!response.expires_in) {
    throw new Error('Response has no expires_in');
  }

  const expiry = Date.now() + response.expires_in * 1000;

  apiToken.set(response.access_token);
  apiTokenRefresh.set(response.refresh_token);
  apiTokenExpiry.set(expiry);

  const claims = response.claims();
  if (claims) {
    apiTokenClaims.set(claims);
  }
}

export async function getToken(url: URL) {
  // stored in the previous step
  const codeVerifier = sessionStorage.getItem('apiAuthCodeVerifier');
  if (!codeVerifier) {
    throw new Error('No OAuth2 code verifer set');
  }
  sessionStorage.removeItem('apiAuthCodeVerifier');

  const state = sessionStorage.getItem('apiAuthState');
  if (!state) {
    throw new Error('No OAuth2 state set');
  }
  sessionStorage.removeItem('apiAuthState');

  const response = await openid.authorizationCodeGrant(await config(), url, {
    pkceCodeVerifier: codeVerifier,
    expectedState: state
  });

  saveToken(response);
}

export async function refreshToken() {
  const refreshToken = get(apiTokenRefresh);
  if (!refreshToken) {
    throw new Error('No refresh token');
  }

  const response = await openid.refreshTokenGrant(await config(), refreshToken);

  saveToken(response);
}
