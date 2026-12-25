import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Calendar, HeartHandshake, MapPin, Sparkles, User } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import type { Artifact, Exhibition } from '../types';
import { fieldLanguage } from '../utils/translationUtils';
import { ArtifactCard } from './ArtifactCard';
import { ItemPage } from './ItemPage';

interface ExhibitionDetailProps {
  exhibition: Exhibition;
  artifacts: Artifact[];
}

export const ExhibitionDetail: React.FC<ExhibitionDetailProps> = ({ exhibition, artifacts }) => {
  const { currentLanguage, t } = useLanguage();
  const navigate = useNavigate();
  return (
    <ItemPage
      item={exhibition}
      path={`/exhibition/${exhibition.id}`}
      backTo="/"
      backLabel={t('backToExhibitions')}
      subtitle={exhibition.subtitle && (
        <p lang={fieldLanguage(exhibition, 'subtitle', currentLanguage)} className="text-body-lg text-primary-100">{exhibition.subtitle}</p>
      )}
      descriptionTitle={t('aboutExhibition')}
      factsTitle={t('exhibitionDetails')}
      facts={[
        { name: 'dateRange', label: t('period'), icon: Calendar },
        { name: 'location', label: t('location'), icon: MapPin },
        { name: 'curator', label: t('curator'), icon: User },
        { name: 'organizer', label: t('organizer'), icon: Building2 },
        { name: 'sponsor', label: t('sponsor'), icon: HeartHandshake },
      ]}
    >
      {artifacts.length > 0 && (
        <section className="card-lg p-5 md:p-6">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-neutral-200">
            <Sparkles className="h-6 w-6 text-accent-600" />
            <h2 className="text-heading-lg font-serif font-bold text-neutral-900">{t('artifacts')}</h2>
          </div>
          <div className="grid-responsive">
            {artifacts.map(artifact => (
              <ArtifactCard key={artifact.id} artifact={artifact} onClick={id => navigate(`/artifact/${id}`)} />
            ))}
          </div>
        </section>
      )}
    </ItemPage>
  );
};
