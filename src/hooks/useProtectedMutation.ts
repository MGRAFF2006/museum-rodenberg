import { useCallback } from 'react';
import { getFunctionName, type FunctionReference, type FunctionArgs, type FunctionReturnType } from 'convex/server';
import { authFetch } from '../utils/auth';

export class ContentConflictError extends Error {
  readonly code = 'STALE_CONTENT';
}

export class ContentQRCodeError extends Error {
  readonly code = 'QR_CONFLICT';
}

export class AssetInUseError extends Error {
  constructor(readonly usedBy: string[]) {
    super('Asset is still in use');
  }
}

/** Browser sessions go to Express; the server credential never reaches the client. */
export function useProtectedMutation<Mutation extends FunctionReference<'mutation'>>(mutation: Mutation) {
  const operation = getFunctionName(mutation);
  return useCallback(async (args: Omit<FunctionArgs<Mutation>, 'serverSecret'>): Promise<FunctionReturnType<Mutation>> => {
    const response = await authFetch('/api/content-write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation, args }),
    });
    if (response.status === 409) {
      const conflict = await response.json().catch(() => null);
      if (conflict?.code === 'QR_CONFLICT') throw new ContentQRCodeError('QR code is already assigned to another item.');
      if (conflict?.code === 'ASSET_IN_USE') throw new AssetInUseError(conflict.usedBy);
      if (conflict?.code === 'STALE_CONTENT') throw new ContentConflictError('Content changed. Reopen it before saving.');
    }
    if (!response.ok) throw new Error(response.status === 401 ? 'Please log in again' : 'Failed to write content');
    const data = await response.json();
    return data.result;
  }, [operation]);
}
