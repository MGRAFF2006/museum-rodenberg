import { useSyncExternalStore } from 'react';
import { getToken, subscribeToToken } from '../utils/auth';

/** Shows drafts to a logged-in curator when passed to a query. Undefined for visitors. */
export const useSession = () => useSyncExternalStore(subscribeToToken, getToken) ?? undefined;
