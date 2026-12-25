import React, { createContext, useContext, useCallback, useMemo, ReactNode } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { useLanguage } from '../hooks/useLanguage';
import { useSession } from '../hooks/useSession';
import { getTranslatedContent } from '../utils/translationUtils';
import {
  convexExhibitionToRaw,
  convexArtifactToRaw,
  type ConvexExhibition,
  type ConvexArtifact,
  type ConvexAsset,
} from '../utils/convexConverters';
import type { Exhibition, Artifact, Asset } from '../types';

// ── Types ────────────────────────────────────────────────────────

interface ContentContextType {
  exhibitions: Exhibition[];
  artifacts: Artifact[];
  assets: Record<string, Asset>;
  featuredExhibitionId: string;
  getExhibitionById: (id: string) => Exhibition | undefined;
  getArtifactById: (id: string) => Artifact | undefined;
  getArtifactsByExhibition: (exhibitionId: string) => Artifact[];
  findByQRCode: (qrCode: string) => { type: 'artifact' | 'exhibition' | null; item: Artifact | Exhibition | null };
  resolveAsset: (idOrUrl: string) => Asset | undefined;
  isLoading: boolean;
}

const ContentContext = createContext<ContentContextType | undefined>(undefined);

// ── Provider ─────────────────────────────────────────────────────

export const ContentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { currentLanguage } = useLanguage();
  const session = useSession();

  // Language-filtered queries — only fetch current language + de fallback.
  // This sends ~1/7th the translation data vs the full list query.
  // DetailedContent is stripped server-side (only needed on detail pages).
  const convexExhibitions = useQuery(
    api.exhibitions.listForLanguage,
    { language: currentLanguage, session }
  ) as ConvexExhibition[] | undefined;
  const convexArtifacts = useQuery(
    api.artifacts.listForLanguage,
    { language: currentLanguage, session }
  ) as ConvexArtifact[] | undefined;
  const convexAssets = useQuery(api.assets.list) as ConvexAsset[] | undefined;
  const featuredSlug = useQuery(api.exhibitions.getFeatured) as string | null | undefined;

  const isLoading = convexExhibitions === undefined
    || convexArtifacts === undefined
    || convexAssets === undefined;

  // Build asset lookup maps — both by ID and by URL for O(1) resolveAsset
  const { assetsMap, urlToAsset } = useMemo(() => {
    if (!convexAssets) return { assetsMap: {} as Record<string, Asset>, urlToAsset: new Map<string, Asset>() };
    const byId: Record<string, Asset> = {};
    const byUrl = new Map<string, Asset>();
    for (const a of convexAssets) {
      const asset: Asset = {
        id: a.assetId,
        name: a.name,
        alt: a.alt,
        url: a.url,
        type: a.type,
      };
      byId[a.assetId] = asset;
      byUrl.set(a.url, asset);
    }
    return { assetsMap: byId, urlToAsset: byUrl };
  }, [convexAssets]);

  const resolveAsset = useCallback((idOrUrl: string): Asset | undefined => {
    if (!idOrUrl) return undefined;
    // O(1) lookup by asset ID
    if (assetsMap[idOrUrl]) return assetsMap[idOrUrl];
    // O(1) lookup by URL (was previously O(n) linear scan)
    return urlToAsset.get(idOrUrl);
  }, [assetsMap, urlToAsset]);

  const exhibitions = useMemo(() => (convexExhibitions ?? []).map(exhibition =>
    getTranslatedContent(convexExhibitionToRaw(exhibition), currentLanguage, 'de', resolveAsset) as Exhibition
  ), [convexExhibitions, currentLanguage, resolveAsset]);

  const artifacts = useMemo(() => (convexArtifacts ?? []).map(artifact =>
    getTranslatedContent(convexArtifactToRaw(artifact), currentLanguage, 'de', resolveAsset) as Artifact
  ), [convexArtifacts, currentLanguage, resolveAsset]);

  const featuredExhibitionId = featuredSlug ?? '';

  const getExhibitionById = useCallback((id: string): Exhibition | undefined => {
    return exhibitions.find(ex => ex.id === id);
  }, [exhibitions]);

  const getArtifactById = useCallback((id: string): Artifact | undefined => {
    return artifacts.find(art => art.id === id);
  }, [artifacts]);

  const getArtifactsByExhibition = useCallback((exhibitionId: string): Artifact[] => {
    const exhibition = exhibitions.find(ex => ex.id === exhibitionId);
    const listedIds = exhibition?.artifacts || [];
    // The list only gives the order; objects missing from it come last.
    const position = (art: Artifact) => {
      const index = listedIds.indexOf(art.id);
      return index === -1 ? listedIds.length : index;
    };

    return artifacts
      .filter(art => art.exhibition === exhibitionId)
      .sort((a, b) => position(a) - position(b));
  }, [exhibitions, artifacts]);

  const findByQRCode = useCallback<ContentContextType['findByQRCode']>((qrCode) => {
    const unknown = { type: null, item: null };
    if (/^https?:\/\//i.test(qrCode.trim())) {
      let url: URL;
      try {
        url = new URL(qrCode);
      } catch {
        return unknown;
      }
      if (url.origin !== window.location.origin || url.username || url.password) return unknown;

      // Resolve only a collection record. The router never receives the scanned URL.
      const [, type, id] = /^\/(artifact|exhibition)\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname) ?? [];
      const artifact = type === 'artifact' && getArtifactById(id);
      if (artifact) return { type: 'artifact', item: artifact };
      const exhibition = type === 'exhibition' && getExhibitionById(id);
      return exhibition ? { type: 'exhibition', item: exhibition } : unknown;
    }

    const artifact = artifacts.find(a => a.qrCode === qrCode);
    if (artifact) return { type: 'artifact', item: artifact };
    const exhibition = exhibitions.find(e => e.qrCode === qrCode);
    return exhibition ? { type: 'exhibition', item: exhibition } : unknown;
  }, [artifacts, exhibitions, getArtifactById, getExhibitionById]);

  const value: ContentContextType = {
    exhibitions,
    artifacts,
    assets: assetsMap,
    featuredExhibitionId,
    getExhibitionById,
    getArtifactById,
    getArtifactsByExhibition,
    findByQRCode,
    resolveAsset,
    isLoading,
  };

  // No longer blocks rendering — children render immediately with empty arrays
  // while Convex data loads. The app shell (header, navigation) appears instantly.
  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  );
};

export const useContent = () => {
  const context = useContext(ContentContext);
  if (context === undefined) {
    throw new Error('useContent must be used within a ContentProvider');
  }
  return context;
};
