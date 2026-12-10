import {
  AlertTriangle,
  Compass,
  Home,
  KeyRound,
  LogOut,
  MonitorPlay,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import React from 'react';
import {BrandMark} from './BrandMark';
import {SessionClosedScene} from './SessionClosedScene';

export type UnexpectedStateVariant =
  | 'session_closed'
  | 'suspended'
  | 'offline'
  | 'auth_required'
  | 'account_disabled'
  | 'not_found';

export interface UnexpectedAction {
  label: string;
  onClick: () => void;
  icon?: 'retry' | 'login' | 'home' | 'client' | 'logout' | 'tv';
}

interface UnexpectedStateScreenProps {
  variant: UnexpectedStateVariant;
  sceneVariant?: 'client' | 'tv';
  eyebrow?: string;
  title: string;
  description: string;
  detailBox?: string | null;
  primaryAction?: UnexpectedAction;
  secondaryAction?: UnexpectedAction;
}

function renderActionIcon(icon?: UnexpectedAction['icon']) {
  switch (icon) {
    case 'retry':
      return <RotateCcw className="h-4 w-4 shrink-0" />;
    case 'login':
      return <KeyRound className="h-4 w-4 shrink-0" />;
    case 'client':
      return <Smartphone className="h-4 w-4 shrink-0" />;
    case 'logout':
      return <LogOut className="h-4 w-4 shrink-0" />;
    case 'tv':
      return <MonitorPlay className="h-4 w-4 shrink-0" />;
    case 'home':
      return <Home className="h-4 w-4 shrink-0" />;
    default:
      return null;
  }
}

export const UnexpectedStateScreen: React.FC<UnexpectedStateScreenProps> = ({
  variant,
  sceneVariant = 'client',
  eyebrow,
  title,
  description,
  detailBox,
  primaryAction,
  secondaryAction,
}) => {
  const renderVisual = () => {
    if (variant === 'session_closed') {
      return <SessionClosedScene variant={sceneVariant} />;
    }

    const iconEl =
      variant === 'offline' ? (
        <WifiOff className="h-7 w-7 text-red-400" />
      ) : variant === 'suspended' ? (
        <AlertTriangle className="h-7 w-7 text-red-400" />
      ) : variant === 'account_disabled' ? (
        <ShieldAlert className="h-7 w-7 text-red-400" />
      ) : variant === 'auth_required' ? (
        <KeyRound className="h-7 w-7 text-red-400" />
      ) : (
        <Compass className="h-7 w-7 text-red-400" />
      );

    return (
      <div className="mt-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/35 bg-[#0A0A0C] shadow-[0_0_32px_rgba(239,68,68,0.18)]">
        {iconEl}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] px-6 py-10 text-center text-zinc-100">
      <div className="flex w-full max-w-md flex-col items-center">
        <BrandMark size="lg" />

        {renderVisual()}

        {eyebrow && (
          <p className="mt-5 text-xs font-semibold tracking-wide text-red-400">{eyebrow}</p>
        )}

        <h1
          className={`${
            eyebrow ? 'mt-1.5' : 'mt-5'
          } font-display text-2xl font-bold text-white sm:text-3xl text-balance`}
        >
          {title}
        </h1>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-zinc-300">{description}</p>

        {detailBox && (
          <div className="mt-4 w-full rounded-2xl border border-red-500/30 bg-red-950/25 px-4 py-3 text-left text-xs leading-relaxed text-red-200 break-words">
            {detailBox}
          </div>
        )}

        {(primaryAction || secondaryAction) && (
          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 sm:flex-initial whitespace-nowrap cursor-pointer"
              >
                {renderActionIcon(primaryAction.icon)}
                <span>{primaryAction.label}</span>
              </button>
            )}
            {secondaryAction && (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0C] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-red-500/40 hover:text-white sm:flex-initial whitespace-nowrap cursor-pointer"
              >
                {renderActionIcon(secondaryAction.icon)}
                <span>{secondaryAction.label}</span>
              </button>
            )}
          </div>
        )}

        <p className="mt-8 text-[11px] text-zinc-500">RL-Miziki · RL-Services Inc</p>
      </div>
    </div>
  );
};
