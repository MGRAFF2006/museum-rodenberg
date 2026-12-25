import { useLanguage } from './useLanguage';
import { useContentData } from './useContentData';

/** Describe a gallery image with the curator's alternative text, or its position. */
export function useImageLabel() {
  const { t } = useLanguage();
  const { resolveAsset } = useContentData();
  return (url: string, index: number) => {
    const asset = resolveAsset(url);
    // Uploads start with their file name as alternative text; that describes nothing.
    const description = asset && asset.alt !== asset.name && asset.alt !== asset.id ? asset.alt?.trim() : '';
    return description || `${t('image')} ${index + 1}`;
  };
}
