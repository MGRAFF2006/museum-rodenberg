import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArtifactCard } from './ArtifactCard';
import { ShareButton } from './ShareButton';
import { useContentData } from '../hooks/useContentData';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';
import { idsFromLink, setShortlist, shortlistPath, useShortlist } from '../utils/shortlist';
import { askToConfirm } from '../utils/feedback';
import type { Artifact } from '../types';

/** The visitor's own list, or one somebody shared with them through a link. */
export const ShortlistPage: React.FC = () => {
  const { getArtifactById } = useContentData();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const own = useShortlist();
  const shared = idsFromLink(searchParams.get('ids'));
  const title = t(shared ? 'sharedShortlist' : 'shortlist');
  usePageTitle(title);
  // Objects can be removed from the collection after someone remembered them.
  const artifacts = (shared ?? own).map(getArtifactById).filter((artifact): artifact is Artifact => !!artifact);

  return (
    <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
      <h1 className="text-heading-xl font-serif font-bold text-neutral-900 mb-4">{title}</h1>
      {artifacts.length === 0 && <p className="text-body text-neutral-600 mb-4">{t('shortlistEmpty')}</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-6">
        {shared && artifacts.length > 0 && (
          <button className="btn btn-primary" onClick={() => { setShortlist([...own, ...shared]); navigate('/shortlist'); }}>
            {t('adoptShortlist')}
          </button>
        )}
        {!shared && artifacts.length > 0 && (
          <ShareButton path={shortlistPath(artifacts.map(({ id }) => id))} title={title} />
        )}
        {!shared && own.length > 0 && (
          <button
            className="py-2 text-body-sm font-medium text-neutral-600 hover:text-red-700 focus-ring-sm"
            onClick={async () => { if (await askToConfirm(t('clearShortlistConfirm'), t('clearShortlist'))) setShortlist([]); }}
          >
            {t('clearShortlist')}
          </button>
        )}
      </div>
      <div className="grid-responsive">
        {artifacts.map(artifact => (
          <ArtifactCard key={artifact.id} artifact={artifact} onClick={id => navigate(`/artifact/${id}`)} />
        ))}
      </div>
    </div>
  );
};
