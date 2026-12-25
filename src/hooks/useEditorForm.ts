import { useEffect, useMemo, useState } from 'react';
import { api } from '../../convex/_generated/api';
import type { EntityRecord, Language, MediaItem } from '../types';
import { artifactSaveArgs, artifactTexts, exhibitionSaveArgs, exhibitionTexts, LANGUAGES } from '../utils/contentRecord';
import { mediaRows, rowsToMedia, splitMedia, type MediaKind } from '../utils/editorMedia';
import { askToConfirm, clearNotice, notify } from '../utils/feedback';
import { allFields, SHOWN_AT_FIRST, type ItemType } from '../utils/itemFields';
import { translationHashKey } from '../utils/translationUtils';
import { useAssetValidation } from './useAssetValidation';
import { useContentTranslation } from './useContentTranslation';
import { useLanguage } from './useLanguage';
import { ContentConflictError, ContentQRCodeError, useProtectedMutation } from './useProtectedMutation';

export interface EditorConfig {
  type: ItemType;
  /** The stored item with all languages. Missing for a new one. Later versions do not touch the draft. */
  stored?: EntityRecord;
  onBack: (saved?: boolean) => void;
  /** Told whether leaving the editor now would lose work. */
  onUnsavedChange?: (unsaved: boolean) => void;
}

/** The draft of one exhibition or artifact. Use a new component (key) for another item. */
export function useEditorForm({ type, stored, onBack, onUnsavedChange }: EditorConfig) {
  const { t } = useLanguage();
  const { isTranslating, translationProgress, translateFields } = useContentTranslation();
  const { isValidating, validationErrors, validateAssets, setValidationErrors } = useAssetValidation();
  const saveExhibition = useProtectedMutation(api.exhibitions.save);
  const removeExhibition = useProtectedMutation(api.exhibitions.remove);
  const saveArtifact = useProtectedMutation(api.artifacts.save);
  const removeArtifact = useProtectedMutation(api.artifacts.remove);

  const [loaded] = useState<EntityRecord>(() => ({
    ...stored,
    enabledAttributes: stored ? stored.enabledAttributes || allFields(type) : SHOWN_AT_FIRST[type],
  }));
  const isNew = !stored;
  // The media in the draft is only what the curator added. What stands in a text is read from the text.
  const [draft, setDraft] = useState<EntityRecord>(() => ({ ...loaded, media: splitMedia(loaded).own }));
  const [descriptions, setDescriptions] = useState<Record<string, string>>(() => splitMedia(loaded).descriptions);
  const media = useMemo(() => mediaRows(draft, descriptions), [draft, descriptions]);
  const formData = useMemo<EntityRecord>(() => ({ ...draft, media: rowsToMedia(media) }), [draft, media]);

  const [activeLang, setActiveLang] = useState<Language>('de');
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    onUnsavedChange?.(isDirty || isTranslating);
    return () => onUnsavedChange?.(false);
  }, [isDirty, isTranslating, onUnsavedChange]);

  const edit = (change: (draft: EntityRecord) => EntityRecord) => {
    setIsDirty(true);
    setDraft(change);
  };
  const handleChange = (field: string, value: unknown) => edit(draft => ({ ...draft, [field]: value }));
  const handleTranslationChange = (lang: string, field: string, value: string) => edit(draft => ({
    ...draft,
    translations: { ...draft.translations, [lang]: { ...draft.translations?.[lang], [field]: value } },
  }));
  const handleDetailedContentChange = (lang: string, value: string) => edit(draft => ({
    ...draft,
    detailedContent: { ...draft.detailedContent, [lang]: value },
  }));

  const editOwnMedia = (kind: MediaKind, change: (list: (string | MediaItem)[]) => (string | MediaItem)[]) =>
    edit(draft => ({ ...draft, media: { images: [], videos: [], audio: [], ...draft.media, [kind]: change(draft.media?.[kind] ?? []) } }));
  const addMediaItem = (kind: MediaKind) =>
    editOwnMedia(kind, list => [...list, kind === 'images' ? '' : { url: '', title: '', description: '' }]);
  const removeMediaItem = (kind: MediaKind, index: number) => {
    const own = media[kind][index]?.ownIndex;
    if (own !== undefined) editOwnMedia(kind, list => list.filter((_, position) => position !== own));
  };
  const handleMediaChange = (kind: MediaKind, index: number, field: keyof MediaItem, value: string) => {
    const row = media[kind][index];
    if (!row) return;
    if (row.ownIndex !== undefined) {
      editOwnMedia(kind, list => list.map((item, position) =>
        position !== row.ownIndex ? item : typeof item === 'string' ? value : { ...item, [field]: value }));
    } else if (field === 'description') {
      setIsDirty(true);
      setDescriptions(all => ({ ...all, [row.url]: value }));
    }
  };

  const translateTo = async (languages: Language[], failed: string) => {
    const fields = (type === 'exhibition' ? exhibitionTexts : artifactTexts)(formData);
    if (fields.length === 0) return notify(t('noGermanContent'));
    if (languages.length > 1 && !await askToConfirm(t('confirmOverwrite'), t('translateAll'))) return;

    const existing = Object.fromEntries(LANGUAGES.map(lang =>
      [lang, { ...formData.translations?.[lang], detailed: formData.detailedContent?.[lang] }]));
    try {
      await translateFields(fields, languages, (lang, field, kind, value, hash) => {
        if (kind === 'translation') handleTranslationChange(lang, field, value);
        else handleDetailedContentChange(lang, value);
        edit(draft => ({ ...draft, _hashes: { ...draft._hashes, [translationHashKey(lang, field)]: hash } }));
      }, formData._hashes || {}, existing);
    } catch {
      notify(t(failed));
    }
  };

  /** Write to the server. The editor closes on success and stays open with the draft otherwise. */
  const write = async (action: () => Promise<unknown>, failed: string) => {
    try {
      await action();
      onBack(true);
    } catch (error) {
      if (error instanceof ContentConflictError) {
        setValidationErrors([t('contentChangedReload')]);
        notify(t('contentChangedReload'));
        return;
      }
      if (error instanceof ContentQRCodeError) {
        setValidationErrors([t('qrCodeAlreadyAssigned')]);
        notify(t('qrCodeAlreadyAssigned'));
        return;
      }
      console.error('Error writing content:', error);
      notify(t(failed));
    }
  };
  const version = { expectedRevision: loaded.revision ?? 0, expectedDocumentId: loaded.documentId };

  const handleSave = async () => {
    if (isTranslating || isSaving) return;
    clearNotice();
    setIsSaving(true);
    try {
      if (!await validateAssets(formData)) {
        notify(t('validationErrors'));
        return;
      }
      const slug = loaded.id ?? (formData.id || '').toLowerCase();
      const options = {
        ...(isNew ? { createOnly: true } : { createOnly: false, ...version }),
        removeLanguages: Object.keys(loaded.translations || {}).filter(lang => !formData.translations?.[lang]?.title),
      };
      await write(() => type === 'exhibition'
        ? saveExhibition({ ...exhibitionSaveArgs(formData, slug), ...options })
        : saveArtifact({ ...artifactSaveArgs(formData, slug), ...options }), 'errorSaving');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!loaded.id || isTranslating || isSaving) return;
    if (!await askToConfirm(t(type === 'exhibition' ? 'deleteExhibitionConfirm' : 'deleteArtifactConfirm'), t('delete'))) return;
    clearNotice();
    const args = { slug: loaded.id, ...version };
    await write(() => type === 'exhibition' ? removeExhibition(args) : removeArtifact(args), 'errorDeleting');
  };

  return {
    formData, media, isNew,
    activeLang, setActiveLang,
    isTranslating, translationProgress, isSaving,
    isValidating, validationErrors, setValidationErrors,
    handleChange, handleTranslationChange, handleDetailedContentChange,
    handleMediaChange, addMediaItem, removeMediaItem,
    handleTranslate: () => translateTo([activeLang], 'translationFailed'),
    handleTranslateAll: () => translateTo(LANGUAGES.filter(lang => lang !== 'de'), 'someTranslationsFailed'),
    handleSave, handleDelete,
  };
}
