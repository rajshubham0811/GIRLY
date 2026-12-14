import React, { useState, useEffect, useCallback } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { PassengerView } from './components/PassengerView';
import { DriverView } from './components/DriverView';
import { AdminView } from './components/AdminView';
import { SafetyCenterModal } from './components/SafetyCenterModal';
import { ShareRideModal } from './components/ShareRideModal';
import { SafetyCheckInModal } from './components/SafetyCheckInModal';
import { TripReceiptModal } from './components/TripReceiptModal';
import { UserProfileModal } from './components/UserProfileModal';
import { AuthModal } from './components/AuthModal';
import {
  WifiOff,
  AlertTriangle,
  RefreshCw,
  Phone,
  Volume2,
  X,
  CheckCircle2,
  Clock
} from 'lucide-react';

const MainLayout: React.FC = () => {
  const {
    role,
    isSosModalOpen,
    setIsSosModalOpen,
    isShareRideModalOpen,
    setIsShareRideModalOpen,
    isSafetyCheckInOpen,
    safetyCheckInReason,
    answerSafetyCheckIn,
    triggerSos,
    activeRide,
    passenger,
    payForRide,
    rateRide,
    isSirenActive,
    toggleSiren,
    setIsNetworkOnline,
    setIsOfflineSimulated,
    clearCompletedRide,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isBootstrapping,
    actionError,
    clearActionError,
    actionSuccess,
    clearActionSuccess
  } = useApp();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  // -------------------------------------------------------------
  // Network Connectivity State Handler
  // -------------------------------------------------------------
  const [isHardwareOnline, setIsHardwareOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [isSimulatedOffline, setIsSimulatedOfflineState] = useState<boolean>(false);
  const [isCheckingConnection, setIsCheckingConnection] = useState<boolean>(false);
  const [showReconnectedBanner, setShowReconnectedBanner] = useState<boolean>(false);
  const [offlineSince, setOfflineSince] = useState<Date | null>(null);

  // Effective network status: true only if browser reports online AND simulation is off
  const effectiveOnline = isHardwareOnline && !isSimulatedOffline;

  // Sync effective network status with AppContext so all views & services stay aligned
  useEffect(() => {
    setIsNetworkOnline(effectiveOnline);
    setIsOfflineSimulated(isSimulatedOffline);
  }, [effectiveOnline, isSimulatedOffline, setIsNetworkOnline, setIsOfflineSimulated]);

  // Window network event listeners
  useEffect(() => {
    const handleOnlineEvent = () => {
      setIsHardwareOnline(true);
      if (!isSimulatedOffline) {
        setShowReconnectedBanner(true);
        setOfflineSince(null);
      }
    };

    const handleOfflineEvent = () => {
      setIsHardwareOnline(false);
      setShowReconnectedBanner(false);
      setOfflineSince(new Date());
    };

    window.addEventListener('online', handleOnlineEvent);
    window.addEventListener('offline', handleOfflineEvent);

    return () => {
      window.removeEventListener('online', handleOnlineEvent);
      window.removeEventListener('offline', handleOfflineEvent);
    };
  }, [isSimulatedOffline]);

  // Auto-dismiss reconnected notification after 4.5 seconds
  useEffect(() => {
    if (showReconnectedBanner) {
      const timer = setTimeout(() => {
        setShowReconnectedBanner(false);
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [showReconnectedBanner]);

  // Handler: Manual Check Connection
  const handleCheckConnection = useCallback(async () => {
    setIsCheckingConnection(true);

    // Provide visual response delay
    await new Promise((resolve) => setTimeout(resolve, 750));

    if (isSimulatedOffline) {
      // In simulation mode, user explicitly chose offline
      setIsCheckingConnection(false);
      return;
    }

    const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setIsHardwareOnline(browserOnline);

    if (browserOnline) {
      setShowReconnectedBanner(true);
      setOfflineSince(null);
    }
    setIsCheckingConnection(false);
  }, [isSimulatedOffline]);

  // Handler: Toggle Simulated Outage for testing & review
  const handleToggleSimulatedOffline = useCallback(() => {
    setIsSimulatedOfflineState((prev) => {
      const next = !prev;
      if (next) {
        setOfflineSince(new Date());
        setShowReconnectedBanner(false);
      } else {
        if (isHardwareOnline) {
          setShowReconnectedBanner(true);
        }
        setOfflineSince(null);
      }
      return next;
    });
  }, [isHardwareOnline]);

  // Automatically prompt receipt modal if activeRide finishes
  useEffect(() => {
    if (activeRide?.status === 'RIDE_COMPLETED') {
      setIsReceiptModalOpen(true);
    }
  }, [activeRide?.status]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-100/70 text-slate-900">
      {/* 3-Zone Top Bar Navigation */}
      <Header
        onOpenSos={() => setIsSosModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />

      {/* ----------------------------------------------------------- */}
      {/* PERSISTENT NOTIFICATION BANNER: Network Connectivity Loss   */}
      {/* ----------------------------------------------------------- */}
      {!effectiveOnline && (
        <section
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="sticky top-14 sm:top-16 z-40 bg-gradient-to-r from-amber-500 via-amber-500 to-rose-500 text-slate-950 border-b-2 border-amber-600 shadow-lg animate-fadeIn"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
              {/* Left Column: Icon + Primary Guidance */}
              <div className="flex items-start gap-3">
                <div className="relative shrink-0 mt-0.5">
                  <div className="w-9 h-9 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center shadow-md">
                    <WifiOff className="w-5 h-5" />
                  </div>
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-80"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600 border border-white"></span>
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider bg-slate-950 text-amber-300 px-2.5 py-0.5 rounded-lg shadow-sm">
                      Network Offline
                    </span>
                    <span className="text-xs font-bold text-slate-950 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-slate-950" />
                      Ride Booking Actions Temporarily Disabled
                    </span>
                    {isSimulatedOffline && (
                      <span className="text-[10px] font-mono font-bold bg-amber-200/90 text-amber-900 border border-amber-400 px-2 py-0.5 rounded-md">
                        SIMULATED TEST OUTAGE
                      </span>
                    )}
                    {offlineSince && (
                      <span className="text-[11px] text-slate-800 font-medium flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-700" />
                        Since {offlineSince.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-medium text-slate-950 leading-relaxed max-w-4xl">
                    Internet connection is currently unavailable. <strong>New ride requests, driver dispatch, and live GPS synchronizations are paused</strong> until connectivity returns. Your on-device emergency tools, emergency contacts, and direct phone helplines remain fully active offline.
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-900 font-semibold pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                      Booking Actions: <strong className="text-red-900">Disabled</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                      Offline Safety Siren: <strong className="text-emerald-950">Active</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                      Direct Helpline Calling: <strong className="text-emerald-950">112 / 1091</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: User Guidance Actions & Offline Controls */}
              <div className="flex flex-wrap items-center gap-2 self-start lg:self-center shrink-0 pt-1 lg:pt-0">
                {/* Check Connection Button */}
                <button
                  onClick={handleCheckConnection}
                  disabled={isCheckingConnection}
                  className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 text-amber-300 font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
                  title="Verify if internet connection has returned"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingConnection ? 'animate-spin' : ''}`} />
                  <span>{isCheckingConnection ? 'Checking...' : 'Check Connection'}</span>
                </button>

                {/* Instant Offline Siren Trigger */}
                <button
                  onClick={toggleSiren}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-sm transition-all active:scale-95 cursor-pointer ${
                    isSirenActive
                      ? 'bg-red-600 text-white border-red-700 animate-pulse'
                      : 'bg-white hover:bg-slate-100 text-red-600 border-amber-600/40'
                  }`}
                  title="Trigger high-decibel local emergency siren"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{isSirenActive ? 'Stop Siren' : 'Offline Siren'}</span>
                </button>

                {/* Direct Dial Police Emergency 112 */}
                <a
                  href="tel:112"
                  className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-950 border border-amber-600/40 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                  title="Direct phone dial to Police Emergency"
                >
                  <Phone className="w-3.5 h-3.5 text-rose-600" />
                  <span>Call 112</span>
                </a>

                {/* Testing/Simulation Toggle */}
                <button
                  onClick={handleToggleSimulatedOffline}
                  className="px-2.5 py-2 rounded-xl bg-amber-400/90 hover:bg-amber-300 text-slate-950 text-[11px] font-bold border border-amber-600/40 transition-all cursor-pointer"
                  title="Toggle simulated outage mode for testing purposes"
                >
                  {isSimulatedOffline ? 'Resume (Exit Sim)' : 'Simulate Outage'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ----------------------------------------------------------- */}
      {/* RECONNECTED CONFIRMATION TOAST (Dismissible & Auto-dismiss) */}
      {/* ----------------------------------------------------------- */}
      {showReconnectedBanner && effectiveOnline && (
        <section
          role="status"
          aria-live="polite"
          className="sticky top-14 sm:top-16 z-40 bg-emerald-600 text-white border-b border-emerald-700 shadow-md animate-fadeIn"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-white" />
              </div>
              <div>
                <span className="font-bold">Connection Restored:</span>{' '}
                <span className="text-emerald-100">
                  You are back online. Ride-booking actions, live GPS radar, and verified driver dispatch are now available.
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowReconnectedBanner(false)}
              className="p-1 rounded-lg hover:bg-emerald-700 text-emerald-200 hover:text-white transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Global Bootstrap / Action Toast Banners */}
      {isBootstrapping && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 text-center font-medium">
          Connecting to GIRLY safety & dispatch network...
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3"
        >
          <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="font-medium">{actionError}</span>
            </div>
            <button
              type="button"
              onClick={clearActionError}
              className="p-1 rounded-lg hover:bg-red-100 text-red-600 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3"
        >
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{actionSuccess}</span>
            </div>
            <button
              type="button"
              onClick={clearActionSuccess}
              className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-700 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Role-Specific View */}
      <main className="flex-1 pb-12">
        {role === 'passenger' && <PassengerView />}
        {role === 'driver' && <DriverView />}
        {role === 'admin' && <AdminView />}
      </main>

      {/* Subdued Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-rose-600 font-display text-sm tracking-tight">GIRLY</span>
            <span>·</span>
            <span>Women-Only Mobility & Safety Network India</span>
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center text-[11px] text-slate-400">
            <span>24/7 Helpline: 1800-419-GIRL</span>
            <span>·</span>
            <span>Police: 112 / 1091</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="text-slate-500 hover:text-rose-600 underline cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="text-slate-500 hover:text-rose-600 underline cursor-pointer"
            >
              Terms & Safety Policy
            </button>
          </div>
        </div>
      </footer>

      {/* Global Modals */}
      <SafetyCenterModal
        isOpen={isSosModalOpen}
        onClose={() => setIsSosModalOpen(false)}
      />

      <ShareRideModal
        isOpen={isShareRideModalOpen}
        onClose={() => setIsShareRideModalOpen(false)}
        ride={activeRide}
        passengerName={passenger.name}
        emergencyContacts={passenger.emergencyContacts}
      />

      <SafetyCheckInModal
        isOpen={isSafetyCheckInOpen}
        reason={safetyCheckInReason}
        onSafe={() => answerSafetyCheckIn(true)}
        onEmergency={() => {
          answerSafetyCheckIn(false);
          triggerSos('Passenger selected emergency support on safety check-in.');
        }}
        onShare={() => {
          answerSafetyCheckIn(true);
          setIsShareRideModalOpen(true);
        }}
      />

      <TripReceiptModal
        isOpen={isReceiptModalOpen}
        ride={activeRide}
        onPay={payForRide}
        onRate={rateRide}
        onClose={() => {
          setIsReceiptModalOpen(false);
          clearCompletedRide();
        }}
      />

      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {legalModal === 'privacy' ? 'GIRLY Privacy Policy (DPDP Act 2023)' : 'GIRLY Terms & Women-Only Safety Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Close legal dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed max-h-[70vh] overflow-y-auto">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    <strong>Purpose & Data Minimization:</strong> GIRLY collects name, verified mobile number, email, and live trip coordinates solely to provide women-only ride matching, safety telemetry, and SOS emergency response.
                  </p>
                  <p>
                    <strong>Identity Isolation:</strong> Passenger emergency contacts and phone numbers are withheld from unassigned drivers, and driver licence/RC records are restricted to authorized operations reviewers.
                  </p>
                  <p>
                    <strong>Your Rights:</strong> Under India’s Digital Personal Data Protection (DPDP) Act 2023, you may download a full JSON copy of your personal data or permanently delete your account from <em>Profile &gt; Privacy &amp; Data</em>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>Women-Only Eligibility:</strong> Access to GIRLY passenger booking and driver partner services is restricted to verified female passengers and female drivers holding valid Indian commercial licences and clean safety clearance.
                  </p>
                  <p>
                    <strong>Driver Verification Gate:</strong> Driver partners cannot go online or accept dispatches until licence, RC, and operations verification reach <strong>ACTIVE</strong> status.
                  </p>
                  <p>
                    <strong>Emergency SOS Disclosure:</strong> Triggering an SOS alert shares live vehicle telemetry, assigned driver details, and trip coordinates with GIRLY 24/7 Operations, designated emergency contacts, and emergency response numbers (112 / 1091).
                  </p>
                </>
              )}
            </div>
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="py-2 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
