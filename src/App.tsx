import { useState, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useSearchParams, useParams, NavigateFunction, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { MobileMenu } from './components/MobileMenu';
import { NotFound } from './components/NotFound';
import { Feedback } from './components/Feedback';
import { fieldLanguage } from './utils/translationUtils';

// Lazy-loaded detail pages (pulls in markdown-vendor chunk only when needed)
const ExhibitionDetail = lazy(() => import('./components/ExhibitionDetail').then(m => ({ default: m.ExhibitionDetail })));
const ArtifactDetail = lazy(() => import('./components/ArtifactDetail').then(m => ({ default: m.ArtifactDetail })));
import { useLanguage } from './hooks/useLanguage';
import { useContentData } from './hooks/useContentData';
import { usePublicItem } from './hooks/usePublicItem';
import { useSearch } from './hooks/useSearch';
import { hasTheme, sharedThemes } from './components/ThemeLink';
import { notify } from './utils/feedback';
import { getMediaGallery, hasMedia, mediaViewerSearch } from './utils/mediaGallery';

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
        
        <Route path="/exhibition/:id" element={<ExhibitionRoute />} />
        <Route path="/artifact/:id" element={<ArtifactRoute />} />
        <Route
          path="/search"
          element={isLoading ? <LazyFallback /> : <SearchRoute query={searchQuery} navigate={navigate} />}
        />
        
        <Route path="/exhibition/:id/details" element={<DetailedContentRoute type="exhibition" navigate={navigate} />} />
        <Route path="/artifact/:id/details" element={<DetailedContentRoute type="artifact" navigate={navigate} />} />
        <Route path="/exhibition/:id/media" element={<MediaViewerRoute type="exhibition" navigate={navigate} />} />
        <Route path="/artifact/:id/media" element={<MediaViewerRoute type="artifact" navigate={navigate} />} />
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

function ExhibitionRoute() {
  const { id = '' } = useParams();
  const { getArtifactsByExhibition } = useContentData();
  const exhibition = usePublicItem('exhibition', id);
  if (exhibition === undefined) return <LazyFallback />;
  if (!exhibition) return <NotFound messageKey="exhibitionNotFound" />;
  return <ExhibitionDetail key={id} exhibition={exhibition} artifacts={getArtifactsByExhibition(id)} />;
}

function ArtifactRoute() {
  const { id = '' } = useParams();
  const { getExhibitionById } = useContentData();
  const artifact = usePublicItem('artifact', id);
  if (artifact === undefined) return <LazyFallback />;
  if (!artifact) return <NotFound messageKey="artifactNotFound" />;
  return <ArtifactDetail key={id} artifact={artifact} exhibition={artifact.exhibition ? getExhibitionById(artifact.exhibition) : undefined} />;
}

interface ItemRouteProps {
  type: 'exhibition' | 'artifact';
  navigate: NavigateFunction;
}

function DetailedContentRoute({ type, navigate }: ItemRouteProps) {
  const { id = '' } = useParams();
  const { currentLanguage } = useLanguage();
  const item = usePublicItem(type, id);
  if (item === undefined) return <LazyFallback />;
  const content = item?.detailedContent?.[currentLanguage] || item?.detailedContent?.de;
  if (!item || !content) return <NotFound messageKey="contentNotFound" />;

  return (
    <DetailedContentPage
      title={item.title}
      content={content}
      language={fieldLanguage(item, 'detailedContent', currentLanguage)}
      german={item.detailedContent?.de}
      titleLanguage={fieldLanguage(item, 'title', currentLanguage)}
      onBack={() => navigate(`/${type}/${id}`)}
      onMediaClick={(mediaType, url) => navigate(`/${type}/${id}/media${mediaViewerSearch({ type: mediaType, url })}`)}
    />
  );
}

function MediaViewerRoute({ type, navigate }: ItemRouteProps) {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { currentLanguage } = useLanguage();
  const item = usePublicItem(type, id);
  if (item === undefined) return <LazyFallback />;
  const gallery = getMediaGallery(
    item?.media,
    item?.description,
    item?.significance as string | undefined,
    item?.detailedContent?.[currentLanguage] || item?.detailedContent?.de
  );
  // A saved link may name media that the curator has hidden or removed since.
  if (!hasMedia(gallery)) return <NotFound messageKey="mediaNotFound" />;

  return (
    <MediaViewerPage
      key={`${type}/${id}`}
      {...gallery}
      onBack={() => navigate(`/${type}/${id}`)}
      initialTab={searchParams.get('tab')}
      initialUrl={searchParams.get('url')}
    />
  );
}

export default App;
