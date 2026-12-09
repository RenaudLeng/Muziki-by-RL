import {useEffect, useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineIndicator} from './components/OfflineIndicator';
import {ClientMobileView} from './pages/ClientMobileView';
import {HubView} from './pages/HubView';
import {RegieDJView} from './pages/RegieDJView';
import {SandboxPanelMode, SandboxView} from './pages/SandboxView';
import {SuperAdminView} from './pages/SuperAdminView';
import {TvScreenView} from './pages/TvScreenView';
import {WorkspaceView} from './pages/WorkspaceView';
import {DEFAULT_VENUE_SLUG, sanitizeBarSlug} from './services/mizikiEngine';
import {AppMode} from './types/miziki';

function parseSandboxPanel(raw: string | null): SandboxPanelMode {
  if (raw === 'client' || raw === 'tv' || raw === 'regie') return raw;
  return 'regie';
}

function parseLocationState(): {
  mode: AppMode;
  barId: string;
  sandboxPanel: SandboxPanelMode;
} {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase();
  const rawMode = params.get('mode') || '';
  const rawBar = params.get('bar') || '';
  const cleanBar = sanitizeBarSlug(rawBar);
  const barId = cleanBar || DEFAULT_VENUE_SLUG;
  const sandboxPanel = parseSandboxPanel(params.get('panel'));

  if (
    rawMode === 'sandbox' ||
    rawMode === 'test' ||
    path.startsWith('/sandbox') ||
    path.startsWith('/test') ||
    path.startsWith('/preprod')
  ) {
    return {mode: 'sandbox', barId, sandboxPanel};
  }
  if (rawMode === 'superadmin' || path.startsWith('/superadmin')) {
    return {mode: 'superadmin', barId, sandboxPanel};
  }
  if (rawMode === 'workspace' || path.startsWith('/workspace') || path.startsWith('/espace')) {
    return {mode: 'workspace', barId, sandboxPanel};
  }
  if (rawMode === 'client' || path.startsWith('/client')) {
    return {mode: 'client', barId, sandboxPanel};
  }
  if (rawMode === 'regie' || path.startsWith('/regie')) {
    return {mode: 'regie', barId, sandboxPanel};
  }
  if (rawMode === 'tv' || path.startsWith('/tv')) {
    return {mode: 'tv', barId, sandboxPanel};
  }
  return {mode: 'hub', barId: cleanBar, sandboxPanel};
}

export default function App() {
  const [route, setRoute] = useState(parseLocationState);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocationState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (mode: AppMode, barId: string) => {
    const cleanBar = sanitizeBarSlug(barId) || DEFAULT_VENUE_SLUG;
    const nextUrl =
      mode === 'hub'
        ? '/'
        : mode === 'sandbox'
        ? '/?mode=sandbox'
        : mode === 'superadmin'
        ? '/?mode=superadmin'
        : mode === 'workspace'
        ? '/?mode=workspace'
        : cleanBar !== DEFAULT_VENUE_SLUG
        ? `/?mode=${encodeURIComponent(mode)}&bar=${encodeURIComponent(cleanBar)}`
        : `/?mode=${encodeURIComponent(mode)}`;
    window.history.pushState({}, '', nextUrl);
    setRoute({
      mode,
      barId: mode === 'hub' ? sanitizeBarSlug(barId) : cleanBar,
      sandboxPanel: 'regie',
    });
  };

  return (
    <ErrorBoundary>
      {route.mode === 'hub' && (
        <HubView initialBarId={route.barId} onNavigate={navigateTo} />
      )}
      {route.mode === 'sandbox' && (
        <SandboxView
          initialPanel={route.sandboxPanel}
          onNavigate={navigateTo}
          onExit={() => navigateTo('hub', '')}
        />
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
