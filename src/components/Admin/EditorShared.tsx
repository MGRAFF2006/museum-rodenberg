import React, { useId } from 'react';
import { ArrowLeft, Save, Languages, Loader2, Trash2, Plus, X as CloseIcon, Image as ImageIcon } from 'lucide-react';
import type { useEditorForm } from '../../hooks/useEditorForm';
import { useLanguage } from '../../hooks/useLanguage';
import { Language } from '../../types';
import { LANGUAGES } from '../../utils/contentRecord';
import { MEDIA_KINDS, type MediaKind, type MediaRow } from '../../utils/editorMedia';
import { splitMarkdown } from '../../utils/translationUtils';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { AssetSelector } from './AssetSelector';
import { VisualEditor } from './VisualEditor';

type Editor = ReturnType<typeof useEditorForm>;

export const BackButton: React.FC<{ onBack: () => void; disabled?: boolean }> = ({ onBack, disabled }) => {
  const { t } = useLanguage();
  return (
    <button onClick={onBack} disabled={disabled} className="flex items-center text-neutral-600 hover:text-primary-600 transition-colors">
      <ArrowLeft className="h-5 w-5 mr-2" />
      {t('back')}
    </button>
  );
};

export const EditorToolbar: React.FC<{ editor: Editor; onBack: () => void }> = ({ editor, onBack }) => {
  const { t } = useLanguage();
  const { isTranslating, isSaving } = editor;
  const isBusy = isTranslating || isSaving;
  const icon = (Icon: typeof Save, isWorking = false) => isWorking
    ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
    : <Icon className="h-4 w-4 mr-2" />;
  const translateStyle = 'btn btn-secondary flex items-center bg-white border border-neutral-300 hover:bg-neutral-50';
  return (
    <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
      <BackButton onBack={onBack} disabled={isSaving} />
      <div className="flex flex-wrap gap-2">
        {!editor.isNew && (
          <button onClick={editor.handleDelete} disabled={isBusy} className="btn btn-secondary flex items-center bg-white border border-red-200 text-red-600 hover:bg-red-50 mr-4">
            {icon(Trash2)}{t('delete')}
          </button>
        )}
        <button onClick={editor.handleTranslateAll} disabled={isBusy} className={translateStyle}>
          {icon(Languages, isTranslating)}{t('translateAll')}
        </button>
        {editor.activeLang !== 'de' && (
          <button onClick={editor.handleTranslate} disabled={isBusy} className={translateStyle}>
            {icon(Languages, isTranslating)}{t('translate')}
          </button>
        )}
        <button onClick={editor.handleSave} disabled={isBusy} className="btn btn-primary">
          {icon(Save, isSaving)}{t('save')}
        </button>
      </div>
    </div>
  );
};

interface TranslationProgressProps {
  isTranslating: boolean;
  progress: { current: number; total: number };
}

export const TranslationProgress: React.FC<TranslationProgressProps> = ({ isTranslating, progress }) => {
  const { t } = useLanguage();
  if (!isTranslating || progress.total <= 0) return null;
  const pct = Math.round((progress.current / progress.total) * 100);
  return (
    <div className="mb-6 bg-white p-4 rounded-xl shadow-sm border border-neutral-200">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-neutral-700">{t('translate')}...</span>
        <span className="text-sm font-medium text-primary-600">{pct}%</span>
      </div>
      <div className="w-full bg-neutral-200 rounded-full h-2">
        <div className="bg-primary-600 h-2 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-neutral-500">
        {progress.current} {t('searchFor')} {progress.total} {t('segmentsCompleted')}
      </p>
    </div>
  );
};

export const ValidationBanners: React.FC<{ editor: Editor }> = ({ editor }) => {
  const { t } = useLanguage();
  const { isValidating, validationErrors, setValidationErrors } = editor;
  return (<>
    {isValidating && (
      <div className="mb-6 bg-blue-50 p-4 rounded-xl border border-blue-200 flex items-center text-blue-700">
        <Loader2 className="h-5 w-5 mr-3 animate-spin" />
        <span className="text-sm font-medium">{t('validatingAssets')}</span>
      </div>
    )}
    {validationErrors.length > 0 && (
      <div className="mb-6 bg-red-50 p-4 rounded-xl border border-red-200">
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-sm font-bold text-red-800 flex items-center">
            <CloseIcon className="h-4 w-4 mr-2" />
            {t('validationErrors')}
          </h3>
          <button onClick={() => setValidationErrors([])} className="text-xs text-red-600 hover:text-red-800">
            {t('dismiss')}
          </button>
        </div>
        <ul className="list-disc list-inside text-xs text-red-700 space-y-1">
          {validationErrors.map((error, idx) => (
            <li key={idx}>{error}</li>
          ))}
        </ul>
      </div>
    )}
  </>);
};

interface AttributeCheckboxesProps {
  attributes: { id: string; label: string }[];
  enabledAttributes: string[];
  onChange: (enabledAttributes: string[]) => void;
}

export const AttributeCheckboxes: React.FC<AttributeCheckboxesProps> = ({ attributes, enabledAttributes, onChange }) => {
  const { t } = useLanguage();
  return (
  <div className="bg-neutral-50 p-4 rounded-lg border border-neutral-200">
    <h3 className="text-sm font-semibold text-neutral-700 uppercase tracking-wider mb-3">{t('visibleAttributes')}</h3>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {attributes.map(attr => (
        <label key={attr.id} className="flex items-center space-x-2 cursor-pointer group">
          <input
            type="checkbox"
            className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            checked={enabledAttributes.includes(attr.id)}
            onChange={(e) => {
              if (e.target.checked) {
                onChange([...enabledAttributes, attr.id]);
              } else {
                onChange(enabledAttributes.filter(id => id !== attr.id));
              }
            }}
          />
          <span className="text-sm text-neutral-700 group-hover:text-neutral-900">{attr.label}</span>
        </label>
      ))}
    </div>
  </div>
  );
};

interface FieldProps<Value> {
  label: string;
  value?: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}

export const TextField: React.FC<FieldProps<string>> = ({ label, value, onChange, disabled }) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1">{label}</label>
      <input id={id} type="text" className="input w-full px-3 py-2 border rounded-md" value={value || ''} onChange={event => onChange(event.target.value)} disabled={disabled} />
    </div>
  );
};

/** A list with one entry per line. */
export const LinesField: React.FC<{ label: string; values?: string[]; onChange: (values: string[]) => void }> = ({ label, values = [], onChange }) => {
  const { t } = useLanguage();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1">{label}</label>
      <textarea
        id={id}
        aria-describedby={`${id}-hint`}
        className="input w-full px-3 py-2 border rounded-md"
        rows={3}
        value={values.join('\n')}
        onChange={event => onChange(event.target.value.split('\n'))}
      />
      <p id={`${id}-hint`} className="text-xs text-neutral-500">{t('onePerLine')}</p>
    </div>
  );
};

/* ── Media ───────────────────────────────────────────────────── */

const MEDIA = {
  images: { list: 'images', item: 'image', assetType: 'image' },
  videos: { list: 'videos', item: 'videos', assetType: 'video' },
  audio: { list: 'audio', item: 'audio', assetType: 'audio' },
} as const;

export const MediaSection: React.FC<{ editor: Editor }> = ({ editor }) => {
  const { t } = useLanguage();
  return (
    <div className="mt-8 border-t pt-8">
      <h3 className="text-xl font-bold text-neutral-900 mb-4 flex items-center">
        <ImageIcon className="h-5 w-5 mr-2 text-primary-600" />
        {t('media')}
      </h3>
      <div className="space-y-6">
        {MEDIA_KINDS.map(kind => (
          <div key={kind}>
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-sm font-semibold text-neutral-700 uppercase tracking-wider">
                {t(MEDIA[kind].list)}{kind === 'audio' && ` ${t('files')}`}
              </h4>
              <button onClick={() => editor.addMediaItem(kind)} aria-label={`${t(MEDIA[kind].list)}: ${t('add')}`} className="text-xs flex items-center text-primary-600 hover:text-primary-700">
                <Plus className="h-3 w-3 mr-1" /> {t('add')}
              </button>
            </div>
            <div className={kind === 'images' ? 'grid grid-cols-1 sm:grid-cols-2 gap-6' : 'space-y-6'}>
              {editor.media[kind].map((row, index) => (
                <MediaEntry
                  key={index}
                  kind={kind}
                  number={index + 1}
                  row={row}
                  onChange={(field, value) => editor.handleMediaChange(kind, index, field, value)}
                  onRemove={() => editor.removeMediaItem(kind, index)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Media from a text is changed in the text. Only its description belongs to the gallery. */
const MediaEntry: React.FC<{
  kind: MediaKind;
  number: number;
  row: MediaRow;
  onChange: (field: 'url' | 'title' | 'description', value: string) => void;
  onRemove: () => void;
}> = ({ kind, number, row, onChange, onRemove }) => {
  const { t } = useLanguage();
  const isFromText = row.ownIndex === undefined;
  const name = `${t(MEDIA[kind].item)} ${number}`;
  return (
    <div className={`relative group p-4 rounded-lg border border-neutral-200 ${isFromText ? 'bg-neutral-50' : 'bg-white'}`}>
      {!isFromText && (
        <button
          onClick={onRemove}
          aria-label={`${name}: ${t('delete')}`}
          className="absolute top-2 right-2 z-10 text-red-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity bg-white p-1 rounded-full border border-red-200 shadow-sm hover:bg-red-50"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
      <div className="space-y-4">
        <AssetSelector
          label={isFromText ? `${name} (${t('fromContent')})` : name}
          value={row.url}
          onChange={url => onChange('url', url)}
          assetType={MEDIA[kind].assetType}
          disabled={isFromText}
        />
        {kind !== 'images' && (
          <div className="grid gap-3">
            <input type="text" className="input text-sm px-3 py-2 border rounded bg-white" value={row.title} onChange={event => onChange('title', event.target.value)} placeholder={t('title')} aria-label={`${name}: ${t('title')}`} disabled={isFromText} />
            <input type="text" className="input text-sm px-3 py-2 border rounded bg-white" value={row.description} onChange={event => onChange('description', event.target.value)} placeholder={t('description')} aria-label={`${name}: ${t('description')}`} />
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Language Tabs ────────────────────────────────────────────── */

interface LanguageTabsProps {
  activeLang: Language;
  onTabChange: (lang: Language) => void;
}

export const LanguageTabs: React.FC<LanguageTabsProps> = ({ activeLang, onTabChange }) => (
  <div className="flex border-b border-neutral-200 mb-4">
    {LANGUAGES.map(lang => (
      <button
        key={lang}
        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
          activeLang === lang ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700'
        }`}
        onClick={() => onTabChange(lang)}
      >
        {lang.toUpperCase()}
      </button>
    ))}
  </div>
);

/* ── Translatable Fields ──────────────────────────────────────── */

interface TranslatableFieldProps {
  label: string;
  lang: Language;
  value: string;
  /** The German text, shown beside a translation so that both can be compared. */
  german?: string;
  onChange: (value: string) => void;
}

const showsGerman = (lang: Language, german?: string): german is string => lang !== 'de' && !!german?.trim();

export const TranslatableTextField: React.FC<TranslatableFieldProps> = ({ label, lang, value, german, onChange }) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1">{label} ({lang})</label>
      <input
        id={id}
        type="text"
        lang={lang}
        className="input w-full px-3 py-2 border rounded-md"
        value={value}
        aria-describedby={showsGerman(lang, german) ? `${id}-de` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {showsGerman(lang, german) && (
        <p id={`${id}-de`} lang="de" className="mt-1 text-sm text-neutral-600">DE: {german}</p>
      )}
    </div>
  );
};

export const TranslatableMarkdownField: React.FC<TranslatableFieldProps> = ({ label, lang, value, german, onChange }) => (
  <div>
    <label className="block text-sm font-medium text-neutral-700 mb-1">{label} ({lang})</label>
    <div className={showsGerman(lang, german) ? 'grid gap-4 xl:grid-cols-2' : undefined}>
      <div className="min-w-0">
        <VisualEditor content={value} onChange={onChange} />
      </div>
      {showsGerman(lang, german) && (
        <section lang="de" aria-label={`${label} (de)`} tabIndex={0} className="min-w-0 max-h-[32rem] overflow-y-auto rounded-md border border-neutral-200 bg-neutral-50 p-4">
          <p className="mb-2 text-xs font-bold text-neutral-600">DE</p>
          <MarkdownRenderer content={splitMarkdown(german).filter(({ type }) => type === 'text').map(block => block.content).join('')} />
        </section>
      )}
    </div>
  </div>
);
