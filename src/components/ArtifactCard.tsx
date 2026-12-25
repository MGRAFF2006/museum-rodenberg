import React from 'react';
import { Calendar, Ruler, MapPin, Tag as TagIcon } from 'lucide-react';
import { Artifact } from '../types';
import { useLanguage } from '../hooks/useLanguage';
import { stripMarkdown } from '../utils/markdownUtils';
import { fieldLanguage } from '../utils/translationUtils';

interface ArtifactCardProps {
  artifact: Artifact;
  onClick: (id: string) => void;
  featured?: boolean;
}

export const ArtifactCard: React.FC<ArtifactCardProps> = ({ artifact, onClick, featured = false }) => {
  const { currentLanguage, t } = useLanguage();
  const languageOf = (field: string) => fieldLanguage(artifact, field, currentLanguage);
  return (
    <a
      href={`/artifact/${encodeURIComponent(artifact.id)}`}
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onClick(artifact.id);
      }}
      className={`${featured ? 'card-featured' : 'card-interactive'} overflow-hidden group h-full flex flex-col text-left no-underline`}
    >
      {/* Image Container */}
      <div className="relative w-full h-44 md:h-52 overflow-hidden bg-neutral-100 flex items-center justify-center">
        <img
          src={artifact.image}
          alt={artifact.title}
          lang={languageOf('title')}
          loading="lazy"
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
        />
        {artifact.isDraft && <span className="badge badge-accent absolute top-0 left-0 m-3">{t('draft')}</span>}
        {featured && (
          <div className="absolute top-0 right-0 m-3">
            <span className="badge badge-accent">{t('featured')}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 md:p-5 flex flex-col gap-3 flex-grow">
        {/* Period Badge */}
        {artifact.period && (
          <div className="metadata">
            <Calendar className="metadata-icon" />
            <span lang={languageOf('period')} className="text-caption font-semibold text-accent-700">
              {artifact.period}
            </span>
          </div>
        )}

        {/* Title */}
        <h3 lang={languageOf('title')} className="text-heading-sm font-semibold text-neutral-900 line-clamp-2">
          {artifact.title}
        </h3>

        {/* Description */}
        {artifact.description && (
          <p lang={languageOf('description')} className="text-body-sm text-neutral-600 line-clamp-3">
            {stripMarkdown(artifact.description)}
          </p>
        )}

        {/* Meta Information */}
        {(artifact.dimensions || artifact.provenance) && (
          <div className="space-y-1.5 pt-3 border-t border-neutral-200">
            {artifact.dimensions && (
              <div className="metadata">
                <Ruler className="metadata-icon" />
                <span lang={languageOf('dimensions')} className="text-caption text-neutral-600">{artifact.dimensions}</span>
              </div>
            )}
            {artifact.provenance && (
              <div className="metadata">
                <MapPin className="metadata-icon" />
                <span lang={languageOf('provenance')} className="text-caption text-neutral-600">{artifact.provenance}</span>
              </div>
            )}
          </div>
        )}

        {/* Materials */}
        {artifact.materials && artifact.materials.length > 0 && (
          <div className="pt-3 border-t border-neutral-200">
            <p className="text-caption font-semibold text-neutral-700 mb-1">{t('materials')}:</p>
            <p lang={languageOf('materials')} className="text-caption text-neutral-600 line-clamp-2">
              {artifact.materials.join(', ')}
            </p>
          </div>
        )}

        {/* Tags */}
        {artifact.tags && artifact.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-3 mt-auto">
            {artifact.tags.slice(0, 2).map((tag) => (
              <span key={tag} lang={languageOf('tags')} className="tag tag-neutral text-[10px]">
                <TagIcon className="h-2.5 w-2.5 mr-1" />
                {tag}
              </span>
            ))}
            {artifact.tags.length > 2 && (
              <span className="text-[10px] text-neutral-500 px-1 py-0.5">
                +{artifact.tags.length - 2}
              </span>
            )}
          </div>
        )}
      </div>
    </a>
  );
};
