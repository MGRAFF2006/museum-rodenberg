import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Artifact, Exhibition } from '../types';
import { convexArtifactToRaw, convexExhibitionToRaw } from '../utils/convexConverters';
import { getTranslatedContent } from '../utils/translationUtils';
import { useContentData } from './useContentData';
import { useLanguage } from './useLanguage';
import { useSession } from './useSession';

type Items = { exhibition: Exhibition; artifact: Artifact };

/** A complete record as a visitor sees it, with its long text. Undefined while loading, null when it does not exist. */
export function usePublicItem<Type extends keyof Items>(type: Type, slug: string): Items[Type] | null | undefined {
  const { currentLanguage } = useLanguage();
  const { resolveAsset } = useContentData();
  const query = { slug, session: useSession() };
  const exhibition = useQuery(api.exhibitions.getBySlug, type === 'exhibition' ? query : 'skip');
  const artifact = useQuery(api.artifacts.getBySlug, type === 'artifact' ? query : 'skip');
  const raw = type === 'exhibition'
    ? exhibition && convexExhibitionToRaw(exhibition)
    : artifact && convexArtifactToRaw(artifact);
  return raw && getTranslatedContent(raw, currentLanguage, 'de', resolveAsset) as Items[Type];
}
