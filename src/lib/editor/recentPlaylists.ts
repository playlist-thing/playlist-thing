import { browser } from '$app/env';

const searchParamsKey = 'mostRecentSearchParams';

export function getMostRecentSearchParams() {
  if (!browser) {
    return null;
  }

  return localStorage.getItem(searchParamsKey);
}

export function setMostRecentSearchParams(value: string) {
  if (!browser) {
    return;
  }

  if (localStorage.getItem(searchParamsKey) === value) {
    return;
  }

  localStorage.setItem(searchParamsKey, value);
}
