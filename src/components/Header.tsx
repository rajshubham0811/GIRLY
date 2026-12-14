import React from 'react';
import { useApp } from '../context/AppContext';
import { Shield, WifiOff, LogIn } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  onOpenSos: () => void;
  onOpenProfile?: () => void;
  onOpenAuth?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSos, onOpenProfile, onOpenAuth }) => {
  const {
    role,
    setRole,
    testMode,
    setTestMode,
    authUser,
    passenger,
    currentDriver,
    safetyEvents,
    isNetworkOnline
  } = useApp();

  const activeAlertsCount = safetyEvents.filter((e) => e.status === 'ACTIVE').length;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setRole('passenger');
            }}
            className="text-lg sm:text-2xl font-black tracking-tight text-rose-600 font-display flex items-center gap-1"
          >
            <span>GIRLY</span>
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
          </a>
        </div>

        {/* Zone 2: Navigation Role Switcher */}
        <div className="flex items-center min-w-0 overflow-x-auto">
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-[11px] sm:text-xs font-semibold whitespace-nowrap">
            <button
              type="button"
              onClick={() => setRole('passenger')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                role === 'passenger'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Ride</span>
              <span className="hidden sm:inline">Passenger App</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('driver')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                role === 'driver'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Driver</span>
              <span className="hidden sm:inline">Driver Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('admin')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                role === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Ops</span>
              <span className="hidden sm:inline">Ops Console</span>
              {activeAlertsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px]">
                  {activeAlertsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Offline Indicator Badge */}
          {!isNetworkOnline && (
            <div
              className="flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold"
              title="No Internet Connection - Offline Safety Mode Active"
            >
              <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="hidden md:inline">Offline</span>
            </div>
          )}

          {/* PWA Install Button (hidden automatically if standalone) */}
          <PWAInstallButton />

          {/* Test Mode Switch Badge */}
          <button
            type="button"
            onClick={() => setTestMode(!testMode)}
            className={`hidden lg:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              testMode
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
            }`}
            title="Toggle Test Simulation Mode"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${testMode ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
            <span className="font-medium">{testMode ? 'TEST MODE' : 'PROD MODE'}</span>
          </button>

          {/* Account / Sign In Button */}
          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              title={authUser ? `Signed in as ${authUser.name} (${authUser.role})` : 'Sign In / Register'}
            >
              <LogIn className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden md:inline max-w-[96px] truncate">
                {authUser ? authUser.name.split(' ')[0] : 'Sign In'}
              </span>
            </button>
          )}

          {/* Quick SOS Trigger Button */}
          <button
            type="button"
            onClick={onOpenSos}
            className="h-9 px-2.5 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-rose-600/25 active:scale-95 transition-all cursor-pointer"
            title="Open Safety Center & Emergency SOS"
          >
            <Shield className="w-4 h-4 fill-white/20" />
            <span>SOS</span>
          </button>

          {/* User Mini Avatar */}
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 cursor-pointer hover:border-rose-400 transition-colors shrink-0"
            title={role === 'driver' ? (currentDriver?.name || authUser?.name || 'Driver') : passenger.name}
            aria-label="Open user profile"
          >
            <img
              src={(role === 'driver' ? currentDriver?.avatar : passenger.avatar) || authUser?.avatar || passenger.avatar}
              alt="User profile"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </button>
        </div>
      </div>
    </header>
  );
};
