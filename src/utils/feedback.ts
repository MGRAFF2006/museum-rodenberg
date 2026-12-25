import { useSyncExternalStore } from 'react';

/** Messages and questions the app shows itself, instead of the browser's alert and confirm. */
interface Question {
  text: string;
  /** What the confirming button does, for example "Delete". */
  action: string;
  answer: (confirmed: boolean) => void;
}

let state: { notice: string; question: Question | null } = { notice: '', question: null };
const listeners = new Set<() => void>();
const update = (change: Partial<typeof state>) => {
  state = { ...state, ...change };
  listeners.forEach(listener => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Stays until it is closed, replaced or the visitor goes to another page. */
export const notify = (notice: string) => update({ notice });
export const clearNotice = () => notify('');

/** Resolves to false when it is declined, closed or replaced by another question. */
export function askToConfirm(text: string, action: string): Promise<boolean> {
  state.question?.answer(false);
  return new Promise(resolve => {
    const question: Question = {
      text, action,
      answer: confirmed => {
        if (state.question === question) update({ question: null });
        resolve(confirmed);
      },
    };
    update({ question });
  });
}

export const useFeedback = () => useSyncExternalStore(subscribe, () => state);
