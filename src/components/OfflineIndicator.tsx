import {WifiOff} from 'lucide-react';
import React from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg border border-red-500/40 bg-[#0A0A0C]/95 px-3.5 py-2 text-xs font-medium text-red-200 shadow-xl backdrop-blur-md md:bottom-4">
      <WifiOff className="h-3.5 w-3.5 text-red-500" />
      <span>Hors ligne — reconnexion automatique dès que le réseau revient.</span>
    </div>
  );
};
