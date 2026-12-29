import React, { useEffect, useState } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import { useContentData } from '../../hooks/useContentData';
import { useEditorForm, type EditorConfig } from '../../hooks/useEditorForm';
import { useLanguage } from '../../hooks/useLanguage';
import { useSession } from '../../hooks/useSession';
import type { EntityRecord } from '../../types';
import { renewSession } from '../../utils/auth';
import { convexArtifactToRaw, convexExhibitionToRaw } from '../../utils/convexConverters';
import { ITEM_FIELDS } from '../../utils/itemFields';
import { AssetSelector } from './AssetSelector';
import {
  AttributeCheckboxes, BackButton, EditorToolbar, LanguageTabs, LinesField, MediaSection, TextField,
  TranslatableMarkdownField, TranslatableTextField, TranslationProgress, ValidationBanners,
} from './EditorShared';

interface ItemEditorProps extends Omit<EditorConfig, 'stored'> {
  /** ID of the item, or "new" */
  id: string;
}

/** Loads all languages of an exhibition or artifact, then opens the form with them. */
export const ItemEditor: React.FC<ItemEditorProps> = ({ id, ...config }) => {
  const { t } = useLanguage();
  const { type, onBack } = config;
  const session = useSession();
  const query = id === 'new' ? 'skip' : { slug: id, session: session ?? '' };
  const exhibition = useQuery(api.exhibitions.getForEditing, type === 'exhibition' ? query : 'skip');
  const artifact = useQuery(api.artifacts.getForEditing, type === 'artifact' ? query : 'skip');
  const found = type === 'exhibition' ? exhibition : artifact;

  const needsLogin = found === 'LOGIN_REQUIRED';
  useEffect(() => { if (needsLogin) void renewSession(session ?? null); }, [needsLogin, session]);

  // The form keeps its item even when the session ends or someone deletes it. Saving then says what is wrong.
  const key = `${type}/${id}`;
  const [opened, setOpened] = useState<{ key: string; stored: EntityRecord }>();
  if (opened?.key !== key && found && !needsLogin) {
    const stored = type === 'exhibition' ? convexExhibitionToRaw(found) : convexArtifactToRaw(found);
    setOpened({ key, stored: stored as EntityRecord });
  }

  if (id === 'new') return <ItemForm key={key} {...config} />;
  if (opened?.key === key) return <ItemForm key={key} stored={opened.stored} {...config} />;
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <BackButton onBack={() => onBack()} />
      <p role="status" aria-busy={found === undefined} className="mt-8">
        {needsLogin ? t('loginRequired') : found === null ? t(`${type}NotFound`) : `${t('edit')}…`}
      </p>
    </div>
  );
};

const ItemForm: React.FC<EditorConfig> = config => {
  const { type, onBack } = config;
  const { t } = useLanguage();
  const { exhibitions } = useContentData();
  const editor = useEditorForm(config);
  const { formData, activeLang, isNew, handleChange, handleTranslationChange, handleDetailedContentChange } = editor;
  const title = formData.translations?.de?.title;
  const shown = ITEM_FIELDS[type].filter(({ id }) => formData.enabledAttributes?.includes(id));

  const translated = (field: string, label: string, Field: typeof TranslatableTextField | typeof TranslatableMarkdownField) => (
    <Field
      key={`${field}-${activeLang}`}
      label={t(label)}
      lang={activeLang}
      value={formData.translations?.[activeLang]?.[field] || ''}
      german={formData.translations?.de?.[field]}
      onChange={value => handleTranslationChange(activeLang, field, value)}
    />
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <EditorToolbar editor={editor} onBack={() => onBack()} />
      <TranslationProgress isTranslating={editor.isTranslating} progress={editor.translationProgress} />
      <ValidationBanners editor={editor} />

      {/* Nothing typed while saving would be part of the saved version. */}
      <div {...(editor.isSaving && { inert: '' })} className="space-y-8 bg-white p-6 rounded-xl shadow-sm border border-neutral-200">
        <h2 className="text-2xl font-serif font-bold text-neutral-900 border-b pb-4">
          {isNew ? t(type === 'exhibition' ? 'addExhibition' : 'addArtifact') : `${t('edit')}: ${title || formData.id}`}
        </h2>

        <label className="flex items-center gap-2 font-medium text-neutral-900">
          <input type="checkbox" className="accent-primary-600" checked={!formData.isDraft} onChange={event => handleChange('isDraft', !event.target.checked)} />
          {t('visibleToVisitors')}
        </label>

        <AttributeCheckboxes
          attributes={ITEM_FIELDS[type].map(({ id, label }) => ({ id, label: t(label) }))}
          enabledAttributes={formData.enabledAttributes || []}
          onChange={value => handleChange('enabledAttributes', value)}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TextField label={t('idSlug')} value={formData.id} onChange={value => handleChange('id', value)} disabled={!isNew} />
          {type === 'artifact' && (
            <TextField label={t('qrCodeKey')} value={formData.qrCode} onChange={value => handleChange('qrCode', value)} />
          )}
          <div className="md:col-span-2">
            <AssetSelector label={t('thumbnailImage')} value={formData.image || ''} onChange={url => handleChange('image', url)} assetType="image" />
          </div>
          {type === 'artifact' && (
            <label className="block text-sm font-medium text-neutral-700">
              {t('exhibitions')}
              <select className="input mt-1 w-full px-3 py-2 border rounded-md font-normal" value={formData.exhibition || ''} onChange={event => handleChange('exhibition', event.target.value)}>
                <option value="">{t('none')}</option>
                {exhibitions.map(exhibition => <option key={exhibition.id} value={exhibition.id}>{exhibition.title}</option>)}
              </select>
            </label>
          )}
          {shown.map(({ id, label, kind }) => kind === 'text'
            ? <TextField key={id} label={t(label)} value={formData[id] as string | undefined} onChange={value => handleChange(id, value)} />
            : kind === 'lines' && <LinesField key={id} label={t(label)} values={formData[id] as string[] | undefined} onChange={value => handleChange(id, value)} />)}
        </div>

        {shown.some(({ kind }) => kind === 'media') && <MediaSection editor={editor} />}

        <div className="mt-8">
          <LanguageTabs activeLang={activeLang} onTabChange={editor.setActiveLang} />
          <div className="space-y-4">
            {translated('title', 'title', TranslatableTextField)}
            {shown.filter(({ kind }) => kind === 'translated').map(({ id, label }) => translated(id, label, TranslatableTextField))}
            {translated('description', 'description', TranslatableMarkdownField)}
            {shown.filter(({ kind }) => kind === 'markdown').map(({ id, label }) => id !== 'detailedContent'
              ? translated(id, label, TranslatableMarkdownField)
              : (
                <TranslatableMarkdownField
                  key={`${id}-${activeLang}`}
                  label={t(label)}
                  lang={activeLang}
                  value={formData.detailedContent?.[activeLang] || ''}
                  german={formData.detailedContent?.de}
                  onChange={value => handleDetailedContentChange(activeLang, value)}
                />
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
