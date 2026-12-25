import { useSyncExternalStore } from 'react';
import { readJSONPreference, writePreference } from './preferences';

const KEY = 'museum-shortlist';
const VALID_ID = /^[A-Za-z0-9_-]+$/;
const cleaned = (ids: unknown): string[] =>
  Array.isArray(ids) ? [...new Set(ids.filter(id => typeof id === 'string' && VALID_ID.test(id)))] : [];

// Kept in memory as well, so that the list works for this visit when nothing can be stored.
let ids = cleaned(readJSONPreference(KEY));
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());

// Another tab changed the list.
window.addEventListener('storage', event => {
  if (event.key !== KEY && event.key !== null) return;
  ids = cleaned(readJSONPreference(KEY));
  notify();
});

export function setShortlist(next: string[]) {
  ids = cleaned(next);
  writePreference(KEY, JSON.stringify(ids));
  notify();
}

export const toggleShortlisted = (id: string) =>
  setShortlist(ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]);

/** IDs of the artifacts this visitor wants to remember, only stored in their own browser. */
export const useShortlist = () => useSyncExternalStore(
  listener => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  () => ids,
);

export const shortlistPath = (list: string[]) => `/shortlist?${new URLSearchParams({ ids: list.join(' ') })}`;
export const idsFromLink = (value: string | null) => value === null ? null : cleaned(value.split(' '));
