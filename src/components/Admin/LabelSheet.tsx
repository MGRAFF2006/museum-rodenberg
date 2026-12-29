import React, { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useContentData } from '../../hooks/useContentData';
import { useLanguage } from '../../hooks/useLanguage';
import { fieldLanguage } from '../../utils/translationUtils';

/** The code as one path, so that it prints sharply at any size. */
function QrCode({ text }: { text: string }) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (code.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;
    }
  }
  // Scanners need an empty margin of four modules.
  return (
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} shapeRendering="crispEdges" aria-hidden="true" className="w-[40mm] h-[40mm]">
      <path d={path} />
    </svg>
  );
}

/** Lets the curator choose objects and print labels that open them on a visitor's phone. */
export const LabelSheet: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { exhibitions, artifacts } = useContentData();
  const { currentLanguage, t } = useLanguage();
  // Drafts are not chosen at first, because visitors cannot open them yet.
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map());

  const groups = [
    { name: t('exhibitions'), type: 'exhibition', items: exhibitions },
    { name: t('artifacts'), type: 'artifact', items: artifacts },
  ].map(({ name, type, items }) => ({
    name,
    labels: items.map(item => ({
      path: `/${type}/${encodeURIComponent(item.id)}`, title: item.title, language: fieldLanguage(item, 'title', currentLanguage), isDraft: item.isDraft,
    })),
  }));
  const isChosen = ({ path, isDraft }: { path: string; isDraft?: boolean }) => choices.get(path) ?? !isDraft;
  const chosen = groups.flatMap(group => group.labels).filter(isChosen);

  const choose = (paths: string[], include: boolean) =>
    setChoices(previous => new Map([...previous, ...paths.map(path => [path, include] as const)]));

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 print:p-0 print:max-w-none">
      <div className="print:hidden">
        <button onClick={onBack} className="flex items-center text-neutral-600 hover:text-primary-600 mb-4">
          <ArrowLeft className="h-5 w-5 mr-2" />
          {t('back')}
        </button>
        <h1 className="text-3xl font-serif font-bold text-neutral-900 mb-2">{t('printLabels')}</h1>
        <p className="text-neutral-600 mb-6">
          {t('printLabelsText')} <strong className="break-all">{window.location.origin}</strong>
        </p>
        {groups.map(({ name, labels }) => (
          <fieldset key={name} className="mb-6 bg-white p-4 rounded-xl border border-neutral-200">
            <legend className="font-bold px-2">{name}</legend>
            <div className="flex gap-4 mb-3 text-sm text-primary-600">
              <button type="button" onClick={() => choose(labels.map(label => label.path), true)}>{t('selectAll')}</button>
              <button type="button" onClick={() => choose(labels.map(label => label.path), false)}>{t('selectNone')}</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {labels.map(({ path, title, language, isDraft }) => (
                <label key={path} className="flex items-center gap-2">
                  <input type="checkbox" checked={isChosen({ path, isDraft })} onChange={event => choose([path], event.target.checked)} />
                  <span lang={language}>{title}</span>{' '}
                  {isDraft && <span className="badge badge-accent">{t('draft')}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button onClick={() => window.print()} disabled={chosen.length === 0} className="btn btn-primary mb-8">
          <Printer className="h-4 w-4 mr-2" />
          {t('print')} ({chosen.length})
        </button>
      </div>

      {/* Three labels per row on A4; the dashed line is the cutting line. */}
      <ul aria-label={t('printLabels')} className="paper flex flex-wrap bg-white text-black">
        {chosen.map(({ path, title, language }) => (
          <li key={path} className="w-[60mm] h-[66mm] p-[3mm] flex flex-col items-center justify-between text-center border border-dashed border-neutral-400 break-inside-avoid">
            <span lang={language} className="font-serif font-bold text-[11pt] leading-tight line-clamp-3">{title}</span>
            <QrCode text={window.location.origin + path} />
          </li>
        ))}
      </ul>
    </div>
  );
};
