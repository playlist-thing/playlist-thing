import { redirect, error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

import {
  apiToken,
  apiTokenClaims,
  apiTokenExpiry,
  apiTokenRefresh,
  consumeAuthReturnTo
} from '#lib/auth/api.js';

// We require access to sessionStorage for the logout state
export const ssr = false;

export const load: PageLoad = ({ url }) => {
  const state = url.searchParams.get('state');
  const expectedState = sessionStorage.getItem('apiLogoutState');
  sessionStorage.removeItem('apiLogoutState');

  if (!state || state !== expectedState) {
    error(400, 'Invalid logout state');
  }

  apiToken.set('');
  apiTokenRefresh.set('');
  apiTokenExpiry.set(0);
  apiTokenClaims.set(null);

  redirect(302, consumeAuthReturnTo());
};
