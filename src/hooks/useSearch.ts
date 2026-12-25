import { useMemo } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Exhibition, Artifact } from '../types';
import { useLanguage } from './useLanguage';

const EXHIBITION_FIELDS = ['title', 'subtitle', 'description', 'dateRange', 'location', 'curator', 'organizer', 'sponsor', 'tags'];
const ARTIFACT_FIELDS = ['title', 'artist', 'period', 'description', 'significance', 'materials', 'provenance', 'tags'];
/** Shorter texts are in nearly every long text. */
const MIN_LONG_TEXT_QUERY = 3;

/** Everything visitors can read about an item. Fields a curator has hidden are already missing here. */
export const useSearch = (query: string, exhibitions: Exhibition[], artifacts: Artifact[]) => {
  const { currentLanguage } = useLanguage();
  const wanted = query.trim().toLowerCase();
  const inLongTexts = useQuery(
    api.search.inLongTexts,
    wanted.length >= MIN_LONG_TEXT_QUERY ? { query: wanted, language: currentLanguage } : 'skip',
  );

  return useMemo(() => {
    const find = <Item extends { id: string; [field: string]: unknown }>(items: Item[], fields: string[], slugs: string[] = []) =>
      wanted ? items.filter(item => slugs.includes(item.id) || fields.some(field =>
        [item[field]].flat().some(text => typeof text === 'string' && text.toLowerCase().includes(wanted)))) : [];
    return {
      exhibitions: find(exhibitions, EXHIBITION_FIELDS, inLongTexts?.exhibitions),
      artifacts: find(artifacts, ARTIFACT_FIELDS, inLongTexts?.artifacts),
      /** Long texts are still being searched. */
      isPending: wanted.length >= MIN_LONG_TEXT_QUERY && inLongTexts === undefined,
    };
  }, [wanted, inLongTexts, exhibitions, artifacts]);
};
