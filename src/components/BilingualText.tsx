import React, { useSyncExternalStore } from 'react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { useLanguage, type Language } from '../hooks/useLanguage';
import { readPreference, writePreference } from '../utils/preferences';
import { splitMarkdown } from '../utils/translationUtils';

const KEY = 'museum-bilingual';
let isBilingual = readPreference(KEY) === 'true';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** One choice for every text, kept for the next visit. */
export function setBilingual(value: boolean) {
  isBilingual = value;
  writePreference(KEY, String(value));
  listeners.forEach(listener => listener());
}

interface BilingualTextProps {
  content: string;
  /** Language the content is written in; may differ from the interface. */
  language: Language;
  /** The German text a translation was made from. */
  german?: string;
  onMediaClick?: React.ComponentProps<typeof MarkdownRenderer>['onMediaClick'];
}

/** A curator's text. Visitors can put the German original beside its translation. */
export const BilingualText: React.FC<BilingualTextProps> = ({ content, language, german, onMediaClick }) => {
  const { t } = useLanguage();
  const showGerman = useSyncExternalStore(subscribe, () => isBilingual);
  const text = <div lang={language}><MarkdownRenderer content={content} onMediaClick={onMediaClick} /></div>;
  if (language === 'de' || !german?.trim()) return text;

  return (
    <>
      <button
        onClick={() => setBilingual(!showGerman)}
        aria-pressed={showGerman}
        className={`mb-4 px-3 py-1.5 rounded-md border border-primary-600 text-body-sm font-medium transition-colors focus-ring-sm ${showGerman ? 'bg-primary-700 text-on-primary' : 'text-primary-700 hover:bg-primary-50'}`}
      >
        {t('showGerman')}
      </button>
      {showGerman ? (
        <div className="grid gap-6 md:grid-cols-2">
          {text}
          {/* Pictures and recordings are already beside it. */}
          <div lang="de" className="border-t pt-4 md:border-t-0 md:pt-0 md:border-l md:pl-6 border-neutral-200">
            <MarkdownRenderer content={splitMarkdown(german).filter(({ type }) => type === 'text').map(block => block.content).join('')} />
          </div>
        </div>
      ) : text}
    </>
  );
};
