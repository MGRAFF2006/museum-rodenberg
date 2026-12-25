import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { usePageTitle } from '../hooks/usePageTitle';

interface NotFoundProps {
  messageKey: 'contentNotFound' | 'exhibitionNotFound' | 'artifactNotFound' | 'mediaNotFound';
}

export const NotFound: React.FC<NotFoundProps> = ({ messageKey }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  usePageTitle(t(messageKey));
  return (
    <div className="min-h-[60vh] bg-neutral-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
        <h1 className="text-heading-xl font-serif font-bold text-primary-800 mb-6">{t(messageKey)}</h1>
        <button onClick={() => navigate('/')} className="btn btn-primary">
          {t('backToExhibitions')}
        </button>
      </div>
    </div>
  );
};
