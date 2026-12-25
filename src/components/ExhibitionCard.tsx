import React from 'react';
import { Calendar, MapPin, User, Tag as TagIcon } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { Exhibition } from '../types';
import { stripMarkdown } from '../utils/markdownUtils';

interface ExhibitionCardProps {
  exhibition: Exhibition;
  onClick: (id: string) => void;
  featured?: boolean;
}

export const ExhibitionCard: React.FC<ExhibitionCardProps> = ({ 
  exhibition, 
  onClick, 
  featured = false 
}) => {
  const { t } = useLanguage();
  return (
    <a
      href={`/exhibition/${encodeURIComponent(exhibition.id)}`}
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onClick(exhibition.id);
      }}
      className={`${featured ? 'card-featured' : 'card-interactive'} block text-left no-underline`}
    >
      {/* Image */}
      <div className="relative w-full h-48 md:h-56 overflow-hidden bg-neutral-100 flex items-center justify-center">
        <img
          src={exhibition.image}
          alt={exhibition.title}
          loading="lazy"
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
        />
        {featured && (
          <div className="absolute top-0 right-0 m-4">
            <span className="badge badge-accent">{t('mainExhibition')}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 md:p-5 flex flex-col gap-3">
        <div>
          <h3 className="text-heading font-semibold text-neutral-900 mb-1 line-clamp-2">
            {exhibition.title}
          </h3>
          {exhibition.subtitle && (
            <p className="text-body-sm font-semibold text-accent-600">
              {exhibition.subtitle}
            </p>
          )}
        </div>
        
        {exhibition.description && (
          <p className="text-body-sm text-neutral-600 line-clamp-3">
            {stripMarkdown(exhibition.description)}
          </p>
        )}

        {/* Meta Information */}
        <div className="space-y-1.5 pt-3 border-t border-neutral-200 empty:hidden">
          {exhibition.dateRange && (
            <div className="metadata">
              <Calendar className="metadata-icon" />
              <span className="text-caption text-neutral-600">{exhibition.dateRange}</span>
            </div>
          )}
          {exhibition.location && (
            <div className="metadata">
              <MapPin className="metadata-icon" />
              <span className="text-caption text-neutral-600">{exhibition.location}</span>
            </div>
          )}
          {exhibition.curator && (
            <div className="metadata">
              <User className="metadata-icon" />
              <span className="text-caption text-neutral-600">{exhibition.curator}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2">
          {exhibition.tags?.slice(0, 3).map((tag) => (
            <span key={tag} className="tag">
              <TagIcon className="h-3 w-3 mr-1" />
              {tag}
            </span>
          ))}
          {(exhibition.tags?.length || 0) > 3 && (
            <span className="text-caption text-neutral-500 px-2 py-1">
              +{(exhibition.tags?.length || 0) - 3}
            </span>
          )}
        </div>
      </div>
    </a>
  );
};