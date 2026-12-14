import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  AlertTriangle,
  Car,
  FileCheck,
  Search,
  Headphones,
  Lock,
  KeyRound,
  Save
} from 'lucide-react';

export const AdminView: React.FC = () => {
  const {
    authUser,
    adminNeedsClaim,
    claimAdminPasscode,
    loginAdminPasscode,
    allDrivers,
    updateDriverVerificationStatus,
    activeRide,
    rideHistory,
    refundRide,
    safetyEvents,
    resolveSos,
    supportTickets,
    resolveSupportTicket,
    isRealTimeMonitorActive,
    safetyThresholds,
    updateAdminSafetyConfig
  } = useApp();

  const [activeTab, setActiveTab] = useState<'safety' | 'verification' | 'rides' | 'support'>('safety');
  const [resolutionNote, setResolutionNote] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [driverReviewNotes, setDriverReviewNotes] = useState<{ [driverId: string]: string }>({});

  // Admin Login / First-Run Claim State
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [isAdminAuthLoading, setIsAdminAuthLoading] = useState(false);

  // Safety Threshold Editor State
  const [deviationInput, setDeviationInput] = useState(safetyThresholds.maxDeviationMeters);
  const [stopDurationInput, setStopDurationInput] = useState(safetyThresholds.maxStopDurationSeconds);

  // Fleet & Rides Filter State
  const [rideSearchQuery, setRideSearchQuery] = useState('');
  const [rideStatusFilter, setRideStatusFilter] = useState<'ALL' | 'COMPLETED' | 'CANCELLED'>('ALL');

  useEffect(() => {
    setDeviationInput(safetyThresholds.maxDeviationMeters);
    setStopDurationInput(safetyThresholds.maxStopDurationSeconds);
  }, [safetyThresholds.maxDeviationMeters, safetyThresholds.maxStopDurationSeconds]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setIsAdminAuthLoading(true);
    try {
      if (adminNeedsClaim) {
        await claimAdminPasscode(adminPasscode);
      } else {
        await loginAdminPasscode(adminPasscode);
      }
      setAdminPasscode('');
    } catch (err: any) {
      setAdminAuthError(err?.message || 'Operations authentication failed.');
    } finally {
      setIsAdminAuthLoading(false);
    }
  };

  // Server-enforced Admin Gate
  if (authUser?.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-rose-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {adminNeedsClaim ? 'Setup Operations Admin Passcode' : 'GIRLY Operations Console Sign In'}
              </h2>
              <p className="text-xs text-slate-500">
                {adminNeedsClaim
                  ? 'First-run setup: claim the Operations Admin passcode to manage driver verification & SOS incidents.'
                  : 'Enter your Operations passcode to access live safety & fleet controls.'}
              </p>
            </div>
          </div>

          {adminAuthError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              {adminAuthError}
            </div>
          )}

          <form onSubmit={handleAdminAuthSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                {adminNeedsClaim ? 'Choose Admin Passcode (min 6 chars)' : 'Operations Passcode'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  minLength={6}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isAdminAuthLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {isAdminAuthLoading
                ? 'Verifying...'
                : adminNeedsClaim
                ? 'Claim Ops Console Passcode'
                : 'Unlock Operations Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeAlerts = safetyEvents.filter((e) => e.status === 'ACTIVE');
  const pendingDrivers = allDrivers.filter((d) => d.status !== 'ACTIVE');

  const handleResolveAlert = (eventId: string) => {
    resolveSos(eventId, resolutionNote || 'Safety protocol confirmed with passenger and driver. Event resolved.');
    setSelectedEventId(null);
    setResolutionNote('');
  };

  const filteredRideHistory = rideHistory.filter((ride) => {
    const matchesQuery =
      !rideSearchQuery.trim() ||
      ride.id.toLowerCase().includes(rideSearchQuery.toLowerCase()) ||
      ride.passengerName.toLowerCase().includes(rideSearchQuery.toLowerCase()) ||
      (ride.driverName || '').toLowerCase().includes(rideSearchQuery.toLowerCase()) ||
      ride.pickup.name.toLowerCase().includes(rideSearchQuery.toLowerCase());

    const matchesStatus =
      rideStatusFilter === 'ALL' ||
      (rideStatusFilter === 'COMPLETED' && ride.status === 'RIDE_COMPLETED') ||
      (rideStatusFilter === 'CANCELLED' && ride.status.startsWith('CANCELLED'));

    return matchesQuery && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* Top Operations Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Active SOS Alarms</span>
            <span className={`w-2.5 h-2.5 rounded-full ${activeAlerts.length > 0 ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`}></span>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {activeAlerts.length}
          </p>
          <span className="text-[11px] text-slate-400">Zero unaddressed</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Verified Women Drivers</span>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {allDrivers.filter((d) => d.status === 'ACTIVE').length} / {allDrivers.length}
          </p>
          <span className="text-[11px] text-emerald-600 font-medium">100% Background Screened</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Live Monitored Rides</span>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {activeRide ? 1 : 0}
          </p>
          <span className="text-[11px] text-slate-400">Active GPS Telemetry</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">24/7 Safety Fund Pool</span>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums font-mono">
            ₹{rideHistory.filter((r) => r.status === 'RIDE_COMPLETED').length * 5 + 450}
          </p>
          <span className="text-[11px] text-rose-600 font-medium">₹5 per completed ride</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 bg-white px-4 rounded-2xl border shadow-sm">
        <button
          onClick={() => setActiveTab('safety')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
            activeTab === 'safety'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Safety & SOS Desk ({activeAlerts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('verification')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
            activeTab === 'verification'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Driver Verification ({pendingDrivers.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('rides')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
            activeTab === 'rides'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Car className="w-4 h-4" />
          <span>Live Fleet & Trips</span>
        </button>

        <button
          onClick={() => setActiveTab('support')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
            activeTab === 'support'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Headphones className="w-4 h-4" />
          <span>Support Desk ({supportTickets.filter((t) => t.status !== 'RESOLVED').length})</span>
        </button>
      </div>

      {/* Safety Tab */}
      {activeTab === 'safety' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Live Incident & Anomaly Queue</h3>
                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                  <span className={`w-1.5 h-1.5 rounded-full ${isRealTimeMonitorActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                  <span>{isRealTimeMonitorActive ? 'Real-Time Monitor ACTIVE' : 'Monitor PAUSED'}</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated telemetry scanner: flags deviations exceeding {safetyThresholds.maxDeviationMeters}m or stationary stops &gt;{safetyThresholds.maxStopDurationSeconds}s.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-medium">Dev (m):</span>
                <input
                  type="number"
                  min={100}
                  max={5000}
                  value={deviationInput}
                  onChange={(e) => setDeviationInput(Number(e.target.value))}
                  className="w-16 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5 font-mono text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-medium">Stop (s):</span>
                <input
                  type="number"
                  min={30}
                  max={1800}
                  value={stopDurationInput}
                  onChange={(e) => setStopDurationInput(Number(e.target.value))}
                  className="w-16 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5 font-mono text-xs"
                />
              </div>
              <button
                onClick={() =>
                  updateAdminSafetyConfig({
                    maxDeviationMeters: deviationInput,
                    maxStopDurationSeconds: stopDurationInput
                  })
                }
                className="text-xs px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Apply</span>
              </button>
              <button
                onClick={() =>
                  updateAdminSafetyConfig({ isRealTimeMonitorActive: !isRealTimeMonitorActive })
                }
                className={`text-xs px-2.5 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                  isRealTimeMonitorActive
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                {isRealTimeMonitorActive ? 'Monitor Active' : 'Enable Monitor'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {safetyEvents.map((evt) => {
              const isSelected = selectedEventId === evt.id;
              return (
                <div
                  key={evt.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    evt.status === 'ACTIVE'
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          evt.severity === 'CRITICAL'
                            ? 'bg-red-600 text-white'
                            : 'bg-amber-500 text-slate-950'
                        }`}
                      >
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-slate-900">{evt.type}</span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              evt.status === 'ACTIVE'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {evt.status}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{evt.timestamp}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 font-medium">{evt.details}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Passenger: <strong>{evt.passengerName}</strong> ({evt.passengerPhone}) · Near: {evt.location.address}
                        </p>
                      </div>
                    </div>

                    {evt.status === 'ACTIVE' && (
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => setSelectedEventId(isSelected ? null : evt.id)}
                          className="py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
                        >
                          Resolve Protocol
                        </button>
                      </div>
                    )}
                  </div>

                  {isSelected && (
                    <div className="mt-3 pt-3 border-t border-red-200/80 space-y-2">
                      <label className="text-xs font-bold text-slate-700 block">
                        Safety Incident Resolution Log (Audit Record)
                      </label>
                      <input
                        type="text"
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        placeholder="e.g., Contacted passenger via verified line. Passenger confirmed safe arrival at destination."
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-rose-500 bg-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setSelectedEventId(null)}
                          className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleResolveAlert(evt.id)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                        >
                          Confirm Resolved
                        </button>
                      </div>
                    </div>
                  )}

                  {evt.actionTaken && (
                    <div className="mt-2 text-[11px] text-emerald-800 bg-emerald-50/80 p-2 rounded-xl border border-emerald-100">
                      <strong>Resolution Note:</strong> {evt.actionTaken}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Driver Verification Tab */}
      {activeTab === 'verification' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Female Driver Partner Verification Desk</h3>
            <p className="text-xs text-slate-500">
              Review submitted Driving License, Vehicle RC, and compliance details before activating drivers or requesting resubmission.
            </p>
          </div>

          <div className="space-y-3">
            {allDrivers.map((driver) => {
              const noteValue = driverReviewNotes[driver.id] || '';
              return (
                <div
                  key={driver.id}
                  className="p-4 rounded-2xl border border-slate-200 flex flex-col gap-3 text-xs"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                        <img
                          src={driver.avatar}
                          alt={driver.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{driver.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              driver.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : driver.status === 'REJECTED'
                                ? 'bg-red-100 text-red-800'
                                : driver.status === 'UNDER_REVIEW' || driver.status === 'RESUBMISSION_REQUIRED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {driver.status}
                          </span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          DL: <span className="font-mono">{driver.documents.drivingLicenseNumber}</span>
                          {driver.documents.dlExpiry ? ` (exp ${driver.documents.dlExpiry})` : ''} · RC:{' '}
                          <span className="font-mono">{driver.documents.rcNumber}</span>
                          {driver.documents.rcExpiry ? ` (exp ${driver.documents.rcExpiry})` : ''}
                        </p>
                        <p className="text-slate-600 font-medium">
                          Vehicle: {driver.vehicle.makeModel} ({driver.vehicle.plateNumber}) · Category: {driver.vehicle.category.toUpperCase()}
                          {driver.documents.docFileName ? ` · File: ${driver.documents.docFileName}` : ''}
                        </p>
                        {driver.verificationNotes && (
                          <p className="text-[11px] text-rose-700 mt-0.5">
                            Notes: {driver.verificationNotes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
                      {driver.status !== 'ACTIVE' ? (
                        <>
                          <button
                            onClick={() => updateDriverVerificationStatus(driver.id, 'ACTIVE', noteValue || undefined)}
                            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all cursor-pointer"
                          >
                            Approve & Activate
                          </button>
                          <button
                            onClick={() =>
                              updateDriverVerificationStatus(
                                driver.id,
                                'RESUBMISSION_REQUIRED',
                                noteValue || 'Please upload clear, valid DL and RC documents.'
                              )
                            }
                            className="py-2 px-3 rounded-xl border border-amber-300 text-amber-800 hover:bg-amber-50 font-semibold transition-all cursor-pointer"
                          >
                            Request Resubmission
                          </button>
                          <button
                            onClick={() =>
                              updateDriverVerificationStatus(
                                driver.id,
                                'REJECTED',
                                noteValue || 'Application rejected during background verification.'
                              )
                            }
                            className="py-2 px-3 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 font-semibold transition-all cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => updateDriverVerificationStatus(driver.id, 'UNDER_REVIEW', noteValue || undefined)}
                          className="py-2 px-3 rounded-xl border border-amber-300 text-amber-800 hover:bg-amber-50 font-medium transition-colors cursor-pointer"
                        >
                          Suspend / Review
                        </button>
                      )}
                    </div>
                  </div>

                  {driver.status !== 'ACTIVE' && (
                    <input
                      type="text"
                      value={noteValue}
                      onChange={(e) =>
                        setDriverReviewNotes((prev) => ({ ...prev, [driver.id]: e.target.value }))
                      }
                      placeholder="Optional verification / rejection / resubmission feedback note for driver..."
                      className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Fleet & Trips Tab */}
      {activeTab === 'rides' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Ride Fleet Dispatch Monitor</h3>
              <p className="text-xs text-slate-500">Live operational ledger of ongoing, completed, and cancelled rides</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={rideSearchQuery}
                  onChange={(e) => setRideSearchQuery(e.target.value)}
                  placeholder="Search ID, passenger, driver..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>
              <select
                value={rideStatusFilter}
                onChange={(e) => setRideStatusFilter(e.target.value as any)}
                className="text-xs py-1.5 px-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {activeRide && (
              <div className={`p-3.5 border rounded-2xl flex items-center justify-between text-xs transition-colors ${
                activeRide.status === 'SAFETY_ESCALATION'
                  ? 'bg-red-50 border-red-300 shadow-sm'
                  : 'bg-rose-50/70 border-rose-200'
              }`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-bold ${activeRide.status === 'SAFETY_ESCALATION' ? 'text-red-900' : 'text-rose-900'}`}>
                      ACTIVE: {activeRide.id}
                    </span>
                    {activeRide.status === 'SAFETY_ESCALATION' && (
                      <span className="text-[10px] bg-red-600 text-white font-bold px-2 py-0.5 rounded-full animate-pulse">
                        ESCALATED
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 mt-0.5">
                    {activeRide.passengerName} ➔ {activeRide.driverName} ({activeRide.vehicleModel})
                  </p>
                  {activeRide.anomalyReason && (
                    <p className="text-red-700 text-[11px] font-medium mt-1">
                      ⚠️ {activeRide.anomalyReason}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 font-mono">Trip PIN: {activeRide.tripPin}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-white text-[10px] font-bold ${
                  activeRide.status === 'SAFETY_ESCALATION' ? 'bg-red-600 animate-pulse' : 'bg-rose-600'
                }`}>
                  {activeRide.status}
                </span>
              </div>
            )}

            {filteredRideHistory.map((ride) => {
              const isCompleted = ride.status === 'RIDE_COMPLETED';
              return (
                <div
                  key={ride.id}
                  className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-slate-800">{ride.id}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                          isCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ride.status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-slate-400 text-[11px]">{ride.createdAt}</span>
                    </div>
                    <p className="text-slate-600 mt-1">
                      {ride.pickup.name} → {ride.destination.name}
                    </p>
                    <p className="text-slate-400 text-[11px]">
                      Driver: {ride.driverName || 'Unassigned'} · Fare: ₹{ride.fare} ({ride.paymentMethod} · {ride.paymentStatus})
                    </p>
                  </div>

                  <div className="text-right flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-sm text-slate-900">₹{ride.fare}</span>
                      <span className="block text-[10px] text-slate-400">GST & Safety Fund Included</span>
                    </div>
                    {ride.paymentStatus === 'PAID' && (
                      <button
                        type="button"
                        onClick={() => refundRide(ride.id)}
                        className="text-[11px] px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold cursor-pointer"
                      >
                        Issue Refund
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Support Desk Tab */}
      {activeTab === 'support' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Women Community Support Desk</h3>
            <p className="text-xs text-slate-500">Ticketing for lost items, driver inquiries, and safety feedback</p>
          </div>

          <div className="space-y-2">
            {supportTickets.map((t) => (
              <div
                key={t.id}
                className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{t.id}</span>
                    <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded">
                      {t.category}
                    </span>
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-semibold">
                      {t.priority}
                    </span>
                    <span className="text-slate-400 text-[10px]">{t.createdAt}</span>
                  </div>
                  <p className="text-slate-700 font-medium mt-1">{t.subject}</p>
                  <p className="text-slate-400 text-[11px]">By: {t.userName} ({t.userRole})</p>
                </div>

                <div className="shrink-0">
                  {t.status === 'RESOLVED' ? (
                    <span className="text-emerald-600 font-semibold text-xs">✓ Resolved</span>
                  ) : (
                    <button
                      onClick={() => resolveSupportTicket(t.id)}
                      className="py-1.5 px-3 rounded-lg bg-emerald-600 text-white font-medium text-xs hover:bg-emerald-700 cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
