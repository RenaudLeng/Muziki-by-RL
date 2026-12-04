import {useEffect, useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineIndicator} from './components/OfflineIndicator';
import {ClientMobileView} from './pages/ClientMobileView';
import {HubView} from './pages/HubView';
import {RegieDJView} from './pages/RegieDJView';
import {SuperAdminView} from './pages/SuperAdminView';
import {TvScreenView} from './pages/TvScreenView';
import {WorkspaceView} from './pages/WorkspaceView';
import {sanitizeBarSlug} from './services/mizikiEngine';
import {AppMode} from './types/miziki';

function parseLocationState(): {mode: AppMode; barId: string} {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase();
  const rawMode = params.get('mode') || '';
  const rawBar = params.get('bar') || '';
  const barId = sanitizeBarSlug(rawBar);

  if (rawMode === 'superadmin' || path.startsWith('/superadmin')) {
    return {mode: 'superadmin', barId};
  }
  if (rawMode === 'workspace' || path.startsWith('/workspace') || path.startsWith('/espace')) {
    return {mode: 'workspace', barId};
  }
  if (rawMode === 'client' || path.startsWith('/client')) return {mode: 'client', barId};
  if (rawMode === 'regie' || path.startsWith('/regie')) return {mode: 'regie', barId};
  if (rawMode === 'tv' || path.startsWith('/tv')) return {mode: 'tv', barId};
  return {mode: 'hub', barId};
}

export default function App() {
  const [route, setRoute] = useState(parseLocationState);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocationState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (mode: AppMode, barId: string) => {
    const cleanBar = sanitizeBarSlug(barId);
    const nextUrl =
      mode === 'hub'
        ? '/'
        : mode === 'superadmin'
        ? '/?mode=superadmin'
        : mode === 'workspace'
        ? '/?mode=workspace'
        : cleanBar
        ? `/?mode=${encodeURIComponent(mode)}&bar=${encodeURIComponent(cleanBar)}`
        : `/?mode=${encodeURIComponent(mode)}`;
    window.history.pushState({}, '', nextUrl);
    setRoute({mode, barId: cleanBar});
  };

  return (
    <ErrorBoundary>
      {route.mode === 'hub' && (
        <HubView initialBarId={route.barId} onNavigate={navigateTo} />
      )}
      {route.mode === 'workspace' && (
        <WorkspaceView
          onNavigate={navigateTo}
          onExit={() => navigateTo('hub', '')}
        />
      )}
      {route.mode === 'superadmin' && (
        <SuperAdminView
          onNavigate={navigateTo}
          onExit={() => navigateTo('hub', '')}
        />
      )}
      {route.mode === 'client' && (
        <ClientMobileView
          barId={route.barId}
          onExit={() => navigateTo('hub', route.barId)}
        />
      )}
      {route.mode === 'regie' && (
        <RegieDJView
          barId={route.barId}
          onSelectBar={(nextBar) => navigateTo('regie', nextBar)}
          onOpenTV={(b) => navigateTo('tv', b)}
          onOpenClient={(b) => navigateTo('client', b)}
          onExit={() => navigateTo('workspace', route.barId)}
        />
      )}
      {route.mode === 'tv' && (
        <TvScreenView
          barId={route.barId}
          onExit={() => navigateTo('hub', route.barId)}
        />
      )}
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
