import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  Power,
  Navigation,
  KeyRound,
  CheckCircle2,
  MapPin,
  TrendingUp,
  FileCheck,
  AlertOctagon,
  ArrowRight,
  Clock,
  X,
  Wallet,
  Lock,
  Upload,
  AlertTriangle
} from 'lucide-react';
import { DRIVER_AVATAR_1 } from '../data/mockData';

export const DriverView: React.FC = () => {
  const {
    authUser,
    testMode,
    loginDemoRole,
    setIsAuthModalOpen,
    currentDriver,
    toggleDriverOnline,
    incomingRideRequest,
    driverAcceptRide,
    driverRejectRide,
    activeRide,
    rideHistory,
    driverPayouts,
    driverArriveAtPickup,
    driverStartRideWithPin,
    completeRide,
    cancelRide,
    clearCompletedRide,
    submitDriverOnboarding,
    requestDriverPayout,
    setIsSosModalOpen,
    setRole,
    actionError,
    clearActionError
  } = useApp();

  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [onboardingTab, setOnboardingTab] = useState(false);

  // Onboarding form state
  const [dlNumber, setDlNumber] = useState('');
  const [rcNumber, setRcNumber] = useState('');
  const [dlExpiry, setDlExpiry] = useState('');
  const [rcExpiry, setRcExpiry] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleCategory, setVehicleCategory] = useState<'auto' | 'mini' | 'sedan' | 'ev'>('mini');
  const [docFileName, setDocFileName] = useState('');
  const [docDataUrl, setDocDataUrl] = useState('');
  const [isSubmittingDocs, setIsSubmittingDocs] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  // Payout UI state
  const [upiId, setUpiId] = useState('');
  const [payoutFeedback, setPayoutFeedback] = useState<string | null>(null);
  const [isProcessingPayout, setIsProcessingPayout] = useState(false);

  // 20-second countdown for incoming ride request
  const [countdownSec, setCountdownSec] = useState<number>(20);

  useEffect(() => {
    if (!currentDriver) return;
    setDlNumber(
      currentDriver.documents.drivingLicenseNumber === 'PENDING'
        ? ''
        : currentDriver.documents.drivingLicenseNumber
    );
    setRcNumber(currentDriver.documents.rcNumber === 'PENDING' ? '' : currentDriver.documents.rcNumber);
    setDlExpiry(currentDriver.documents.dlExpiry || '');
    setRcExpiry(currentDriver.documents.rcExpiry || '');
    setVehicleModel(
      currentDriver.vehicle.makeModel === 'Pending Vehicle Registration' ? '' : currentDriver.vehicle.makeModel
    );
    setVehiclePlate(currentDriver.vehicle.plateNumber === 'PENDING' ? '' : currentDriver.vehicle.plateNumber);
    setVehicleCategory(currentDriver.vehicle.category);
    setDocFileName(currentDriver.documents.docFileName || '');
    setUpiId(`${currentDriver.name.toLowerCase().replace(/\s+/g, '.')}@upi`);
    if (['PENDING', 'REJECTED', 'RESUBMISSION_REQUIRED'].includes(currentDriver.status)) {
      setOnboardingTab(true);
    }
  }, [currentDriver?.id, currentDriver?.status]);

  useEffect(() => {
    if (!incomingRideRequest) return;
    const updateCountdown = () => {
      const assignedAt = incomingRideRequest.assignedAtMs || Date.now();
      const elapsed = Math.floor((Date.now() - assignedAt) / 1000);
      const remaining = Math.max(0, 20 - elapsed);
      setCountdownSec(remaining);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [incomingRideRequest?.id, incomingRideRequest?.assignedAtMs]);

  // Role Isolation Gate: passengers/admins cannot access another driver's private dashboard
  if (authUser?.role !== 'driver' || !currentDriver) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xl space-y-4 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Female Driver Partner Portal</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              {authUser
                ? `You are currently signed in as ${authUser.name} (${authUser.role}). Sign in or register with a female Driver Partner account to manage documents, availability, and earnings.`
                : 'Sign in or register as a female Driver Partner to access the GIRLY Driver Console.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm cursor-pointer"
            >
              Sign In / Register Driver
            </button>
            {testMode && (
              <button
                type="button"
                onClick={() => loginDemoRole('driver')}
                className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs cursor-pointer"
              >
                Switch to Demo Driver (Kavitha)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setDocError('Document file must be under 300 KB (PNG, JPG, WebP, or PDF).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocFileName(file.name);
        setDocDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyPinAndStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRide) return;

    const result = await driverStartRideWithPin(activeRide.id, enteredPin);
    if (!result.success) {
      setPinError(result.message);
    } else {
      setPinError('');
      setEnteredPin('');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocError(null);
    setIsSubmittingDocs(true);
    try {
      await submitDriverOnboarding({
        dlNumber,
        rcNumber,
        dlExpiry: dlExpiry || undefined,
        rcExpiry: rcExpiry || undefined,
        docFileName: docFileName || undefined,
        docDataUrl: docDataUrl || undefined,
        vehicleModel,
        vehiclePlate,
        vehicleCategory
      });
      setOnboardingTab(false);
    } catch (err: any) {
      setDocError(err?.message || 'Unable to submit onboarding documents.');
    } finally {
      setIsSubmittingDocs(false);
    }
  };

  const handleRequestPayout = async () => {
    setIsProcessingPayout(true);
    setPayoutFeedback(null);
    try {
      const payout = await requestDriverPayout(upiId);
      if (payout) {
        setPayoutFeedback(`₹${payout.amount} settled instantly to ${payout.upiId} (Ref: ${payout.id}).`);
      }
    } finally {
      setIsProcessingPayout(false);
    }
  };

  const canSubmitOrResubmit = ['PENDING', 'REJECTED', 'RESUBMISSION_REQUIRED'].includes(currentDriver.status);
  const isDriverAssignedToActiveRide = activeRide && activeRide.driverId === currentDriver.id;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={clearActionError} className="underline font-semibold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Top Driver Status Header Bar */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-rose-300 shrink-0">
            <img
              src={currentDriver.avatar || DRIVER_AVATAR_1}
              alt="Driver Partner"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900">{currentDriver.name}</h2>
              {currentDriver.status === 'ACTIVE' ? (
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-md">
                  ✓ Verified Female Partner
                </span>
              ) : (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                    currentDriver.status === 'REJECTED'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {currentDriver.status.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              ⭐ {currentDriver.rating} rating · {currentDriver.totalTrips} safe trips completed · {currentDriver.vehicle.makeModel} ({currentDriver.vehicle.plateNumber})
            </p>
          </div>
        </div>

        {/* Status Pipeline & Online Toggle */}
        <div className="flex items-center gap-3 self-end md:self-center">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold">
            <span className="text-slate-500">Status:</span>
            <span
              className={`font-bold ${
                currentDriver.status === 'ACTIVE'
                  ? 'text-emerald-600'
                  : currentDriver.status === 'REJECTED'
                  ? 'text-red-600'
                  : currentDriver.status === 'UNDER_REVIEW' || currentDriver.status === 'RESUBMISSION_REQUIRED'
                  ? 'text-amber-600'
                  : 'text-slate-600'
              }`}
            >
              {currentDriver.status}
            </span>
          </div>

          <button
            onClick={toggleDriverOnline}
            disabled={currentDriver.status !== 'ACTIVE'}
            className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all ${
              currentDriver.status !== 'ACTIVE'
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : currentDriver.isOnline
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 cursor-pointer'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 cursor-pointer'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{currentDriver.isOnline ? 'ONLINE' : 'GO ONLINE'}</span>
          </button>
        </div>
      </div>

      {/* Driver Onboarding / Verification Pipeline Banner */}
      {currentDriver.status !== 'ACTIVE' && (
        <div
          className={`border rounded-3xl p-5 space-y-3 ${
            currentDriver.status === 'REJECTED'
              ? 'bg-red-50 border-red-300'
              : 'bg-amber-50 border-amber-300'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  currentDriver.status === 'REJECTED'
                    ? 'bg-red-600 text-white'
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                {currentDriver.status === 'REJECTED' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <FileCheck className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Driver Document Verification Workflow
                </h3>
                <p className="text-xs text-slate-700">
                  State: <strong>{currentDriver.status.replace(/_/g, ' ')}</strong> · Only drivers verified by GIRLY Operations Console (ACTIVE) can go online and accept rides.
                </p>
                {currentDriver.verificationNotes && (
                  <p className="text-xs font-semibold text-red-800 mt-1">
                    Operations Feedback: {currentDriver.verificationNotes}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canSubmitOrResubmit && (
                <button
                  onClick={() => setOnboardingTab(!onboardingTab)}
                  className="py-2 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs cursor-pointer"
                >
                  {onboardingTab
                    ? 'Hide Form'
                    : currentDriver.status === 'PENDING'
                    ? 'Submit ID & Vehicle RC'
                    : 'Resubmit Documents'}
                </button>
              )}
              {currentDriver.status === 'UNDER_REVIEW' && (
                <button
                  onClick={() => setRole('admin')}
                  className="py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer"
                >
                  Review in Ops Console →
                </button>
              )}
            </div>
          </div>

          {/* 4-Step Driver Onboarding Tracker */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
            <div className="p-2 rounded-xl bg-white/80 border border-emerald-300 text-emerald-900 font-semibold">
              1. Account Registered ✓
            </div>
            <div
              className={`p-2 rounded-xl bg-white/80 border font-semibold ${
                currentDriver.documents.drivingLicenseNumber !== 'PENDING'
                  ? 'border-emerald-300 text-emerald-900'
                  : 'border-amber-300 text-amber-900'
              }`}
            >
              2. Docs & Vehicle {currentDriver.documents.drivingLicenseNumber !== 'PENDING' ? '✓' : 'Pending'}
            </div>
            <div
              className={`p-2 rounded-xl bg-white/80 border font-semibold ${
                currentDriver.status === 'UNDER_REVIEW'
                  ? 'border-amber-400 text-amber-900'
                  : 'border-slate-200 text-slate-500'
              }`}
            >
              3. Ops Verification {currentDriver.status === 'UNDER_REVIEW' ? '(In Review)' : ''}
            </div>
            <div className="p-2 rounded-xl bg-white/80 border border-slate-200 text-slate-400 font-semibold">
              4. Active Dispatch
            </div>
          </div>

          {/* Functional Onboarding Submission / Resubmission Form */}
          {onboardingTab && canSubmitOrResubmit && (
            <form
              onSubmit={handleFormSubmit}
              className="mt-3 p-4 bg-white rounded-2xl border border-amber-200 space-y-3 animate-fadeIn"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  {currentDriver.status === 'PENDING'
                    ? 'Submit Driving License & Vehicle RC'
                    : 'Resubmit Updated Driving License & Vehicle RC'}
                </h4>
                <button
                  type="button"
                  onClick={() => setOnboardingTab(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {docError && (
                <p className="text-xs text-red-600 font-medium p-2 bg-red-50 rounded-xl border border-red-200">
                  {docError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Driving License Number
                  </label>
                  <input
                    type="text"
                    value={dlNumber}
                    onChange={(e) => setDlNumber(e.target.value)}
                    placeholder="e.g. KA0320180049211"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    DL Expiry Date
                  </label>
                  <input
                    type="date"
                    value={dlExpiry}
                    onChange={(e) => setDlExpiry(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Vehicle RC Number
                  </label>
                  <input
                    type="text"
                    value={rcNumber}
                    onChange={(e) => setRcNumber(e.target.value)}
                    placeholder="e.g. KA03EV4821"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    RC / Fitness Expiry Date
                  </label>
                  <input
                    type="date"
                    value={rcExpiry}
                    onChange={(e) => setRcExpiry(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Vehicle Make & Model
                  </label>
                  <input
                    type="text"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="e.g. Tata Nexon EV"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    License Plate Number
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="e.g. KA 03 EV 4821"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Upload DL / RC Proof (PNG, JPG, WebP, or PDF, max 300 KB)
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs text-slate-700">
                  <Upload className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="truncate">
                    {docFileName ? `Attached: ${docFileName}` : 'Choose file to attach (optional in preview)'}
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <select
                  value={vehicleCategory}
                  onChange={(e) => setVehicleCategory(e.target.value as any)}
                  className="text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="auto">Pink Auto</option>
                  <option value="mini">GIRLY Mini</option>
                  <option value="ev">GIRLY Green EV</option>
                  <option value="sedan">GIRLY Prime Sedan</option>
                </select>

                <button
                  type="submit"
                  disabled={isSubmittingDocs}
                  className="py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingDocs ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Main Driver Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Active Ride Flow & Incoming Requests (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {incomingRideRequest && (
            <div className="bg-gradient-to-br from-rose-50 to-pink-50 border-2 border-rose-400 rounded-3xl p-5 shadow-lg space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping"></span>
                  <span>New Female Passenger Request</span>
                </div>
                <span className="font-mono text-xs font-bold text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{countdownSec}s Auto-Reassign</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">
                    {incomingRideRequest.passengerName}
                  </h3>
                  <span className="text-xl font-black text-rose-600 font-mono">
                    ₹{incomingRideRequest.fare}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span>Pickup: <strong>{incomingRideRequest.pickup.name}</strong></span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Drop: <strong>{incomingRideRequest.destination.name}</strong> ({incomingRideRequest.distanceKm} km)</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  onClick={() => driverAcceptRide(incomingRideRequest.id)}
                  className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md shadow-rose-600/25 active:scale-95 transition-all cursor-pointer"
                >
                  Accept Ride
                </button>
                <button
                  onClick={() => driverRejectRide(incomingRideRequest.id)}
                  className="py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Decline & Re-Match
                </button>
              </div>
            </div>
          )}

          {isDriverAssignedToActiveRide && activeRide && (
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Current Navigation Stage
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeRide.status === 'DRIVER_EN_ROUTE' && 'Heading to Passenger Pickup'}
                    {activeRide.status === 'DRIVER_ARRIVED' && 'Arrived at Pickup · Waiting for Passenger'}
                    {activeRide.status === 'RIDE_IN_PROGRESS' && 'Trip in Progress to Destination'}
                    {activeRide.status === 'SAFETY_ESCALATION' && '⚠️ Safety Escalation Active · Telemetry Deviation Flagged'}
                    {activeRide.status === 'RIDE_COMPLETED' && 'Trip Completed'}
                  </h3>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-mono text-xs font-bold">
                  {activeRide.id}
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">
                    Passenger: {activeRide.passengerName}
                  </span>
                  <span className="text-slate-500 font-mono">{activeRide.passengerPhone}</span>
                </div>
                <div className="space-y-1 text-slate-600 pt-1 border-t border-slate-200/60">
                  <p>📍 <strong>Pickup:</strong> {activeRide.pickup.name}</p>
                  <p>🏁 <strong>Destination:</strong> {activeRide.destination.name}</p>
                </div>
              </div>

              {['DRIVER_ASSIGNED', 'DRIVER_EN_ROUTE'].includes(activeRide.status) && (
                <div className="space-y-2">
                  <button
                    onClick={() => driverArriveAtPickup(activeRide.id)}
                    className="w-full py-3.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm shadow-md shadow-sky-600/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>I Have Arrived at Pickup</span>
                  </button>
                  <button
                    onClick={() => cancelRide(activeRide.id, 'driver', 'Driver unable to reach pickup')}
                    className="w-full py-2 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs cursor-pointer"
                  >
                    Cancel Assigned Ride
                  </button>
                </div>
              )}

              {activeRide.status === 'DRIVER_ARRIVED' && (
                <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 space-y-3">
                  <div className="flex items-center gap-2 text-rose-900 font-bold text-xs uppercase tracking-wider">
                    <KeyRound className="w-4 h-4 text-rose-600" />
                    <span>Enter Passenger&apos;s 4-Digit Trip PIN</span>
                  </div>
                  <p className="text-xs text-rose-800">
                    For women&apos;s passenger protection, verify the 4-digit PIN with the passenger before starting.
                  </p>

                  <form onSubmit={handleVerifyPinAndStart} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="e.g. 4821"
                        value={enteredPin}
                        onChange={(e) => {
                          setEnteredPin(e.target.value);
                          setPinError('');
                        }}
                        className="flex-1 text-center font-mono text-lg font-bold tracking-widest p-2.5 rounded-xl border border-rose-300 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                        required
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer"
                      >
                        Verify & Start
                      </button>
                    </div>
                    {pinError && (
                      <p className="text-xs font-semibold text-red-600">{pinError}</p>
                    )}
                  </form>

                  <button
                    onClick={() => cancelRide(activeRide.id, 'driver', 'Passenger no-show at pickup')}
                    className="w-full py-2 px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-100/50 text-rose-700 font-medium text-xs cursor-pointer"
                  >
                    Cancel Ride (No Show)
                  </button>
                </div>
              )}

              {['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status) && (
                <div className="space-y-2">
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                      activeRide.status === 'SAFETY_ESCALATION'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    {activeRide.status === 'SAFETY_ESCALATION' ? (
                      <AlertOctagon className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span>
                      {activeRide.status === 'SAFETY_ESCALATION'
                        ? `Route deviation flagged. Ensure passenger safety and proceed to ${activeRide.destination.name}.`
                        : `Trip started. Driving towards ${activeRide.destination.name}.`}
                    </span>
                  </div>

                  <button
                    onClick={() => completeRide(activeRide.id)}
                    className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Complete Ride & Collect Fare (₹{activeRide.fare})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeRide.status === 'RIDE_COMPLETED' && (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-3 animate-fadeIn">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-slate-900">Trip Concluded Successfully</h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      ₹{activeRide.fare} has been credited to your daily earnings.
                    </p>
                  </div>
                  <button
                    onClick={() => clearCompletedRide()}
                    className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                  >
                    Ready for Next Passenger
                  </button>
                </div>
              )}
            </div>
          )}

          {!incomingRideRequest && !isDriverAssignedToActiveRide && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                <Navigation className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                {currentDriver.status !== 'ACTIVE'
                  ? 'Verification Required Before Driving'
                  : currentDriver.isOnline
                  ? 'Searching for nearby female passengers...'
                  : 'You are currently Offline'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {currentDriver.status !== 'ACTIVE'
                  ? 'Submit your license & RC documents above and await Operations verification.'
                  : currentDriver.isOnline
                  ? 'Stay near high-demand areas like Indiranagar, Koramangala or Whitefield to receive quick rides.'
                  : 'Toggle the switch above to go online and start accepting safe women-only rides.'}
              </p>
            </div>
          )}

          {/* Driver Recent Completed Trips */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Recent Partner Trips ({rideHistory.length})</h3>
            {rideHistory.length === 0 ? (
              <p className="text-xs text-slate-400">No trips recorded for this partner yet.</p>
            ) : (
              <div className="space-y-2">
                {rideHistory.slice(0, 5).map((r) => (
                  <div key={r.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">{r.pickup.name} → {r.destination.name}</p>
                      <p className="text-[11px] text-slate-500">{r.id} · {r.status.replace(/_/g, ' ')}</p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">₹{r.fare}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Earnings, UPI Payout & Safety (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Unsettled Earnings
                </span>
                <h3 className="text-2xl font-black text-slate-900 font-mono">
                  ₹{currentDriver.todayEarnings}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 block text-[11px]">Completed Trips</span>
                <span className="font-bold text-slate-800 text-sm">{currentDriver.totalTrips}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 block text-[11px]">Safety Rating</span>
                <span className="font-bold text-slate-800 text-sm">⭐ {currentDriver.rating}</span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase block">
                Registered Payout UPI ID
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 font-mono"
              />
              <button
                onClick={handleRequestPayout}
                disabled={isProcessingPayout || currentDriver.todayEarnings <= 0}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>
                  {isProcessingPayout
                    ? 'Settling Payout...'
                    : currentDriver.todayEarnings > 0
                    ? `Withdraw ₹${currentDriver.todayEarnings} via UPI`
                    : 'No Pending Balance'}
                </span>
              </button>

              {payoutFeedback && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium">
                  {payoutFeedback}
                </div>
              )}

              {driverPayouts.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Recent Payouts</p>
                  {driverPayouts.slice(0, 3).map((p) => (
                    <div key={p.id} className="text-[11px] flex items-center justify-between text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span className="font-mono">{p.id} · {p.upiId}</span>
                      <span className="font-bold text-emerald-700">₹{p.amount} ✓</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-rose-400">
              <Shield className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Driver Partner Safety Shield</h3>
            </div>
            <p className="text-xs text-slate-300">
              As a woman driver-partner, your safety is our utmost priority. 24x7 emergency assistance is 1 tap away.
            </p>
            <button
              onClick={() => setIsSosModalOpen(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4" />
              <span>Driver Emergency SOS</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
