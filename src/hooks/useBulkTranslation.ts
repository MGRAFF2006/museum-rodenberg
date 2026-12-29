import { useCallback, useEffect, useRef, useState } from 'react';
import { useConvex } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { EntityRecord } from '../types';
import { artifactSaveArgs, artifactTexts, exhibitionSaveArgs, exhibitionTexts, LANGUAGES } from '../utils/contentRecord';
import { convexArtifactToRaw, convexExhibitionToRaw } from '../utils/convexConverters';
import { getToken, renewSession } from '../utils/auth';
import { translateField } from '../utils/translationUtils';
import { useProtectedMutation } from './useProtectedMutation';

export interface BulkItem { type: 'exhibition' | 'artifact'; id: string; title: string }
export interface BulkResult { saved: number; failed: string[]; unreachable: boolean }

/** Translates whole records one after another, saving each before the next. */
export function useBulkTranslation() {
  const convex = useConvex();
  const saveExhibition = useProtectedMutation(api.exhibitions.save);
  const saveArtifact = useProtectedMutation(api.artifacts.save);
  const [progress, setProgress] = useState<{ current: number; total: number; title: string } | null>(null);
  const run = useRef(new AbortController());
  useEffect(() => () => run.current.abort(), []);

  const translateAll = useCallback(async (items: BulkItem[]): Promise<BulkResult> => {
    const result: BulkResult = { saved: 0, failed: [], unreachable: false };
    const { signal } = run.current = new AbortController();
    try {
      for (const [index, item] of items.entries()) {
        if (signal.aborted) return result;
        setProgress({ current: index + 1, total: items.length, title: item.title });
        // Lists only carry the current language and no long texts, so load the full record.
        let record: EntityRecord | null;
        try {
          record = await loadRecord(item);
        } catch (error) {
          console.error('Bulk translation could not load:', item.id, error);
          result.failed.push(item.title);
          if (!getToken()) return result; // Nobody logged in again. The next item would only ask once more.
          continue;
        }
        if (signal.aborted) return result;
        const fields = record ? (item.type === 'exhibition' ? exhibitionTexts : artifactTexts)(record) : [];
        if (!record || !fields.some(field => field.key === 'title')) continue; // A translation needs a title.

        const translated: EntityRecord = {
          ...record, translations: { ...record.translations }, detailedContent: { ...record.detailedContent },
        };
        try {
          for (const language of LANGUAGES.filter(language => language !== 'de')) {
            for (const field of fields) {
              const text = await translateField(field.text, language, field.isMarkdown, undefined, signal);
              if (field.type === 'detailed') translated.detailedContent![language] = text;
              else translated.translations![language] = { ...translated.translations![language], [field.key]: text };
            }
          }
        } catch (error) {
          if (signal.aborted) return result;
          console.error('Bulk translation stopped:', error);
          result.failed.push(item.title);
          result.unreachable = true;
          return result;
        }
        if (signal.aborted) return result;

        try {
          const revision = { expectedRevision: record.revision ?? 0, expectedDocumentId: record.documentId };
          if (item.type === 'exhibition') await saveExhibition({ ...exhibitionSaveArgs(translated, item.id), ...revision });
          else await saveArtifact({ ...artifactSaveArgs(translated, item.id), ...revision });
          result.saved++;
        } catch (error) {
          // For example someone else changed this record meanwhile; the others can still be saved.
          console.error('Bulk translation not saved:', item.id, error);
          result.failed.push(item.title);
          if (!getToken()) return result;
        }
      }
      return result;
    } finally {
      setProgress(null);
    }

    async function loadRecord({ type, id }: Pick<BulkItem, 'type' | 'id'>): Promise<EntityRecord | null> {
      const session = getToken();
      const query = { slug: id, session: session ?? '' };
      const record = type === 'exhibition'
        ? await convex.query(api.exhibitions.getForEditing, query).then(found => typeof found === 'object' && found ? convexExhibitionToRaw(found) : found)
        : await convex.query(api.artifacts.getForEditing, query).then(found => typeof found === 'object' && found ? convexArtifactToRaw(found) : found);
      if (record !== 'LOGIN_REQUIRED') return record;
      if (signal.aborted) return null;
      if (!await renewSession(session)) throw new Error('Login required');
      return signal.aborted ? null : loadRecord({ type, id });
    }
  }, [convex, saveExhibition, saveArtifact]);

  return { progress, translateAll, stop: () => run.current.abort() };
}
