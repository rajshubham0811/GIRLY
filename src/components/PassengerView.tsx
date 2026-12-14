import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { LocationPoint, SaferPickupRecommendation, SupportTicket } from '../types';
import { POPULAR_LOCATIONS, VEHICLE_OPTIONS } from '../data/mockData';
import { MapCanvas } from './MapCanvas';
import { SaferPickupModal } from './SaferPickupModal';
import { evaluatePickupSafety } from '../services/safetyService';
import { apiRequest } from '../services/apiClient';
import {
  calculateDistanceKm,
  estimateDurationMins,
  calculateFare,
  calculateRouteProgress
} from '../services/locationService';
import {
  MapPin,
  Navigation,
  Shield,
  ShieldAlert,
  Clock,
  Share2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Search,
  KeyRound,
  WifiOff,
  Crosshair,
  ArrowUpDown,
  History,
  Headphones,
  Star,
  Send
} from 'lucide-react';

export const PassengerView: React.FC = () => {
  const {
    authUser,
    setIsAuthModalOpen,
    loginDemoRole,
    passenger,
    activeRide,
    rideHistory,
    transactions,
    isSearchingDriver,
    requestRide,
    cancelRide,
    driverArriveAtPickup,
    driverStartRideWithPin,
    completeRide,
    clearCompletedRide,
    allDrivers,
    setIsSosModalOpen,
    setIsShareRideModalOpen,
    triggerSimulatedSafetyAnomaly,
    testMode,
    isRealTimeMonitorActive,
    isNetworkOnline,
    createSupportTicket,
    actionError,
    clearActionError
  } = useApp();

  // Booking Form State
  const [pickup, setPickup] = useState<LocationPoint>(POPULAR_LOCATIONS[0]);
  const [destination, setDestination] = useState<LocationPoint>(POPULAR_LOCATIONS[4]);
  const [selectedVehicle, setSelectedVehicle] = useState<'auto' | 'mini' | 'sedan' | 'ev'>('ev');

  // Safer Pickup State
  const [saferEvaluation, setSaferEvaluation] = useState(evaluatePickupSafety(POPULAR_LOCATIONS[0]));
  const [isSaferModalOpen, setIsSaferModalOpen] = useState(false);
  const [selectedSaferPickup, setSelectedSaferPickup] = useState<SaferPickupRecommendation | null>(null);
  const [saferPickupApplied, setSaferPickupApplied] = useState(false);

  // Search & Autocomplete States
  const [pickupQuery, setPickupQuery] = useState(POPULAR_LOCATIONS[0].name);
  const [destQuery, setDestQuery] = useState(POPULAR_LOCATIONS[4].name);
  const [pickupResults, setPickupResults] = useState<LocationPoint[]>(POPULAR_LOCATIONS);
  const [destResults, setDestResults] = useState<LocationPoint[]>(POPULAR_LOCATIONS);
  const [isSelectingPickup, setIsSelectingPickup] = useState(false);
  const [isSelectingDest, setIsSelectingDest] = useState(false);
  const [mapClickMode, setMapClickMode] = useState<'none' | 'pickup' | 'destination'>('none');

  // GPS Geolocation States
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'granted' | 'denied' | 'unavailable'>('idle');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  // Booking feedback state
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Active tab: Book / History & Support
  const [viewTab, setViewTab] = useState<'book' | 'history' | 'support'>('book');

  // Support Ticket Form State
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('Safety');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketPriority, setTicketPriority] = useState<SupportTicket['priority']>('NORMAL');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  // Re-evaluate safety whenever pickup changes
  useEffect(() => {
    const evalResult = evaluatePickupSafety(pickup);
    setSaferEvaluation(evalResult);
    if (evalResult.needsRecommendation && !saferPickupApplied) {
      setSelectedSaferPickup(evalResult.primaryRecommendation);
    }
  }, [pickup, saferPickupApplied]);

  // Query location autocomplete API with graceful local fallback
  const searchLocations = useCallback(
    async (query: string, target: 'pickup' | 'dest') => {
      const lower = query.trim().toLowerCase();
      const localMatches = lower
        ? POPULAR_LOCATIONS.filter(
            (l) => l.name.toLowerCase().includes(lower) || l.address.toLowerCase().includes(lower)
          )
        : POPULAR_LOCATIONS;

      if (target === 'pickup') setPickupResults(localMatches);
      else setDestResults(localMatches);

      if (!isNetworkOnline || query.trim().length < 3) return;

      try {
        const res = await apiRequest<{ locations: LocationPoint[] }>(
          `/api/locations/search?q=${encodeURIComponent(query.trim())}`
        );
        if (Array.isArray(res.locations) && res.locations.length > 0) {
          if (target === 'pickup') setPickupResults(res.locations);
          else setDestResults(res.locations);
        }
      } catch {
        // Keep local fallback results
      }
    },
    [isNetworkOnline]
  );

  const handleSelectPickup = (loc: LocationPoint) => {
    setPickup(loc);
    setPickupQuery(loc.name);
    setIsSelectingPickup(false);
    setSaferPickupApplied(false);
    setBookingError(null);
    const evalResult = evaluatePickupSafety(loc);
    if (evalResult.needsRecommendation) {
      setIsSaferModalOpen(true);
    }
  };

  const handleSelectDestination = (loc: LocationPoint) => {
    setDestination(loc);
    setDestQuery(loc.name);
    setIsSelectingDest(false);
    setBookingError(null);
  };

  const handleSwapLocations = () => {
    const prevPickup = pickup;
    const prevDest = destination;
    setPickup(prevDest);
    setPickupQuery(prevDest.name);
    setDestination(prevPickup);
    setDestQuery(prevPickup.name);
    setSaferPickupApplied(false);
    setBookingError(null);
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsMessage('GPS geolocation is not supported on this browser. Please select a pickup point manually.');
      return;
    }

    setGpsStatus('locating');
    setGpsMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        // Clamp or use real coords; if outside Bengaluru corridor, show real coords cleanly
        const gpsLoc: LocationPoint = {
          name: `My GPS Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
          address: `Live device GPS fix (±${Math.round(pos.coords.accuracy || 25)}m accuracy)`,
          lat: latitude,
          lng: longitude,
          safetyScore: 82,
          isCommercialHub: false
        };
        setGpsStatus('granted');
        setGpsMessage(`GPS locked (±${Math.round(pos.coords.accuracy || 25)}m)`);
        handleSelectPickup(gpsLoc);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('denied');
          setGpsMessage('Location permission denied. Enable location access in browser settings or pick a stop from the list.');
        } else {
          setGpsStatus('unavailable');
          setGpsMessage('Unable to acquire GPS signal right now. Please select your pickup location below.');
        }
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 15000 }
    );
  };

  const handleMapClick = (coords: { lat: number; lng: number }) => {
    if (activeRide || mapClickMode === 'none') return;
    const pinLoc: LocationPoint = {
      name: `Pinned Spot (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      address: 'Custom pinned coordinate on Bengaluru Mobility Radar',
      lat: coords.lat,
      lng: coords.lng,
      safetyScore: 72
    };
    if (mapClickMode === 'pickup') {
      handleSelectPickup(pinLoc);
    } else {
      handleSelectDestination(pinLoc);
    }
    setMapClickMode('none');
  };

  const handleApplySaferPickup = (rec: SaferPickupRecommendation) => {
    const newPickupPoint: LocationPoint = {
      name: rec.name,
      address: rec.address,
      lat: rec.lat,
      lng: rec.lng,
      safetyScore: 98,
      isCommercialHub: true
    };
    setPickup(newPickupPoint);
    setPickupQuery(rec.name);
    setSelectedSaferPickup(rec);
    setSaferPickupApplied(true);
    setIsSaferModalOpen(false);
  };

  const currentDistance = calculateDistanceKm(pickup.lat, pickup.lng, destination.lat, destination.lng);
  const isSameOrTooClose = currentDistance < 0.2;
  const currentDuration = estimateDurationMins(currentDistance);
  const fareDetails = calculateFare(selectedVehicle, currentDistance);
  const onlineVerifiedDriversCount = allDrivers.filter((d) => d.status === 'ACTIVE' && d.isOnline).length;

  const handleBookRide = async () => {
    if (!isNetworkOnline) return;
    if (isSameOrTooClose) {
      setBookingError('Pickup and destination cannot be the same location. Please select a different destination.');
      return;
    }
    setBookingError(null);
    clearActionError();
    try {
      await requestRide({
        pickup,
        destination,
        vehicleCategory: selectedVehicle,
        saferPickupSelected: saferPickupApplied
      });
    } catch (err: any) {
      setBookingError(err?.message || 'Unable to book ride right now. Please try again.');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim()) return;
    setIsSubmittingTicket(true);
    try {
      await createSupportTicket({
        userName: passenger.name,
        userRole: 'passenger',
        subject: ticketSubject.trim(),
        category: ticketCategory,
        priority: ticketPriority,
        status: 'OPEN',
        rideId: activeRide?.id || rideHistory[0]?.id
      });
      setTicketSubject('');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const routeProgress = activeRide
    ? calculateRouteProgress(
        activeRide.currentCarPos,
        activeRide.pickup,
        activeRide.destination,
        activeRide.distanceKm
      )
    : null;

  if (authUser?.role !== 'passenger') {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Women-Only Passenger Portal</h2>
            <p className="text-xs text-slate-500">
              {authUser
                ? `You are currently signed in as ${authUser.role}. Sign in with a verified female passenger account to book rides.`
                : 'Sign in or register a verified female passenger account to book rides, manage emergency contacts, and track trips.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Sign In / Register Passenger
            </button>
            {testMode && (
              <button
                type="button"
                onClick={() => loginDemoRole('passenger')}
                className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Switch to Demo Passenger (Priya)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* Top Sub-Navigation Tabs for Passenger */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 bg-white rounded-2xl border border-slate-200 shadow-sm text-xs font-semibold">
          <button
            onClick={() => setViewTab('book')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
              viewTab === 'book' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{activeRide ? 'Active Ride' : 'Book Ride'}</span>
          </button>
          <button
            onClick={() => setViewTab('history')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
              viewTab === 'history' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>My Rides ({rideHistory.length})</span>
          </button>
          <button
            onClick={() => setViewTab('support')}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
              viewTab === 'support' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>24/7 Support</span>
          </button>
        </div>

        {viewTab === 'book' && !activeRide && (
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-rose-300 text-slate-700 font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <Crosshair className={`w-3.5 h-3.5 text-rose-600 ${gpsStatus === 'locating' ? 'animate-spin' : ''}`} />
              <span>{gpsStatus === 'locating' ? 'Locating GPS...' : 'Use My GPS'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMapClickMode(mapClickMode === 'pickup' ? 'none' : 'pickup')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                mapClickMode === 'pickup'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300'
              }`}
            >
              {mapClickMode === 'pickup' ? 'Tap Map for Pickup...' : 'Pin Pickup on Map'}
            </button>
            <button
              type="button"
              onClick={() => setMapClickMode(mapClickMode === 'destination' ? 'none' : 'destination')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                mapClickMode === 'destination'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
              }`}
            >
              {mapClickMode === 'destination' ? 'Tap Map for Drop...' : 'Pin Drop on Map'}
            </button>
          </div>
        )}
      </div>

      {mapClickMode !== 'none' && !activeRide && (
        <div className="p-3 rounded-2xl bg-slate-900 text-white text-xs flex items-center justify-between gap-2">
          <span>
            Tap anywhere on the <strong>Live Mobility Radar</strong> map below to place your{' '}
            <strong>{mapClickMode === 'pickup' ? 'Pickup Point' : 'Destination'}</strong> pin.
          </span>
          <button
            type="button"
            onClick={() => setMapClickMode('none')}
            className="text-[11px] underline text-rose-300 font-semibold cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* GPS Status Feedback */}
      {gpsMessage && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
            gpsStatus === 'granted'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span>{gpsMessage}</span>
          <button
            onClick={() => setGpsMessage(null)}
            className="text-[11px] underline font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Safer Pickup Alert Banner */}
      {viewTab === 'book' && saferEvaluation.needsRecommendation && !saferPickupApplied && !activeRide && (
        <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-transparent border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                GIRLY Safer Pickup Recommendation
              </p>
              <h2 className="text-sm font-semibold text-slate-900">
                For your safety, we recommend moving to a busier pickup location.
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Nearby: {saferEvaluation.primaryRecommendation?.name} ({saferEvaluation.primaryRecommendation?.distanceMeters}m away · {saferEvaluation.primaryRecommendation?.walkMins} min walk)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsSaferModalOpen(true)}
              className="py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span>View Busier Spots</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation of applied safer pickup */}
      {viewTab === 'book' && saferPickupApplied && !activeRide && (
        <div className="bg-sky-50 border border-sky-300 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs text-sky-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              <strong>Moved to Recommended Busier Location:</strong> {pickup.name} (Monitored public transit zone)
            </span>
          </div>
          <button
            onClick={() => setSaferPickupApplied(false)}
            className="text-sky-700 underline text-xs font-medium hover:text-sky-900 cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {viewTab === 'history' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Your GIRLY Ride History</h2>
              <p className="text-xs text-slate-500">Complete verified log of past and cancelled trips</p>
            </div>
          </div>
          {rideHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No past rides recorded yet. Book your first verified women-only ride!
            </div>
          ) : (
            <div className="space-y-3">
              {rideHistory.map((ride) => {
                const txn = transactions.find((t) => t.rideId === ride.id);
                return (
                  <div
                    key={ride.id}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-slate-900">{ride.id}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            ride.status === 'RIDE_COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {ride.status.replace(/_/g, ' ')}
                        </span>
                        {ride.paymentStatus === 'REFUNDED' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                            REFUNDED
                          </span>
                        )}
                        <span className="text-slate-400">{ride.createdAt}</span>
                      </div>
                      <p className="font-medium text-slate-800">
                        📍 {ride.pickup.name} → 🏁 {ride.destination.name}
                      </p>
                      <p className="text-slate-500">
                        Driver: {ride.driverName || 'N/A'} · {ride.distanceKm} km · Payment: {ride.paymentMethod} ({ride.paymentStatus})
                        {txn ? ` · Ref: ${txn.referenceId}` : ''}
                      </p>
                      {ride.rating && (
                        <p className="text-amber-700 font-medium flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>Rated {ride.rating}/5 {ride.feedback ? `— "${ride.feedback}"` : ''}</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-base font-black font-mono text-slate-900">₹{ride.fare}</span>
                      <span className="block text-[10px] text-slate-400">{ride.vehicleCategory.toUpperCase()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {viewTab === 'support' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4 max-w-2xl">
          <div>
            <h2 className="text-base font-bold text-slate-900">GIRLY 24/7 Women Support Desk</h2>
            <p className="text-xs text-slate-500">Report a lost item, fare dispute, driver concern, or safety inquiry</p>
          </div>

          <form onSubmit={handleCreateTicket} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Category</label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value as any)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Safety">Safety Concern</option>
                  <option value="Lost Item">Lost Item</option>
                  <option value="Fare Dispute">Fare Dispute</option>
                  <option value="Driver Behavior">Driver Feedback</option>
                  <option value="Vehicle Quality">Vehicle Quality</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Priority</label>
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value as any)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Describe your request</label>
              <textarea
                rows={3}
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Provide trip details or how our 24/7 women support team can help..."
                className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmittingTicket}
              className="py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmittingTicket ? 'Submitting...' : 'Submit Support Ticket'}</span>
            </button>
          </form>
        </div>
      )}

      {viewTab === 'book' && (
        /* Main Grid: Map & Ride Panel */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Interactive Map Section (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="bg-white p-3.5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Live Mobility Radar · Bengaluru
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      onlineVerifiedDriversCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  ></span>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {onlineVerifiedDriversCount} Verified Women Drivers Online
                </span>
              </div>

              <MapCanvas
                pickup={pickup}
                destination={destination}
                saferRecommendations={saferEvaluation.recommendations}
                selectedSaferPickup={selectedSaferPickup}
                onSelectSaferPickup={(rec) => {
                  setSelectedSaferPickup(rec);
                  setIsSaferModalOpen(true);
                }}
                onMapClick={handleMapClick}
                activeRide={activeRide}
                drivers={allDrivers}
                heightClass="h-[360px] sm:h-[440px]"
              />

              {/* Quick Demo Location Helpers */}
              {!activeRide && (
                <div className="pt-1 flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
                  <span className="font-semibold text-slate-700">Quick Locations:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => handleSelectPickup(POPULAR_LOCATIONS[0])}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                    >
                      Indiranagar (Busy)
                    </button>
                    <button
                      onClick={() => handleSelectPickup(POPULAR_LOCATIONS[6])}
                      className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-medium cursor-pointer"
                    >
                      ⚠️ Dim Backlane (Safer Pickup)
                    </button>
                    <button
                      onClick={() => handleSelectDestination(POPULAR_LOCATIONS[4])}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                    >
                      RMZ Ecoworld
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ride Booking & Active Ride Panel (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-4">
            {!activeRide ? (
              /* Booking Interface */
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Book Safe Women Ride</h2>
                    <p className="text-xs text-slate-500">100% Verified Female Driver Partners</p>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <Shield className="w-4 h-4" />
                  </div>
                </div>

                {/* Pickup & Drop Searchable Autocomplete Inputs */}
                <div className="space-y-3">
                  {/* Pickup Field */}
                  <div className="relative">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                      Pickup Location
                    </label>
                    <div className="relative flex items-center">
                      <div className="absolute left-3.5 text-rose-500 pointer-events-none">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={pickupQuery}
                        onFocus={() => {
                          setIsSelectingPickup(true);
                          setIsSelectingDest(false);
                          searchLocations(pickupQuery, 'pickup');
                        }}
                        onChange={(e) => {
                          setPickupQuery(e.target.value);
                          setIsSelectingPickup(true);
                          searchLocations(e.target.value, 'pickup');
                        }}
                        placeholder="Search Bengaluru pickup spot..."
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-rose-400 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none transition-colors"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                    </div>

                    {isSelectingPickup && (
                      <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                        <div className="flex items-center justify-between px-2 py-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Select Pickup Spot</span>
                          <button
                            type="button"
                            onClick={() => setIsSelectingPickup(false)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        {pickupResults.length === 0 ? (
                          <p className="text-xs text-slate-400 px-2 py-2">No matching spots found.</p>
                        ) : (
                          pickupResults.map((loc, i) => (
                            <button
                              type="button"
                              key={i}
                              onClick={() => handleSelectPickup(loc)}
                              className="w-full text-left p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="font-semibold text-slate-800 truncate">{loc.name}</p>
                                <p className="text-[10px] text-slate-400 truncate">{loc.address}</p>
                              </div>
                              {loc.safetyScore !== undefined && loc.safetyScore < 70 && (
                                <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                                  Low activity
                                </span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Swap Button */}
                  <div className="flex justify-end -my-1">
                    <button
                      type="button"
                      onClick={handleSwapLocations}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Swap pickup and destination"
                    >
                      <ArrowUpDown className="w-3 h-3" />
                      <span>Swap</span>
                    </button>
                  </div>

                  {/* Destination Field */}
                  <div className="relative">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                      Destination
                    </label>
                    <div className="relative flex items-center">
                      <div className="absolute left-3.5 text-emerald-600 pointer-events-none">
                        <Navigation className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={destQuery}
                        onFocus={() => {
                          setIsSelectingDest(true);
                          setIsSelectingPickup(false);
                          searchLocations(destQuery, 'dest');
                        }}
                        onChange={(e) => {
                          setDestQuery(e.target.value);
                          setIsSelectingDest(true);
                          searchLocations(e.target.value, 'dest');
                        }}
                        placeholder="Search Bengaluru destination..."
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-emerald-400 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none transition-colors"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                    </div>

                    {isSelectingDest && (
                      <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1 max-h-56 overflow-y-auto">
                        <div className="flex items-center justify-between px-2 py-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Select Destination</span>
                          <button
                            type="button"
                            onClick={() => setIsSelectingDest(false)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        {destResults.length === 0 ? (
                          <p className="text-xs text-slate-400 px-2 py-2">No matching spots found.</p>
                        ) : (
                          destResults.map((loc, i) => (
                            <button
                              type="button"
                              key={i}
                              onClick={() => handleSelectDestination(loc)}
                              className="w-full text-left p-2 rounded-xl hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800 truncate">{loc.name}</p>
                                <p className="text-[10px] text-slate-400 truncate">{loc.address}</p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Trip Estimates Preview */}
                <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Est. Duration: <strong>~{currentDuration} mins</strong></span>
                  </div>
                  <div className="text-slate-600">
                    <span>Distance: <strong>{currentDistance} km</strong></span>
                  </div>
                </div>

                {/* Same-location or No-drivers warnings */}
                {isSameOrTooClose && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Pickup and destination must be at least 200m apart.</span>
                  </div>
                )}

                {onlineVerifiedDriversCount === 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>No verified female drivers are currently online. Switch to Driver Portal to go online or retry shortly.</span>
                  </div>
                )}

                {(bookingError || actionError) && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{bookingError || actionError}</span>
                    </div>
                    <button
                      onClick={() => {
                        setBookingError(null);
                        clearActionError();
                      }}
                      className="text-[11px] underline font-semibold shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Vehicle Category Selector */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                    Select Vehicle Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {VEHICLE_OPTIONS.map((veh) => {
                      const isSelected = selectedVehicle === veh.id;
                      const fare = calculateFare(veh.id, currentDistance);
                      const matchingDriversCount = allDrivers.filter(
                        (d) => d.status === 'ACTIVE' && d.isOnline && d.vehicle.category === veh.id
                      ).length;
                      return (
                        <button
                          type="button"
                          key={veh.id}
                          onClick={() => setSelectedVehicle(veh.id)}
                          className={`text-left p-3 rounded-2xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-rose-500 bg-rose-50/50 shadow-sm'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xl">{veh.icon}</span>
                            <span className="font-bold text-slate-900 tabular-nums text-sm">
                              ₹{fare.total}
                            </span>
                          </div>
                          <div className="mt-1">
                            <p className="text-xs font-bold text-slate-800">{veh.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {matchingDriversCount > 0 ? `${veh.etaMins}m away` : 'Nearest verified'} · {veh.capacity} seats
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Outage Guidance Box */}
                {!isNetworkOnline && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-950 animate-fadeIn">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-900">Ride Booking Paused (No Internet)</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Ride dispatch and route matching require an active network connection. Offline emergency siren and direct police helplines (112, 1091) remain fully active.
                      </p>
                    </div>
                  </div>
                )}

                {/* Primary Book CTA */}
                <button
                  onClick={handleBookRide}
                  disabled={isSearchingDriver || !isNetworkOnline || isSameOrTooClose}
                  aria-disabled={isSearchingDriver || !isNetworkOnline || isSameOrTooClose}
                  className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
                    !isNetworkOnline || isSameOrTooClose
                      ? 'bg-slate-200 text-slate-500 border border-slate-300 shadow-none cursor-not-allowed'
                      : isSearchingDriver
                      ? 'bg-rose-500 text-white cursor-wait'
                      : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20 active:scale-[0.98] cursor-pointer'
                  }`}
                >
                  {!isNetworkOnline ? (
                    <div className="flex items-center gap-2 text-slate-600">
                      <WifiOff className="w-4 h-4 text-slate-500" />
                      <span>Ride Booking Disabled (Offline)</span>
                    </div>
                  ) : isSearchingDriver ? (
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
                      <span>Finding Verified Female Driver...</span>
                    </div>
                  ) : (
                    <>
                      <span>Book {VEHICLE_OPTIONS.find((v) => v.id === selectedVehicle)?.name}</span>
                      <span className="font-mono">· ₹{fareDetails.total}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 pt-1">
                  <Shield className="w-3.5 h-3.5 text-rose-500" />
                  <span>Trip PIN verification & 24/7 Operations monitoring enabled</span>
                </div>
              </div>
            ) : (
              /* Active Ride State Card */
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className={`p-3.5 rounded-2xl border flex items-center justify-between transition-colors ${
                  activeRide.status === 'SAFETY_ESCALATION'
                    ? 'bg-red-50 border-red-300'
                    : 'bg-rose-50 border-rose-200'
                }`}>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${
                        activeRide.status === 'SAFETY_ESCALATION' ? 'text-red-700' : 'text-rose-600'
                      }`}>
                        Active Trip State
                      </span>
                      {activeRide.status === 'SAFETY_ESCALATION' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded-full animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                          <span>SAFETY ESCALATION ACTIVE</span>
                        </span>
                      ) : (
                        activeRide.status === 'RIDE_IN_PROGRESS' && isRealTimeMonitorActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span>Telemetry Monitored</span>
                          </span>
                        )
                      )}
                    </div>
                    <h3 className={`text-sm font-bold ${
                      activeRide.status === 'SAFETY_ESCALATION' ? 'text-red-950' : 'text-rose-950'
                    }`}>
                      {activeRide.status === 'SEARCHING_DRIVER' && 'Matching Verified Female Driver...'}
                      {activeRide.status === 'DRIVER_ASSIGNED' && 'Driver Assigned · Awaiting Confirmation'}
                      {activeRide.status === 'DRIVER_EN_ROUTE' && 'Driver En-Route to Pickup'}
                      {activeRide.status === 'DRIVER_ARRIVED' && 'Driver Has Arrived at Pickup'}
                      {activeRide.status === 'RIDE_IN_PROGRESS' && 'Trip in Progress to Destination'}
                      {activeRide.status === 'SAFETY_ESCALATION' && '🚨 Significant Route Deviation Escalated'}
                      {activeRide.status === 'RIDE_COMPLETED' && 'Trip Finished'}
                    </h3>
                  </div>
                  <div className={`w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs animate-pulse ${
                    activeRide.status === 'SAFETY_ESCALATION' ? 'bg-red-600' : 'bg-rose-600'
                  }`}>
                    {activeRide.status === 'SAFETY_ESCALATION'
                      ? '⚠️'
                      : activeRide.driverEtaMins !== undefined && activeRide.driverEtaMins > 0
                      ? `${activeRide.driverEtaMins}m`
                      : '✓'}
                  </div>
                </div>

                {/* Live Route Progress */}
                {['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status) && routeProgress && (
                  <div className={`p-4 rounded-2xl border text-white space-y-3 shadow-md transition-all ${
                    activeRide.status === 'SAFETY_ESCALATION'
                      ? 'bg-gradient-to-br from-red-950 via-slate-900 to-red-900 border-red-500/50'
                      : 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border-slate-700'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          activeRide.status === 'SAFETY_ESCALATION' ? 'bg-red-500 animate-ping' : 'bg-emerald-400 animate-ping'
                        }`}></span>
                        <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                          <Navigation className="w-3.5 h-3.5 text-rose-400 rotate-45" />
                          Live Route Progress
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                        activeRide.status === 'SAFETY_ESCALATION'
                          ? 'bg-red-500/30 text-red-200 border border-red-500/50 animate-pulse'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      }`}>
                        {routeProgress.progressPercent}% Completed
                      </span>
                    </div>

                    <div className="relative pt-3 pb-2">
                      <div className="h-2.5 w-full bg-slate-700/80 rounded-full overflow-hidden relative shadow-inner">
                        <div
                          className={`h-full transition-all duration-700 ease-out rounded-full ${
                            activeRide.status === 'SAFETY_ESCALATION'
                              ? 'bg-gradient-to-r from-amber-500 via-red-500 to-rose-600'
                              : 'bg-gradient-to-r from-rose-500 via-pink-500 to-emerald-400'
                          }`}
                          style={{ width: `${Math.max(5, Math.min(100, routeProgress.progressPercent))}%` }}
                        />
                      </div>
                      <div
                        className="absolute top-0 -ml-3.5 transition-all duration-700 ease-out z-10"
                        style={{ left: `${Math.max(3, Math.min(94, routeProgress.progressPercent))}%` }}
                      >
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 ${
                          activeRide.status === 'SAFETY_ESCALATION'
                            ? 'bg-red-600 border-white text-white animate-bounce'
                            : 'bg-rose-500 border-white text-white'
                        }`}>
                          <span className="text-xs">{activeRide.vehicleCategory === 'auto' ? '🛺' : '🚗'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-0.5">
                      <div className="flex items-center gap-1.5 max-w-[48%] truncate text-slate-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                        <span className="truncate font-medium">{activeRide.pickup.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 max-w-[48%] truncate text-rose-300 font-semibold justify-end">
                        <span className="truncate">{activeRide.destination.name}</span>
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/60 text-center">
                      <div className="bg-slate-800/70 rounded-xl p-2 border border-slate-700/50">
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Covered</p>
                        <p className="text-xs font-bold text-white font-mono mt-0.5">{routeProgress.coveredKm} km</p>
                      </div>
                      <div className="bg-slate-800/70 rounded-xl p-2 border border-slate-700/50">
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Remaining</p>
                        <p className="text-xs font-bold text-rose-300 font-mono mt-0.5">{routeProgress.remainingKm} km</p>
                      </div>
                      <div className="bg-slate-800/70 rounded-xl p-2 border border-slate-700/50">
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Est. Arrival</p>
                        <p className="text-xs font-bold text-emerald-300 font-mono mt-0.5">~{routeProgress.remainingMins} min</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Trip PIN Highlight */}
                <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between shadow-md">
                  <div>
                    <div className="flex items-center gap-1.5 text-rose-400 text-xs font-semibold">
                      <KeyRound className="w-4 h-4" />
                      <span>Your Security Trip PIN</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {activeRide.status === 'RIDE_IN_PROGRESS' || activeRide.status === 'SAFETY_ESCALATION'
                        ? 'Verified by driver at trip start'
                        : 'Share only with your verified driver to start ride'}
                    </p>
                  </div>
                  <div className="px-3.5 py-1.5 bg-rose-600 rounded-xl font-mono text-xl font-black tracking-widest text-white shadow-inner">
                    {activeRide.tripPin}
                  </div>
                </div>

                {/* Assigned Driver Profile Card */}
                {activeRide.driverName && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-rose-300 shrink-0">
                        <img
                          src={activeRide.driverAvatar || allDrivers[0]?.avatar}
                          alt="Driver Partner"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{activeRide.driverName}</h4>
                          <span className="text-[10px] bg-rose-100 text-rose-800 font-semibold px-2 py-0.5 rounded">
                            ✓ Verified Woman
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium">
                          ⭐ {activeRide.driverRating} · {activeRide.vehicleModel}
                        </p>
                        <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                          {activeRide.vehicleNumber} ({activeRide.vehicleColor || 'Clean Cab'})
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
                      <span>Fare: <strong>₹{activeRide.fare}</strong></span>
                      <span>Payment: <strong>{activeRide.paymentMethod} ({activeRide.paymentStatus})</strong></span>
                    </div>
                  </div>
                )}

                {/* Completed Trip Celebration Card */}
                {activeRide.status === 'RIDE_COMPLETED' && (
                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-3 animate-fadeIn">
                    <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">Trip Completed Safely</h4>
                      <p className="text-xs text-slate-600 mt-1">
                        Fare: <strong>₹{activeRide.fare}</strong> · {activeRide.paymentStatus === 'PAID' ? `Paid via ${activeRide.paymentMethod}` : 'Payment Pending'}
                      </p>
                    </div>
                    <button
                      onClick={() => clearCompletedRide()}
                      className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 active:scale-95 transition-all cursor-pointer"
                    >
                      Start New Booking
                    </button>
                  </div>
                )}

                {/* Quick Safety & Cancel Actions */}
                {activeRide.status !== 'RIDE_COMPLETED' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setIsShareRideModalOpen(true)}
                        className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-rose-500" />
                        <span>Share My Ride</span>
                      </button>

                      <button
                        onClick={() => setIsSosModalOpen(true)}
                        className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                      >
                        <Shield className="w-4 h-4" />
                        <span>Safety / SOS</span>
                      </button>
                    </div>

                    {!['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status) && (
                      <button
                        onClick={() => cancelRide(activeRide.id, 'passenger', 'Passenger cancelled ride before trip start')}
                        className="w-full py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Cancel Ride
                      </button>
                    )}
                  </div>
                )}

                {/* Test Mode Simulation Controls */}
                {testMode && activeRide.status !== 'RIDE_COMPLETED' && (
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
                      <span>TEST SIMULATION SHORTCUTS:</span>
                      <span className="text-[10px] bg-amber-200 px-1.5 py-0.5 rounded">DEV ONLY</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {['DRIVER_ASSIGNED', 'DRIVER_EN_ROUTE'].includes(activeRide.status) && (
                        <button
                          onClick={() => driverArriveAtPickup(activeRide.id)}
                          className="py-1.5 px-2 bg-white border border-amber-300 text-amber-900 text-[11px] rounded-lg font-medium hover:bg-amber-100 cursor-pointer"
                        >
                          Simulate Arrive at Pickup
                        </button>
                      )}

                      {['DRIVER_ASSIGNED', 'DRIVER_EN_ROUTE', 'DRIVER_ARRIVED'].includes(activeRide.status) && (
                        <button
                          onClick={() => driverStartRideWithPin(activeRide.id, activeRide.tripPin)}
                          className="py-1.5 px-2 bg-emerald-600 text-white text-[11px] rounded-lg font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          Verify PIN & Start Trip
                        </button>
                      )}

                      {['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status) && (
                        <>
                          <button
                            onClick={() => triggerSimulatedSafetyAnomaly('deviation')}
                            className="py-1.5 px-2 bg-white border border-rose-300 text-rose-700 text-[11px] rounded-lg font-medium hover:bg-rose-50 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>⚠️ Trigger Deviation</span>
                          </button>

                          <button
                            onClick={() => triggerSimulatedSafetyAnomaly('stop')}
                            className="py-1.5 px-2 bg-white border border-amber-300 text-amber-800 text-[11px] rounded-lg font-medium hover:bg-amber-50 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>⏱️ Trigger Long Stop</span>
                          </button>

                          <button
                            onClick={() => completeRide(activeRide.id)}
                            className="py-1.5 px-2 bg-emerald-600 text-white text-[11px] rounded-lg font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            Complete Trip
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => cancelRide(activeRide.id, 'passenger', 'Passenger requested cancellation')}
                        className="py-1.5 px-2 bg-white border border-slate-200 text-slate-700 text-[11px] rounded-lg font-medium hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel Ride
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <SaferPickupModal
        isOpen={isSaferModalOpen}
        onClose={() => setIsSaferModalOpen(false)}
        currentPickup={pickup}
        recommendations={saferEvaluation.recommendations}
        selectedRecommendation={selectedSaferPickup}
        onSelectRecommendation={(rec) => setSelectedSaferPickup(rec)}
        onConfirmMove={handleApplySaferPickup}
        onContinueCurrent={() => setIsSaferModalOpen(false)}
      />
    </div>
  );
};
