import {useEffect, useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineIndicator} from './components/OfflineIndicator';
import {UnexpectedStateScreen} from './components/UnexpectedStateScreen';
import {ClientMobileView} from './pages/ClientMobileView';
import {HubView} from './pages/HubView';
import {RegieDJView} from './pages/RegieDJView';
import {SandboxPanelMode, SandboxView} from './pages/SandboxView';
import {SuperAdminView} from './pages/SuperAdminView';
import {TvScreenView} from './pages/TvScreenView';
import {WorkspaceView} from './pages/WorkspaceView';
import {
  DEFAULT_VENUE_SLUG,
  getPairedTvBarSlug,
  sanitizeBarSlug,
  setPairedTvBarSlug,
} from './services/mizikiEngine';
import {AppMode} from './types/miziki';

type ReturnOriginMode = 'regie' | 'workspace' | 'superadmin';

function parseReturnOrigin(raw: string | null): ReturnOriginMode | null {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'regie' || clean === 'workspace' || clean === 'superadmin') {
    return clean;
  }
  return null;
}

function parseSandboxPanel(raw: string | null): SandboxPanelMode {
  if (raw === 'client' || raw === 'tv' || raw === 'regie') return raw;
  return 'regie';
}

const VALID_MODES = new Set([
  'hub',
  'sandbox',
  'test',
  'preprod',
  'superadmin',
  'workspace',
  'espace',
  'client',
  'regie',
  'tv',
]);

function parseLocationState(): {
  mode: AppMode;
  barId: string;
  sandboxPanel: SandboxPanelMode;
  from: ReturnOriginMode | null;
  pairMode: boolean;
  notFound: boolean;
} {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase();
  const segments = path.split('/').filter(Boolean);
  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  const pairMode =
    params.get('pair') === '1' ||
    (segments[0] === 'tv' && segments[1] === 'pair');
  const rawBar =
    params.get('bar') ||
    (segments.length >= 2 && segments[1] !== 'pair'
      ? decodeURIComponent(segments[1])
      : '');
  const cleanBar = sanitizeBarSlug(rawBar);
  const barId = cleanBar || DEFAULT_VENUE_SLUG;
  const sandboxPanel = parseSandboxPanel(params.get('panel'));
  const from = parseReturnOrigin(params.get('from'));

  if (
    rawMode === 'sandbox' ||
    rawMode === 'test' ||
    path.startsWith('/sandbox') ||
    path.startsWith('/test') ||
    path.startsWith('/preprod')
  ) {
    return {mode: 'sandbox', barId, sandboxPanel, from: null, pairMode: false, notFound: false};
  }
  if (rawMode === 'superadmin' || path.startsWith('/superadmin')) {
    return {mode: 'superadmin', barId, sandboxPanel, from: null, pairMode: false, notFound: false};
  }
  if (
    rawMode === 'workspace' ||
    rawMode === 'espace' ||
    path.startsWith('/workspace') ||
    path.startsWith('/espace')
  ) {
    return {mode: 'workspace', barId, sandboxPanel, from: null, pairMode: false, notFound: false};
  }
  if (rawMode === 'client' || path.startsWith('/client')) {
    return {mode: 'client', barId, sandboxPanel, from, pairMode: false, notFound: false};
  }
  if (rawMode === 'regie' || path.startsWith('/regie')) {
    return {mode: 'regie', barId, sandboxPanel, from: null, pairMode: false, notFound: false};
  }
  if (rawMode === 'tv' || path.startsWith('/tv')) {
    const rememberedBar = !cleanBar ? getPairedTvBarSlug() : '';
    const autoPair = !cleanBar && !rememberedBar;
    return {
      mode: 'tv',
      barId: cleanBar || rememberedBar || DEFAULT_VENUE_SLUG,
      sandboxPanel,
      from,
      pairMode: pairMode || autoPair,
      notFound: false,
    };
  }

  const isRootPath = path === '/' || path === '' || path === '/index.html';
  const hasUnknownMode = Boolean(rawMode && !VALID_MODES.has(rawMode));
  if (!isRootPath || hasUnknownMode) {
    return {mode: 'hub', barId, sandboxPanel, from: null, pairMode: false, notFound: true};
  }

  return {mode: 'hub', barId: cleanBar, sandboxPanel, from: null, pairMode: false, notFound: false};
}

export default function App() {
  const [route, setRoute] = useState(parseLocationState);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocationState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (
    mode: AppMode,
    barId: string,
    options?: {from?: ReturnOriginMode | null; pair?: boolean}
  ) => {
    const cleanBar = sanitizeBarSlug(barId) || DEFAULT_VENUE_SLUG;
    const shouldTrackOrigin = mode === 'tv' || mode === 'client';
    const currentOrigin: ReturnOriginMode | null =
      route.mode === 'regie' || route.mode === 'workspace' || route.mode === 'superadmin'
        ? route.mode
        : null;
    const resolvedFrom: ReturnOriginMode | null = shouldTrackOrigin
      ? options?.from !== undefined
        ? options.from
        : currentOrigin
      : null;
    const isPair = mode === 'tv' && Boolean(options?.pair);

    let nextUrl = '/';
    if (mode === 'sandbox') {
      nextUrl = '/?mode=sandbox';
    } else if (mode === 'superadmin') {
      nextUrl = '/?mode=superadmin';
    } else if (mode === 'workspace') {
      nextUrl = '/?mode=workspace';
    } else if (mode !== 'hub') {
      const sp = new URLSearchParams();
      sp.set('mode', mode);
      if (!isPair && (mode === 'tv' || cleanBar !== DEFAULT_VENUE_SLUG)) {
        sp.set('bar', cleanBar);
      }
      if (isPair) {
        sp.set('pair', '1');
      }
      if (resolvedFrom) {
        sp.set('from', resolvedFrom);
      }
      nextUrl = `/?${sp.toString()}`;
    }

    window.history.pushState({}, '', nextUrl);
    setRoute({
      mode,
      barId: mode === 'hub' ? sanitizeBarSlug(barId) : cleanBar,
      sandboxPanel: 'regie',
      from: resolvedFrom,
      pairMode: isPair,
      notFound: false,
    });
  };

  return (
    <ErrorBoundary>
      {route.notFound ? (
        <UnexpectedStateScreen
          variant="not_found"
          eyebrow="Page introuvable · 404"
          title="Cette adresse n’existe pas dans RL-Miziki"
          description="Le lien est peut-être incomplet ou obsolète. Vous pouvez revenir à l’accueil ou ouvrir directement la salle musicale."
          primaryAction={{
            label: 'Ouvrir la salle',
            onClick: () => navigateTo('client', route.barId, {from: null}),
            icon: 'client',
          }}
          secondaryAction={{
            label: 'Retour à l’accueil',
            onClick: () => navigateTo('hub', ''),
            icon: 'home',
          }}
        />
      ) : (
        <>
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
              returnMode={route.from}
              onExit={(targetMode) => {
                const dest = targetMode || route.from || 'hub';
                navigateTo(dest, route.barId, {from: null});
              }}
            />
          )}
          {route.mode === 'regie' && (
            <RegieDJView
              barId={route.barId}
              onSelectBar={(nextBar) => navigateTo('regie', nextBar)}
              onOpenTV={(b) => navigateTo('tv', b, {from: 'regie'})}
              onOpenClient={(b) => navigateTo('client', b, {from: 'regie'})}
              onExit={() => navigateTo('workspace', route.barId)}
              onGoHome={() => navigateTo('hub', '')}
            />
          )}
          {route.mode === 'tv' && (
            <TvScreenView
              barId={route.barId}
              returnMode={route.from}
              initialPairMode={route.pairMode}
              onSwitchBar={(nextBar) => {
                setPairedTvBarSlug(nextBar);
                navigateTo('tv', nextBar, {from: route.from, pair: false});
              }}
              onResetPairing={() =>
                navigateTo('tv', route.barId, {from: route.from, pair: true})
              }
              onExit={(targetMode) => {
                const dest = targetMode || route.from || 'hub';
                navigateTo(dest, route.barId, {from: null});
              }}
            />
          )}
        </>
      )}
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
