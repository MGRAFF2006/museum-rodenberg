import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Edit2, LogOut, Image as ImageIcon, FileText, Languages, Loader2, QrCode } from 'lucide-react';

import { useBulkTranslation } from '../../hooks/useBulkTranslation';
import { useContentData } from '../../hooks/useContentData';
import { useLanguage } from '../../hooks/useLanguage';
import { askToConfirm, notify } from '../../utils/feedback';
import { MediaLibrary } from './MediaLibrary';

interface AdminDashboardProps {
  onLogout: () => void;
  onPrintLabels: () => void;
  onEditExhibition: (id: string) => void;
  onEditArtifact: (id: string) => void;
  onAddExhibition: () => void;
  onAddArtifact: () => void;
  /** Told whether leaving the page now would stop running work. */
  onBusyChange?: (busy: boolean) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onLogout,
  onPrintLabels,
  onEditExhibition,
  onEditArtifact,
  onAddExhibition,
  onAddArtifact,
  onBusyChange,
}) => {
  const { exhibitions, artifacts } = useContentData();
  const { t } = useLanguage();
  const bulk = useBulkTranslation();
  const [selectedExhibitionId, setSelectedExhibitionId] = useState<string | null>(null);
  const isTranslating = bulk.progress !== null;

  useEffect(() => {
    onBusyChange?.(isTranslating);
    return () => onBusyChange?.(false);
  }, [isTranslating, onBusyChange]);

  const filteredArtifacts = useMemo(() => {
    if (!selectedExhibitionId) return artifacts;
    return artifacts.filter(art => art.exhibition === selectedExhibitionId);
  }, [artifacts, selectedExhibitionId]);

  const handleTranslateAll = async () => {
    if (!await askToConfirm(t('bulkTranslateConfirm'), t('translateAll'))) return;
    const { saved, failed, unreachable } = await bulk.translateAll([
      ...exhibitions.map(({ id, title }) => ({ type: 'exhibition' as const, id, title })),
      ...artifacts.map(({ id, title }) => ({ type: 'artifact' as const, id, title })),
    ]);
    notify([
      unreachable && t('bulkTranslateStopped'),
      saved + failed.length === 0 && !unreachable ? t('bulkTranslateNothing') : `${t('bulkTranslateDone')} ${saved}`,
      failed.length > 0 && `${t('bulkTranslateFailed')} ${failed.join(', ')}`,
    ].filter(Boolean).join('\n'));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-serif font-bold text-neutral-900">
            {t('adminTitle')}
          </h1>
          <button
            onClick={handleTranslateAll}
            disabled={isTranslating}
            className="mt-2 flex items-center text-sm text-primary-600 hover:text-primary-700 disabled:opacity-50"
          >
            {isTranslating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Languages className="h-4 w-4 mr-2" />
            )}
            {t('translateAll')}
          </button>
          <button
            onClick={onPrintLabels}
            className="mt-2 flex items-center text-sm text-primary-600 hover:text-primary-700"
          >
            <QrCode className="h-4 w-4 mr-2" />
            {t('printLabels')}
          </button>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center text-neutral-600 hover:text-red-600 transition-colors"
        >
          <LogOut className="h-5 w-5 mr-2" />
          {t('logout')}
        </button>
      </div>

      {bulk.progress && (
        <div role="status" className="mb-8 bg-white p-4 rounded-xl shadow-sm border border-neutral-200">
          <div className="flex justify-between items-center gap-4 mb-2">
            <span className="text-sm font-medium text-neutral-700">
              {t('bulkTranslationProgress')} {bulk.progress.current} / {bulk.progress.total}: {bulk.progress.title}
            </span>
            <button onClick={bulk.stop} className="text-sm text-primary-600 hover:text-primary-700 focus-ring-sm">
              {t('stopTranslation')}
            </button>
          </div>
          <progress className="w-full" value={bulk.progress.current - 1} max={bulk.progress.total} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Exhibitions Management (Sidebar) */}
        <section className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 lg:col-span-1">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center">
              <FileText className="h-5 w-5 mr-2 text-primary-600" />
              {t('exhibitions')}
            </h2>
            <button
              onClick={onAddExhibition}
              className="p-1 text-primary-600 hover:bg-primary-50 rounded transition-colors"
              title={t('addExhibition')}
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => setSelectedExhibitionId(null)}
              className={`w-full flex items-center p-3 rounded-lg transition-colors border ${
                selectedExhibitionId === null 
                  ? 'bg-primary-50 border-primary-200 text-primary-900' 
                  : 'bg-white border-transparent hover:bg-neutral-50 text-neutral-600'
              }`}
            >
              <div className="h-10 w-10 rounded bg-neutral-200 flex items-center justify-center mr-3">
                <FileText className="h-5 w-5" />
              </div>
              <span className="font-medium text-left">{t('allArtifacts')}</span>
            </button>
            {exhibitions.map((ex) => (
              <div
                key={ex.id}
                className={`group flex items-center justify-between p-3 rounded-lg transition-colors border ${
                  selectedExhibitionId === ex.id 
                    ? 'bg-primary-50 border-primary-200 text-primary-900' 
                    : 'bg-white border-transparent hover:bg-neutral-50 text-neutral-600'
                }`}
              >
                <button 
                  onClick={() => setSelectedExhibitionId(ex.id)}
                  className="flex-1 flex items-center text-left overflow-hidden"
                >
                  <img
                    src={ex.image}
                    alt=""
                    className="h-10 w-10 rounded object-cover mr-3 bg-neutral-200"
                  />
                  <span className="font-medium truncate">{ex.title}</span>
                  {ex.isDraft && <span className="badge badge-accent ml-2">{t('draft')}</span>}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); onEditExhibition(ex.id); }}
                    className="p-1 text-neutral-500 hover:text-primary-600 focus-ring-sm"
                    title={`${t('edit')}: ${ex.title}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Artifacts Management (Main) */}
        <section className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 lg:col-span-2">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center">
              <ImageIcon className="h-5 w-5 mr-2 text-accent-600" />
              {selectedExhibitionId 
                ? exhibitions.find(e => e.id === selectedExhibitionId)?.title 
                : t('artifacts')}
            </h2>
            <button
              onClick={onAddArtifact}
              className="btn btn-accent btn-sm"
            >
              <Plus className="h-4 w-4 mr-1" />
              {t('addArtifact')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto pr-2">
            {filteredArtifacts.map((art) => (
              <div
                key={art.id}
                className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg hover:bg-neutral-100 transition-colors border border-neutral-200"
              >
                <div className="flex items-center overflow-hidden">
                  <img
                    src={art.image}
                    alt=""
                    className="h-12 w-12 rounded object-cover mr-3 bg-neutral-200"
                  />
                  <div className="overflow-hidden">
                    <p className="font-medium text-neutral-900 truncate">
                      {art.title}
                    </p>
                    <p className="text-xs text-neutral-500">
                      ID: {art.id}
                      {art.isDraft && <span className="badge badge-accent ml-2">{t('draft')}</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onEditArtifact(art.id)}
                    className="p-2 text-neutral-500 hover:text-primary-600 transition-colors"
                    title={`${t('edit')}: ${art.title}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            {filteredArtifacts.length === 0 && (
              <div className="col-span-full py-12 text-center text-neutral-500">
                {t('noArtifactsInSelection')}
              </div>
            )}
          </div>
        </section>
      </div>

      <MediaLibrary />
    </div>
  );
};
