import { useProtectedMutation } from './useProtectedMutation';
import { useCallback } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Asset } from '../types';
import { authFetch } from '../utils/auth';

export const useAssets = () => {
  // Reactive asset list from Convex
  const convexAssets = useQuery(api.assets.list);
  const saveAssetMutation = useProtectedMutation(api.assets.save);
  const removeAssetMutation = useProtectedMutation(api.assets.remove);

  const isLoading = convexAssets === undefined;

  // Build the assets array and map from Convex data
  const assetsMap: Record<string, Asset> = {};
  if (convexAssets) {
    for (const a of convexAssets) {
      assetsMap[a.assetId] = {
        id: a.assetId,
        name: a.name,
        alt: a.alt,
        url: a.url,
        type: a.type,
      };
    }
  }

  // fetchAssets is now a no-op (Convex auto-updates), kept for API compat
  const fetchAssets = useCallback(async () => {
    // Convex subscriptions auto-update
  }, []);

  const saveAsset = (asset: Asset) => saveAssetMutation({
    assetId: asset.id,
    name: asset.name,
    alt: asset.alt,
    url: asset.url,
    type: asset.type,
  });

  const deleteFile = async (asset: Asset) => {
    const response = await authFetch(`/api/delete-image?path=${encodeURIComponent(asset.url)}`, { method: 'DELETE' });
    if (!response.ok) throw new Error(`Failed to delete file: ${response.status}`);
  };

  /** Upload files and register them in the library. Throws unless every file is usable. */
  const uploadAssets = async (files: Iterable<File>): Promise<Asset[]> => {
    const formData = new FormData();
    for (const file of files) formData.append('file', file);
    const response = await authFetch('/api/upload-media', { method: 'POST', body: formData });
    if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
    const { assets } = await response.json() as { assets: Asset[] };
    if (!assets?.length) throw new Error('Upload returned no files');
    let registered = 0;
    try {
      for (const asset of assets) {
        await saveAsset(asset);
        registered++;
      }
    } catch (error) {
      // Files without a library entry could never be found or removed again.
      await Promise.allSettled(assets.slice(registered).map(deleteFile));
      throw error;
    }
    return assets;
  };

  const deleteAsset = async (asset: Asset) => {
    // The backend refuses this while the asset is in use, so the file must go last.
    await removeAssetMutation({ assetId: asset.id });
    try {
      await deleteFile(asset);
    } catch (error) {
      // Keep the entry so that the curator can try again.
      await saveAsset(asset);
      throw error;
    }
  };

  const resolveAsset = (idOrUrl: string): Asset | undefined => {
    if (assetsMap[idOrUrl]) return assetsMap[idOrUrl];
    // Fallback if it's already a URL
    return Object.values(assetsMap).find(a => a.url === idOrUrl);
  };

  return {
    assets: Object.values(assetsMap),
    assetsMap,
    isLoading,
    fetchAssets,
    saveAsset,
    uploadAssets,
    deleteAsset,
    resolveAsset
  };
};
