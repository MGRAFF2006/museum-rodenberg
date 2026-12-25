import { useState, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useSearchParams, useParams, NavigateFunction, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { MobileMenu } from './components/MobileMenu';
import { NotFound } from './components/NotFound';
import { Feedback } from './components/Feedback';
import { useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { convexArtifactToRaw, convexExhibitionToRaw } from './utils/convexConverters';
import { fieldLanguage, getTranslatedContent } from './utils/translationUtils';

// Lazy-loaded detail pages (pulls in markdown-vendor chunk only when needed)
const ExhibitionDetail = lazy(() => import('./components/ExhibitionDetail').then(m => ({ default: m.ExhibitionDetail })));
const ArtifactDetail = lazy(() => import('./components/ArtifactDetail').then(m => ({ default: m.ArtifactDetail })));
import { useLanguage } from './hooks/useLanguage';
import { useContentData } from './hooks/useContentData';
import { useSearch } from './hooks/useSearch';
import type { Artifact, Exhibition } from './types';
import { hasTheme, sharedThemes } from './components/ThemeLink';
import { notify } from './utils/feedback';
import { getMediaGallery, mediaViewerSearch } from './utils/mediaGallery';

// Lazy-loaded routes (not needed on initial page load)
const SearchResults = lazy(() => import('./components/SearchResults').then(m => ({ default: m.SearchResults })));
const ShortlistPage = lazy(() => import('./components/ShortlistPage').then(m => ({ default: m.ShortlistPage })));
const QRScanner = lazy(() => import('./components/QRScanner').then(m => ({ default: m.QRScanner })));
const DetailedContentPage = lazy(() => import('./components/DetailedContentPage').then(m => ({ default: m.DetailedContentPage })));
const MediaViewerPage = lazy(() => import('./components/MediaViewerPage').then(m => ({ default: m.MediaViewerPage })));
const AccessibilityPanel = lazy(() => import('./components/AccessibilityPanel').then(m => ({ default: m.AccessibilityPanel })));
const Admin = lazy(() => import('./components/Admin/Admin').then(m => ({ default: m.Admin })));

const LazyFallback = () => {
  const { t } = useLanguage();
  return (
    <div role="status" aria-label={t('loading')} className="min-h-[50vh] flex items-center justify-center">
      <div className="inline-block h-8 w-8 border-4 border-primary-200 border-t-primary-700 rounded-full animate-spin" />
    </div>
  );
};

function App() {
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  
  const {
    exhibitions,
    artifacts,
    getExhibitionById,
    getArtifactsByExhibition,
    findByQRCode,
    featuredExhibitionId,
    isLoading,
  } = useContentData();

  // QR Code handling
  const handleQRScan = (qrCode: string) => {
    const result = findByQRCode(qrCode);
    
    if (result.type === 'artifact' && result.item) {
      navigate(`/artifact/${result.item.id}`);
    } else if (result.type === 'exhibition' && result.item) {
      navigate(`/exhibition/${result.item.id}`);
    } else {
      notify(t('qrCodeNotRecognized'));
    }
    setIsQRScannerOpen(false);
  };

  const handleSearchChange = (query: string) => {
    if (query.trim()) {
      navigate(`/search?${new URLSearchParams({ q: query })}`, { replace: location.pathname === '/search' });
    } else if (location.pathname !== '/' || location.search) {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      <Header
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onHomeClick={() => navigate('/')}
        onQRScanToggle={() => setIsQRScannerOpen(!isQRScannerOpen)}
        onMenuToggle={() => setIsMobileMenuOpen(true)}
        onShortlistClick={() => navigate('/shortlist')}
      />
      
      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onHomeClick={() => {
          setIsMobileMenuOpen(false);
          navigate('/');
        }}
        exhibitions={exhibitions}
        onExhibitionClick={(id) => {
          setIsMobileMenuOpen(false);
          navigate(`/exhibition/${id}`);
        }}
      />
      
      {isQRScannerOpen && (
        <Suspense fallback={<LazyFallback />}>
          <QRScanner
            isOpen={isQRScannerOpen}
            onClose={() => setIsQRScannerOpen(false)}
            onScan={handleQRScan}
          />
        </Suspense>
      )}
      
      <Suspense fallback={<LazyFallback />}>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              exhibitions={exhibitions}
              themes={sharedThemes([...exhibitions, ...artifacts])}
              featuredId={featuredExhibitionId}
              onExhibitionClick={(id) => navigate(`/exhibition/${id}`)}
            />
          }
        />
        
        <Route
          path="/exhibition/:id"
          element={
            <ExhibitionRoute
              getArtifactsByExhibition={getArtifactsByExhibition}
              navigate={navigate}
            />
          }
        />
        
        <Route
          path="/artifact/:id"
          element={
            <ArtifactRoute
              getExhibitionById={getExhibitionById}
              navigate={navigate}
            />
          }
        />
        
        <Route
          path="/search"
          element={isLoading ? <LazyFallback /> : <SearchRoute query={searchQuery} navigate={navigate} />}
        />
        
        <Route
          path="/exhibition/:id/details"
          element={
            <DetailedContentRoute
              type="exhibition"
              navigate={navigate}
            />
          }
        />
        
        <Route
          path="/artifact/:id/details"
          element={
            <DetailedContentRoute
              type="artifact"
              navigate={navigate}
            />
          }
        />
        
        <Route
          path="/exhibition/:id/media"
          element={
            <MediaViewerRoute
              type="exhibition"
              navigate={navigate}
            />
          }
        />
        
        <Route
          path="/artifact/:id/media"
          element={
            <MediaViewerRoute
              type="artifact"
              navigate={navigate}
            />
          }
        />
        
        <Route path="/shortlist" element={isLoading ? <LazyFallback /> : <ShortlistPage />} />

        <Route path="/admin" element={<Admin />} />
        
        <Route
          path="*"
          element={<NotFound messageKey="contentNotFound" />}
        />
      </Routes>
      </Suspense>
      
      <Suspense fallback={null}>
        <AccessibilityPanel />
      </Suspense>
      <Feedback />
    </div>
  );
}

// Route components
function SearchRoute({ query, navigate }: { query: string; navigate: NavigateFunction }) {
  const [searchParams] = useSearchParams();
  const theme = searchParams.get('theme');
  const { exhibitions, artifacts } = useContentData();
  const found = useSearch(theme ? '' : query, exhibitions, artifacts);
  const results = theme
    ? { exhibitions: exhibitions.filter(hasTheme(theme)), artifacts: artifacts.filter(hasTheme(theme)) }
    : found;
  if (found.isPending && !results.exhibitions.length && !results.artifacts.length) return <LazyFallback />;

  return (
    <SearchResults
      query={theme ?? query}
      isTheme={!!theme}
      exhibitions={results.exhibitions}
      artifacts={results.artifacts}
      onExhibitionClick={(id) => navigate(`/exhibition/${id}`)}
      onArtifactClick={(id) => navigate(`/artifact/${id}`)}
      onBack={() => navigate('/')}
    />
  );
}

function usePublicItem(type: 'exhibition', id: string | undefined): Exhibition | null | undefined;
function usePublicItem(type: 'artifact', id: string | undefined): Artifact | null | undefined;
function usePublicItem(type: 'exhibition' | 'artifact', id: string | undefined): Exhibition | Artifact | null | undefined;
function usePublicItem(type: 'exhibition' | 'artifact', id: string | undefined) {
  const { currentLanguage } = useLanguage();
  const { resolveAsset } = useContentData();
  const exhibition = useQuery(api.exhibitions.getBySlug, type === 'exhibition' && id ? { slug: id } : 'skip');
  const artifact = useQuery(api.artifacts.getBySlug, type === 'artifact' && id ? { slug: id } : 'skip');
  const raw = type === 'exhibition'
    ? exhibition && convexExhibitionToRaw(exhibition)
    : artifact && convexArtifactToRaw(artifact);

  return raw ? getTranslatedContent(raw, currentLanguage, 'de', resolveAsset) as Exhibition | Artifact : raw;
}

interface ExhibitionRouteProps {
  getArtifactsByExhibition: (id: string) => Artifact[];
  navigate: NavigateFunction;
}

function ExhibitionRoute({ getArtifactsByExhibition, navigate }: ExhibitionRouteProps) {
  const { id } = useParams();
  const exhibition = usePublicItem('exhibition', id);
  if (!id) return <NotFound messageKey="exhibitionNotFound" />;
  if (exhibition === undefined) return <LazyFallback />;
  if (!exhibition) return <NotFound messageKey="exhibitionNotFound" />;
  
  const exhibitionArtifacts = getArtifactsByExhibition(id);
  
  return (
    <ExhibitionDetail
      exhibition={exhibition}
      artifacts={exhibitionArtifacts}
      onBack={() => navigate('/')}
      onArtifactClick={(artId) => navigate(`/artifact/${artId}`)}
      onDetailedContentClick={() => navigate(`/exhibition/${id}/details`)}
      onMediaViewerClick={(_images, _videos, _audio, selection) => navigate(`/exhibition/${id}/media${mediaViewerSearch(selection)}`)}
    />
  );
}

interface ArtifactRouteProps {
  getExhibitionById: (id: string) => Exhibition | undefined;
  navigate: NavigateFunction;
}

function ArtifactRoute({ getExhibitionById, navigate }: ArtifactRouteProps) {
  const { id } = useParams();
  const { currentLanguage } = useLanguage();
  const artifact = usePublicItem('artifact', id);
  if (!id) return <NotFound messageKey="artifactNotFound" />;
  if (artifact === undefined) return <LazyFallback />;
  if (!artifact) return <NotFound messageKey="artifactNotFound" />;
  
  const exhibition = artifact.exhibition ? getExhibitionById(artifact.exhibition) : null;
  
  return (
    <ArtifactDetail
      artifact={artifact}
      onBack={() => artifact.exhibition ? navigate(`/exhibition/${artifact.exhibition}`) : navigate('/')}
      exhibitionTitle={exhibition?.title}
      exhibitionTitleLanguage={exhibition ? fieldLanguage(exhibition, 'title', currentLanguage) : undefined}
      onDetailedContentClick={() => navigate(`/artifact/${id}/details`)}
      onMediaViewerClick={(_images, _videos, _audio, selection) => navigate(`/artifact/${id}/media${mediaViewerSearch(selection)}`)}
    />
  );
}

interface DetailedContentRouteProps {
  type: 'exhibition' | 'artifact';
  navigate: NavigateFunction;
}

function DetailedContentRoute({ type, navigate }: DetailedContentRouteProps) {
  const { id } = useParams();
  const { currentLanguage } = useLanguage();
  const item = usePublicItem(type, id);
  if (!id) return <NotFound messageKey="contentNotFound" />;
  if (item === undefined) return <LazyFallback />;
  const content = item?.detailedContent?.[currentLanguage] || item?.detailedContent?.de;
  if (!item || !content) {
    return <NotFound messageKey="contentNotFound" />;
  }
  
  return (
    <DetailedContentPage
      title={item.title}
      content={content}
      language={fieldLanguage(item, 'detailedContent', currentLanguage)}
      german={item.detailedContent?.de}
      titleLanguage={fieldLanguage(item, 'title', currentLanguage)}
      onBack={() => navigate(`/${type}/${id}`)}
      onMediaClick={(mediaType, url) => {
        navigate(`/${type}/${id}/media${mediaViewerSearch({ type: mediaType, url })}`);
      }}
    />
  );
}

interface MediaViewerRouteProps {
  type: 'exhibition' | 'artifact';
  navigate: NavigateFunction;
}

function MediaViewerRoute({ type, navigate }: MediaViewerRouteProps) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const initialTab = requestedTab === 'images' || requestedTab === 'videos' || requestedTab === 'audio'
    ? requestedTab : undefined;
  const initialUrl = searchParams.get('url');
  const { currentLanguage } = useLanguage();
  const { resolveAsset } = useContentData();
  // Full content is needed to include media embedded only in detailed Markdown.
  const exhibition = useQuery(api.exhibitions.getBySlug, type === 'exhibition' && id ? { slug: id } : 'skip');
  const artifact = useQuery(api.artifacts.getBySlug, type === 'artifact' && id ? { slug: id } : 'skip');
  const raw = type === 'exhibition'
    ? exhibition && convexExhibitionToRaw(exhibition)
    : artifact && convexArtifactToRaw(artifact);
  const item = raw ? getTranslatedContent(raw, currentLanguage, 'de', resolveAsset) as Exhibition | Artifact : raw;
  
  if (!id) return <NotFound messageKey="mediaNotFound" />;
  if (item === undefined) return <LazyFallback />;
  if (!item) return <NotFound messageKey="mediaNotFound" />;
  const gallery = getMediaGallery(
    item.media,
    item.description,
    item.significance as string | undefined,
    item.detailedContent?.[currentLanguage] || item.detailedContent?.de
  );
  // A saved link may name media that the curator has hidden or removed since.
  if (!gallery.images.length && !gallery.videos.length && !gallery.audio.length) return <NotFound messageKey="mediaNotFound" />;
  
  return (
    <MediaViewerPage
      key={`${type}/${id}`}
      images={gallery.images}
      videos={gallery.videos}
      audio={gallery.audio}
      onBack={() => navigate(`/${type}/${id}`)}
      initialTab={initialTab}
      initialUrl={initialUrl}
    />
  );
}

export default App;
