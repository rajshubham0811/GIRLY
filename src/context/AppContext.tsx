import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  UserRole,
  AuthUser,
  PassengerProfile,
  DriverProfile,
  DriverPayoutRecord,
  Ride,
  SafetyEvent,
  SupportTicket,
  EmergencyContact,
  LocationPoint,
  DriverVerificationStatus,
  PaymentTransaction
} from '../types';
import {
  INITIAL_PASSENGER,
  INITIAL_DRIVERS,
  INITIAL_RIDE_HISTORY,
  INITIAL_SAFETY_EVENTS
} from '../data/mockData';
import { generateRouteWaypoints } from '../services/locationService';
import {
  startEmergencySiren,
  stopEmergencySiren,
  evaluateRideSafetyTelemetry,
  DEFAULT_SAFETY_THRESHOLDS,
  RideTelemetrySample,
  RideSafetyThresholds
} from '../services/safetyService';
import { apiRequest, setAuthToken, getAuthToken, ApiError } from '../services/apiClient';

interface AppContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  testMode: boolean;
  setTestMode: (test: boolean) => void;

  // Auth & Session
  authUser: AuthUser | null;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isBootstrapping: boolean;
  actionError: string | null;
  clearActionError: () => void;
  actionSuccess: string | null;
  clearActionSuccess: () => void;
  loginUser: (email: string, password: string) => Promise<void>;
  registerUser: (params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'passenger' | 'driver';
    genderEligibleConfirmed: boolean;
    otpVerificationToken?: string;
    vehicleModel?: string;
    vehiclePlate?: string;
    vehicleCategory?: 'auto' | 'mini' | 'sedan' | 'ev';
    dlNumber?: string;
    rcNumber?: string;
  }) => Promise<void>;
  sendOtp: (phone: string, purpose: 'register' | 'login' | 'reset') => Promise<{
    challengeId: string;
    maskedPhone: string;
    deliveryMode: string;
    previewOtp?: string;
  }>;
  verifyOtp: (challengeId: string, otp: string) => Promise<{ otpVerificationToken: string }>;
  resetPasswordWithOtp: (phone: string, newPassword: string, otpVerificationToken: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  loginDemoRole: (targetRole: 'passenger' | 'driver') => Promise<void>;
  adminNeedsClaim: boolean;
  claimAdminPasscode: (passcode: string) => Promise<void>;
  loginAdminPasscode: (passcode: string) => Promise<void>;
  refreshState: () => Promise<void>;
  exportAccountData: () => Promise<Record<string, unknown>>;
  deleteAccount: () => Promise<void>;

  // Passenger
  passenger: PassengerProfile;
  updatePassengerProfile: (updates: Partial<PassengerProfile>) => Promise<void>;
  updateEmergencyContacts: (contacts: EmergencyContact[]) => Promise<void>;
  activeRide: Ride | null;
  rideHistory: Ride[];
  transactions: PaymentTransaction[];
  isSearchingDriver: boolean;

  // Driver
  currentDriver: DriverProfile | null;
  allDrivers: DriverProfile[];
  incomingRideRequest: Ride | null;
  driverPayouts: DriverPayoutRecord[];
  toggleDriverOnline: () => Promise<void>;
  updateDriverVerificationStatus: (
    driverId: string,
    status: DriverVerificationStatus,
    notes?: string
  ) => Promise<void>;
  submitDriverOnboarding: (data: {
    dlNumber: string;
    rcNumber: string;
    dlExpiry?: string;
    rcExpiry?: string;
    docFileName?: string;
    docDataUrl?: string;
    vehicleModel: string;
    vehiclePlate?: string;
    vehicleCategory: 'auto' | 'mini' | 'sedan' | 'ev';
  }) => Promise<void>;
  requestDriverPayout: (upiId?: string) => Promise<DriverPayoutRecord | null>;

  // Ride lifecycle
  requestRide: (params: {
    pickup: LocationPoint;
    destination: LocationPoint;
    vehicleCategory: 'auto' | 'mini' | 'sedan' | 'ev';
    saferPickupSelected: boolean;
  }) => Promise<Ride>;
  driverAcceptRide: (rideId: string) => Promise<void>;
  driverRejectRide: (rideId: string) => Promise<void>;
  driverArriveAtPickup: (rideId: string) => Promise<void>;
  driverStartRideWithPin: (rideId: string, enteredPin: string) => Promise<{ success: boolean; message: string }>;
  completeRide: (rideId: string) => Promise<void>;
  payForRide: (rideId: string, method: 'UPI' | 'CARD' | 'CASH' | 'WALLET', simulateFailure?: boolean) => Promise<void>;
  refundRide: (rideId: string) => Promise<void>;
  rateRide: (rideId: string, rating: number, feedback?: string) => Promise<void>;
  cancelRide: (rideId: string, cancelledBy: 'passenger' | 'driver', reason: string) => Promise<void>;
  clearCompletedRide: () => Promise<void>;

  // Safety
  safetyEvents: SafetyEvent[];
  isSosModalOpen: boolean;
  setIsSosModalOpen: (open: boolean) => void;
  isShareRideModalOpen: boolean;
  setIsShareRideModalOpen: (open: boolean) => void;
  isSafetyCheckInOpen: boolean;
  safetyCheckInReason: string;
  triggerSos: (customReason?: string) => Promise<void>;
  resolveSos: (eventId: string, notes: string) => Promise<void>;
  triggerSimulatedSafetyAnomaly: (type: 'deviation' | 'stop') => Promise<void>;
  answerSafetyCheckIn: (isSafe: boolean) => Promise<void>;
  isSirenActive: boolean;
  toggleSiren: () => void;
  isRealTimeMonitorActive: boolean;
  setIsRealTimeMonitorActive: (active: boolean) => void;
  safetyThresholds: RideSafetyThresholds;
  setSafetyThresholds: React.Dispatch<React.SetStateAction<RideSafetyThresholds>>;
  updateAdminSafetyConfig: (updates: Partial<{
    isRealTimeMonitorActive: boolean;
    maxDeviationMeters: number;
    maxStopDurationSeconds: number;
  }>) => Promise<void>;
  latestAnomalyDetected: string | null;

  // Network Connectivity & Outage State
  isNetworkOnline: boolean;
  setIsNetworkOnline: (online: boolean) => void;
  isOfflineSimulated: boolean;
  setIsOfflineSimulated: (sim: boolean) => void;

  // Admin & Support
  supportTickets: SupportTicket[];
  createSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'createdAt'>) => Promise<void>;
  resolveSupportTicket: (ticketId: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

interface BootstrapPayload {
  authUser: AuthUser;
  passenger: PassengerProfile;
  currentDriver: DriverProfile | null;
  allDrivers: DriverProfile[];
  activeRide: Ride | null;
  incomingRideRequest: Ride | null;
  rideHistory: Ride[];
  transactions?: PaymentTransaction[];
  safetyEvents: SafetyEvent[];
  supportTickets: SupportTicket[];
  payouts: DriverPayoutRecord[];
  safetyConfig: {
    isRealTimeMonitorActive: boolean;
    maxDeviationMeters: number;
    maxStopDurationSeconds: number;
    speedThresholdForStopKmh: number;
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRoleState] = useState<UserRole>('passenger');
  const [testMode, setTestMode] = useState<boolean>(true);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [adminNeedsClaim, setAdminNeedsClaim] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [passenger, setPassenger] = useState<PassengerProfile>(INITIAL_PASSENGER);
  const [allDrivers, setAllDrivers] = useState<DriverProfile[]>(INITIAL_DRIVERS);
  const [currentDriver, setCurrentDriver] = useState<DriverProfile | null>(null);
  const [driverPayouts, setDriverPayouts] = useState<DriverPayoutRecord[]>([]);

  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [rideHistory, setRideHistory] = useState<Ride[]>(INITIAL_RIDE_HISTORY);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [isSearchingDriver, setIsSearchingDriver] = useState<boolean>(false);
  const [incomingRideRequest, setIncomingRideRequest] = useState<Ride | null>(null);

  const [safetyEvents, setSafetyEvents] = useState<SafetyEvent[]>(INITIAL_SAFETY_EVENTS);
  const [isSosModalOpen, setIsSosModalOpen] = useState<boolean>(false);
  const [isShareRideModalOpen, setIsShareRideModalOpen] = useState<boolean>(false);
  const [isSafetyCheckInOpen, setIsSafetyCheckInOpen] = useState<boolean>(false);
  const [safetyCheckInReason, setSafetyCheckInReason] = useState<string>('');
  const [isSirenActive, setIsSirenActive] = useState<boolean>(false);

  const [isRealTimeMonitorActive, setIsRealTimeMonitorActive] = useState<boolean>(true);
  const [safetyThresholds, setSafetyThresholds] = useState<RideSafetyThresholds>(DEFAULT_SAFETY_THRESHOLDS);
  const [latestAnomalyDetected, setLatestAnomalyDetected] = useState<string | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<RideTelemetrySample[]>([]);

  const hasTriggeredCheckInForRideRef = useRef<{ [rideId: string]: boolean }>({});
  const activeRideRef = useRef<Ride | null>(activeRide);
  const currentCarPosRef = useRef<{ lat: number; lng: number } | null>(null);

  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [isOfflineSimulated, setIsOfflineSimulated] = useState<boolean>(false);
  const effectiveNetworkOnline = isNetworkOnline && !isOfflineSimulated;

  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  const clearActionError = useCallback(() => setActionError(null), []);
  const clearActionSuccess = useCallback(() => setActionSuccess(null), []);

  const showError = useCallback((err: unknown) => {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
    setActionError(message);
  }, []);

  const showSuccess = useCallback((msg: string) => {
    setActionSuccess(msg);
  }, []);

  useEffect(() => {
    if (!actionSuccess) return;
    const t = setTimeout(() => setActionSuccess(null), 4000);
    return () => clearTimeout(t);
  }, [actionSuccess]);

  useEffect(() => {
    activeRideRef.current = activeRide;
    if (activeRide?.currentCarPos) {
      currentCarPosRef.current = activeRide.currentCarPos;
    }
  }, [activeRide]);

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    setAuthUser(data.authUser);
    setPassenger(data.passenger);
    setCurrentDriver(data.currentDriver || null);
    setAllDrivers(data.allDrivers);
    setActiveRide(data.activeRide);
    setIncomingRideRequest(data.incomingRideRequest);
    setRideHistory(data.rideHistory);
    setTransactions(data.transactions || []);
    setSafetyEvents(data.safetyEvents);
    setSupportTickets(data.supportTickets);
    setDriverPayouts(data.payouts || []);
    if (data.safetyConfig) {
      setIsRealTimeMonitorActive(data.safetyConfig.isRealTimeMonitorActive);
      setSafetyThresholds({
        maxDeviationMeters: data.safetyConfig.maxDeviationMeters,
        maxStopDurationSeconds: data.safetyConfig.maxStopDurationSeconds,
        speedThresholdForStopKmh: data.safetyConfig.speedThresholdForStopKmh
      });
    }
  }, []);

  const refreshState = useCallback(async () => {
    if (!getAuthToken() || !effectiveNetworkOnline) return;
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      applyBootstrap(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthUser(null);
      }
    }
  }, [applyBootstrap, effectiveNetworkOnline]);

  // Initial startup: check admin status and establish verified preview passenger session
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const adminStat = await apiRequest<{ configured: boolean; needsClaim: boolean }>('/api/auth/admin-status');
        if (mounted) setAdminNeedsClaim(adminStat.needsClaim);

        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/demo', {
          method: 'POST',
          body: JSON.stringify({ role: 'passenger' })
        });
        setAuthToken(res.token);
        const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
        if (mounted) applyBootstrap(boot);
      } catch (err) {
        console.warn('Initial server bootstrap failed, offline fallback active:', err);
      } finally {
        if (mounted) setIsBootstrapping(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [applyBootstrap]);

  // Periodic sync so timeouts, ride state updates, and safety alerts stay synchronized
  useEffect(() => {
    if (!effectiveNetworkOnline || !authUser) return;
    const interval = setInterval(() => {
      refreshState();
    }, 5000);
    return () => clearInterval(interval);
  }, [effectiveNetworkOnline, authUser, refreshState]);

  // Clean up siren on unmount
  useEffect(() => {
    return () => {
      stopEmergencySiren();
    };
  }, []);

  // Auth actions
  const loginDemoRole = useCallback(
    async (targetRole: 'passenger' | 'driver') => {
      try {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/demo', {
          method: 'POST',
          body: JSON.stringify({ role: targetRole })
        });
        setAuthToken(res.token);
        const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
        applyBootstrap(boot);
        setRoleState(targetRole);
      } catch (err) {
        showError(err);
      }
    },
    [applyBootstrap, showError]
  );

  // Role tab switcher never silently hijacks a real authenticated session; views render clean Role Gates if mismatched
  const setRole = useCallback(
    async (nextRole: UserRole) => {
      setRoleState(nextRole);
      if (!effectiveNetworkOnline) return;
      if (nextRole === 'admin') {
        const adminStat = await apiRequest<{ configured: boolean; needsClaim: boolean }>('/api/auth/admin-status').catch(
          () => ({ configured: false, needsClaim: true })
        );
        setAdminNeedsClaim(adminStat.needsClaim);
      }
    },
    [effectiveNetworkOnline]
  );

  const sendOtp = async (phone: string, purpose: 'register' | 'login' | 'reset') => {
    return apiRequest<{
      challengeId: string;
      maskedPhone: string;
      deliveryMode: string;
      previewOtp?: string;
    }>('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose })
    });
  };

  const verifyOtp = async (challengeId: string, otp: string) => {
    return apiRequest<{ otpVerificationToken: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp })
    });
  };

  const resetPasswordWithOtp = async (phone: string, newPassword: string, otpVerificationToken: string) => {
    await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ phone, newPassword, otpVerificationToken })
    });
    showSuccess('Password reset complete. Sign in with your new password.');
  };

  const loginUser = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setAuthToken(res.token);
    const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
    applyBootstrap(boot);
    setRoleState(res.user.role);
    setIsAuthModalOpen(false);
    showSuccess(`Welcome back, ${res.user.name}`);
  };

  const registerUser = async (params: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'passenger' | 'driver';
    genderEligibleConfirmed: boolean;
    otpVerificationToken?: string;
    vehicleModel?: string;
    vehiclePlate?: string;
    vehicleCategory?: 'auto' | 'mini' | 'sedan' | 'ev';
    dlNumber?: string;
    rcNumber?: string;
  }) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params)
    });
    setAuthToken(res.token);
    const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
    applyBootstrap(boot);
    setRoleState(res.user.role);
    setIsAuthModalOpen(false);
    showSuccess(`Account verified & created for ${res.user.name}`);
  };

  const logoutUser = async () => {
    try {
      if (getAuthToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore
    }
    setAuthToken(null);
    setAuthUser(null);
    setCurrentDriver(null);
    setActiveRide(null);
    setIncomingRideRequest(null);
    setIsAuthModalOpen(true);
  };

  const exportAccountData = async () => {
    return apiRequest<Record<string, unknown>>('/api/account/export');
  };

  const deleteAccount = async () => {
    await apiRequest('/api/account', { method: 'DELETE' });
    setAuthToken(null);
    setAuthUser(null);
    setCurrentDriver(null);
    setActiveRide(null);
    setIncomingRideRequest(null);
    setIsAuthModalOpen(true);
    showSuccess('Your account and profile data have been permanently deleted.');
  };

  const claimAdminPasscode = async (passcode: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/admin-claim', {
      method: 'POST',
      body: JSON.stringify({ passcode })
    });
    setAuthToken(res.token);
    setAdminNeedsClaim(false);
    const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
    applyBootstrap(boot);
    setRoleState('admin');
    showSuccess('Operations Admin passcode configured and signed in.');
  };

  const loginAdminPasscode = async (passcode: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode })
    });
    setAuthToken(res.token);
    const boot = await apiRequest<BootstrapPayload>('/api/bootstrap');
    applyBootstrap(boot);
    setRoleState('admin');
    showSuccess('Signed in to GIRLY Operations Console.');
  };

  // Real-Time Ride Safety Telemetry Monitor & Server Sync
  useEffect(() => {
    if (!activeRide || !['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status)) {
      return;
    }

    const currentRideId = activeRide.id;
    const plannedWaypoints = generateRouteWaypoints(
      { lat: activeRide.pickup.lat, lng: activeRide.pickup.lng },
      { lat: activeRide.destination.lat, lng: activeRide.destination.lng },
      25
    );

    let waypointIdx = 0;

    const monitorInterval = setInterval(() => {
      let currentPos = currentCarPosRef.current || {
        lat: activeRide.pickup.lat,
        lng: activeRide.pickup.lng
      };

      setActiveRide((currentRide) => {
        if (!currentRide || currentRide.id !== currentRideId) return currentRide;
        if (!['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(currentRide.status)) return currentRide;

        if (!currentRide.anomalyDetected && waypointIdx < plannedWaypoints.length) {
          const nextPos = plannedWaypoints[waypointIdx];
          waypointIdx = Math.min(waypointIdx + 1, plannedWaypoints.length - 1);
          currentCarPosRef.current = nextPos;
          currentPos = nextPos;
          return { ...currentRide, currentCarPos: nextPos };
        }
        return currentRide;
      });

      if (effectiveNetworkOnline && getAuthToken()) {
        apiRequest(`/api/rides/${currentRideId}/telemetry`, {
          method: 'POST',
          body: JSON.stringify({ lat: currentPos.lat, lng: currentPos.lng })
        }).catch(() => {});
      }

      const now = Date.now();
      const newSample: RideTelemetrySample = {
        timestamp: now,
        lat: currentPos.lat,
        lng: currentPos.lng,
        speedKmh: 28
      };

      if (isRealTimeMonitorActive) {
        setTelemetryHistory((prev) => {
          const updated = [...prev.slice(-30), newSample];
          const currentRideState = activeRideRef.current || activeRide;
          const evaluation = evaluateRideSafetyTelemetry(
            currentRideState,
            updated,
            plannedWaypoints,
            safetyThresholds
          );

          if (evaluation.hasAnomaly && evaluation.reason) {
            setLatestAnomalyDetected(evaluation.reason);
            if (evaluation.escalateToSafetyEscalation) {
              setActiveRide((currentRide) => {
                if (!currentRide || currentRide.id !== currentRideId) return currentRide;
                return {
                  ...currentRide,
                  status: 'SAFETY_ESCALATION',
                  anomalyDetected: true,
                  anomalyReason: evaluation.reason
                };
              });
            }

            if (!hasTriggeredCheckInForRideRef.current[currentRideId]) {
              hasTriggeredCheckInForRideRef.current[currentRideId] = true;
              setSafetyCheckInReason(evaluation.reason);
              setIsSafetyCheckInOpen(true);

              if (effectiveNetworkOnline && getAuthToken()) {
                apiRequest('/api/safety/sos', {
                  method: 'POST',
                  body: JSON.stringify({
                    rideId: currentRideId,
                    type: evaluation.anomalyType || 'ROUTE_DEVIATION',
                    severity: evaluation.escalateToSafetyEscalation ? 'CRITICAL' : 'WARNING',
                    lat: evaluation.sampleLocation?.lat || currentPos.lat,
                    lng: evaluation.sampleLocation?.lng || currentPos.lng,
                    address: evaluation.details || 'Active transit corridor, Bengaluru',
                    reason: evaluation.reason
                  })
                })
                  .then(() => refreshState())
                  .catch(() => {});
              }
            }
          }
          return updated;
        });
      }
    }, 2500);

    return () => clearInterval(monitorInterval);
  }, [activeRide?.id, activeRide?.status, isRealTimeMonitorActive, safetyThresholds, effectiveNetworkOnline, refreshState]);

  const toggleSiren = () => {
    if (isSirenActive) {
      stopEmergencySiren();
      setIsSirenActive(false);
    } else {
      const started = startEmergencySiren();
      if (started) setIsSirenActive(true);
    }
  };

  const updatePassengerProfile = async (updates: Partial<PassengerProfile>) => {
    try {
      if (effectiveNetworkOnline && getAuthToken()) {
        await apiRequest('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify(updates)
        });
        await refreshState();
      } else {
        setPassenger((prev) => ({ ...prev, ...updates }));
      }
    } catch (err) {
      showError(err);
      throw err;
    }
  };

  const updateEmergencyContacts = async (contacts: EmergencyContact[]) => {
    try {
      if (effectiveNetworkOnline && getAuthToken()) {
        await apiRequest('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({ emergencyContacts: contacts })
        });
        await refreshState();
      } else {
        setPassenger((prev) => ({ ...prev, emergencyContacts: contacts }));
      }
    } catch (err) {
      showError(err);
    }
  };

  const toggleDriverOnline = async () => {
    if (!currentDriver) return;
    try {
      const res = await apiRequest<{ driver: DriverProfile }>('/api/drivers/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isOnline: !currentDriver.isOnline })
      });
      setCurrentDriver(res.driver);
      await refreshState();
    } catch (err) {
      showError(err);
    }
  };

  const updateDriverVerificationStatus = async (
    driverId: string,
    status: DriverVerificationStatus,
    notes?: string
  ) => {
    try {
      await apiRequest(`/api/admin/drivers/${driverId}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes })
      });
      await refreshState();
      showSuccess(`Driver status updated to ${status}`);
    } catch (err) {
      showError(err);
    }
  };

  const submitDriverOnboarding = async (data: {
    dlNumber: string;
    rcNumber: string;
    dlExpiry?: string;
    rcExpiry?: string;
    docFileName?: string;
    docDataUrl?: string;
    vehicleModel: string;
    vehiclePlate?: string;
    vehicleCategory: 'auto' | 'mini' | 'sedan' | 'ev';
  }) => {
    try {
      const res = await apiRequest<{ driver: DriverProfile }>('/api/drivers/onboarding', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      setCurrentDriver(res.driver);
      await refreshState();
      showSuccess('Documents submitted for Operations verification. Status is now UNDER_REVIEW.');
    } catch (err) {
      showError(err);
      throw err;
    }
  };

  const requestDriverPayout = async (upiId?: string): Promise<DriverPayoutRecord | null> => {
    try {
      const res = await apiRequest<{ payout: DriverPayoutRecord; driver: DriverProfile }>('/api/drivers/payout', {
        method: 'POST',
        body: JSON.stringify({ upiId })
      });
      setCurrentDriver(res.driver);
      setDriverPayouts((prev) => [res.payout, ...prev]);
      showSuccess(`Payout of ₹${res.payout.amount} processed to ${res.payout.upiId}`);
      return res.payout;
    } catch (err) {
      showError(err);
      return null;
    }
  };

  const requestRide = async (params: {
    pickup: LocationPoint;
    destination: LocationPoint;
    vehicleCategory: 'auto' | 'mini' | 'sedan' | 'ev';
    saferPickupSelected: boolean;
  }): Promise<Ride> => {
    if (!effectiveNetworkOnline) {
      throw new Error('Network connection unavailable. Ride booking is disabled while offline.');
    }
    if (isSearchingDriver) {
      throw new Error('Ride search already in progress.');
    }

    setIsSearchingDriver(true);
    setActionError(null);
    try {
      const res = await apiRequest<{ ride: Ride }>('/api/rides/request', {
        method: 'POST',
        body: JSON.stringify(params)
      });
      setActiveRide(res.ride);
      setIncomingRideRequest(res.ride);
      await refreshState();
      return res.ride;
    } catch (err) {
      showError(err);
      throw err;
    } finally {
      setIsSearchingDriver(false);
    }
  };

  const driverAcceptRide = async (rideId: string) => {
    try {
      const res = await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/accept`, { method: 'POST' });
      setActiveRide(res.ride);
      setIncomingRideRequest(null);
      await refreshState();
    } catch (err) {
      showError(err);
    }
  };

  const driverRejectRide = async (rideId: string) => {
    try {
      const res = await apiRequest<{ reassigned: boolean; ride: Ride }>(`/api/rides/${rideId}/reject`, {
        method: 'POST'
      });
      setIncomingRideRequest(null);
      if (res.reassigned) {
        showSuccess('Ride declined. Automatically re-matched to another verified female driver.');
      } else {
        showError('Ride declined and no other verified drivers are available.');
      }
      await refreshState();
    } catch (err) {
      showError(err);
    }
  };

  const driverArriveAtPickup = async (rideId: string) => {
    try {
      const res = await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/arrive`, {
        method: 'POST',
        body: JSON.stringify({ testMode })
      });
      setActiveRide(res.ride);
      await refreshState();
    } catch (err) {
      showError(err);
    }
  };

  const driverStartRideWithPin = async (
    rideId: string,
    enteredPin: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/start`, {
        method: 'POST',
        body: JSON.stringify({ pin: enteredPin.trim(), testMode })
      });
      setActiveRide(res.ride);
      await refreshState();
      return { success: true, message: 'Trip PIN verified. Ride started safely!' };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Invalid Trip PIN. Ask the female passenger to confirm PIN from her GIRLY screen.'
      };
    }
  };

  const completeRide = async (rideId: string) => {
    try {
      const res = await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ testMode })
      });
      setActiveRide(res.ride);
      await refreshState();
    } catch (err) {
      showError(err);
    }
  };

  const payForRide = async (
    rideId: string,
    method: 'UPI' | 'CARD' | 'CASH' | 'WALLET',
    simulateFailure = false
  ) => {
    const res = await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ method, simulateFailure })
    });
    setActiveRide(res.ride);
    await refreshState();
    showSuccess(`Payment of ₹${res.ride.fare} settled via ${method}.`);
  };

  const refundRide = async (rideId: string) => {
    try {
      await apiRequest(`/api/rides/${rideId}/refund`, { method: 'POST' });
      await refreshState();
      showSuccess('Ride refund processed and logged in transaction ledger.');
    } catch (err) {
      showError(err);
    }
  };

  const rateRide = async (rideId: string, rating: number, feedback?: string) => {
    try {
      await apiRequest<{ ride: Ride }>(`/api/rides/${rideId}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating, feedback })
      });
      await refreshState();
      showSuccess('Thank you for rating your GIRLY trip!');
    } catch (err) {
      showError(err);
    }
  };

  const cancelRide = async (rideId: string, _cancelledBy: 'passenger' | 'driver', reason: string) => {
    try {
      await apiRequest(`/api/rides/${rideId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason })
      });
      setActiveRide(null);
      setIncomingRideRequest(null);
      setIsSearchingDriver(false);
      await refreshState();
      showSuccess('Ride cancelled.');
    } catch (err) {
      showError(err);
    }
  };

  const clearCompletedRide = async () => {
    const id = activeRide?.id;
    setActiveRide(null);
    setIncomingRideRequest(null);
    setIsSearchingDriver(false);
    if (id && effectiveNetworkOnline && getAuthToken()) {
      await apiRequest(`/api/rides/${id}/clear`, { method: 'POST' }).catch(() => {});
      await refreshState();
    }
  };

  const triggerSos = async (customReason?: string) => {
    setIsSosModalOpen(true);
    startEmergencySiren();
    setIsSirenActive(true);

    const lat = activeRide?.currentCarPos?.lat || activeRide?.pickup.lat || 12.9784;
    const lng = activeRide?.currentCarPos?.lng || activeRide?.pickup.lng || 77.6389;
    const address = activeRide?.pickup.address || 'Indiranagar 100ft Rd, Bengaluru';

    if (effectiveNetworkOnline && getAuthToken()) {
      try {
        await apiRequest('/api/safety/sos', {
          method: 'POST',
          body: JSON.stringify({
            rideId: activeRide?.id,
            type: 'SOS_TRIGGERED',
            severity: 'CRITICAL',
            lat,
            lng,
            address,
            reason: customReason || 'Passenger pressed instant Emergency SOS.'
          })
        });
        await refreshState();
      } catch (err) {
        showError(err);
      }
    } else {
      // Offline local audit log so SOS still registers locally
      const offlineEvent: SafetyEvent = {
        id: `EVT-SOS-${Math.floor(100 + Math.random() * 900)}`,
        rideId: activeRide?.id,
        timestamp: 'Just now (Offline)',
        type: 'SOS_TRIGGERED',
        severity: 'CRITICAL',
        status: 'ACTIVE',
        passengerName: passenger.name,
        passengerPhone: passenger.phone,
        location: { lat, lng, address },
        details: customReason || 'Offline Emergency SOS triggered.'
      };
      setSafetyEvents((prev) => [offlineEvent, ...prev]);
    }
  };

  const resolveSos = async (eventId: string, notes: string) => {
    try {
      await apiRequest(`/api/safety/events/${eventId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ notes })
      });
      await refreshState();
      showSuccess('Safety incident resolved & logged.');
    } catch (err) {
      showError(err);
    }
  };

  const triggerSimulatedSafetyAnomaly = async (type: 'deviation' | 'stop') => {
    if (!activeRide) return;
    const now = Date.now();

    if (type === 'deviation') {
      const deviatedPos = {
        lat: activeRide.destination.lat + 0.005,
        lng: activeRide.destination.lng + 0.005
      };
      currentCarPosRef.current = deviatedPos;
      const reason = `Significant route deviation detected: Vehicle is 550m away from the expected route corridor (Safety threshold: ${safetyThresholds.maxDeviationMeters}m) with NO matching traffic alert. Escalated to SAFETY_ESCALATION.`;
      setLatestAnomalyDetected(reason);
      setSafetyCheckInReason(reason);
      setIsSafetyCheckInOpen(true);

      setActiveRide((current) =>
        current
          ? {
              ...current,
              currentCarPos: deviatedPos,
              status: 'SAFETY_ESCALATION',
              anomalyDetected: true,
              anomalyReason: reason
            }
          : current
      );

      if (effectiveNetworkOnline && getAuthToken()) {
        await apiRequest(`/api/rides/${activeRide.id}/telemetry`, {
          method: 'POST',
          body: JSON.stringify({
            lat: deviatedPos.lat,
            lng: deviatedPos.lng,
            escalate: true,
            anomalyReason: reason
          })
        }).catch(() => {});
        await apiRequest('/api/safety/sos', {
          method: 'POST',
          body: JSON.stringify({
            rideId: activeRide.id,
            type: 'SAFETY_ESCALATION',
            severity: 'CRITICAL',
            lat: deviatedPos.lat,
            lng: deviatedPos.lng,
            address: 'Deviated off-route sector, Bengaluru',
            reason
          })
        }).catch(() => {});
        await refreshState();
      }
    } else {
      const stopDurationMins = (safetyThresholds.maxStopDurationSeconds / 60).toFixed(1);
      const reason = `Prolonged stationary stop detected: Vehicle has been stationary for ${stopDurationMins} minutes away from traffic signals (Threshold: ${safetyThresholds.maxStopDurationSeconds}s).`;
      const stoppedPos = activeRide.currentCarPos || { lat: activeRide.pickup.lat, lng: activeRide.pickup.lng };

      setLatestAnomalyDetected(reason);
      setSafetyCheckInReason(reason);
      setIsSafetyCheckInOpen(true);
      setTelemetryHistory((prev) => [
        ...prev,
        { timestamp: now - (safetyThresholds.maxStopDurationSeconds + 10) * 1000, lat: stoppedPos.lat, lng: stoppedPos.lng, speedKmh: 0 },
        { timestamp: now, lat: stoppedPos.lat, lng: stoppedPos.lng, speedKmh: 0 }
      ]);

      if (effectiveNetworkOnline && getAuthToken()) {
        await apiRequest('/api/safety/sos', {
          method: 'POST',
          body: JSON.stringify({
            rideId: activeRide.id,
            type: 'UNSCHEDULED_STOP',
            severity: 'WARNING',
            lat: stoppedPos.lat,
            lng: stoppedPos.lng,
            address: 'Stationary corridor, Bengaluru',
            reason
          })
        }).catch(() => {});
        await refreshState();
      }
    }
  };

  const answerSafetyCheckIn = async (isSafe: boolean) => {
    setIsSafetyCheckInOpen(false);
    if (!isSafe) {
      await triggerSos('Passenger indicated assistance needed or failed to respond to 60s Safety Check-In.');
    } else {
      showSuccess('Safety check-in confirmed: Passenger marked safe.');
    }
  };

  const updateAdminSafetyConfig = async (updates: Partial<{
    isRealTimeMonitorActive: boolean;
    maxDeviationMeters: number;
    maxStopDurationSeconds: number;
  }>) => {
    try {
      const res = await apiRequest<{ safetyConfig: any }>('/api/admin/safety-config', {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      setIsRealTimeMonitorActive(res.safetyConfig.isRealTimeMonitorActive);
      setSafetyThresholds({
        maxDeviationMeters: res.safetyConfig.maxDeviationMeters,
        maxStopDurationSeconds: res.safetyConfig.maxStopDurationSeconds,
        speedThresholdForStopKmh: res.safetyConfig.speedThresholdForStopKmh
      });
      showSuccess('Safety monitor thresholds updated.');
    } catch (err) {
      showError(err);
    }
  };

  const createSupportTicket = async (ticket: Omit<SupportTicket, 'id' | 'createdAt'>) => {
    try {
      await apiRequest('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify(ticket)
      });
      await refreshState();
      showSuccess('Support ticket submitted to GIRLY Women Support Desk.');
    } catch (err) {
      showError(err);
      throw err;
    }
  };

  const resolveSupportTicket = async (ticketId: string) => {
    try {
      await apiRequest(`/api/support/tickets/${ticketId}/resolve`, { method: 'PATCH' });
      await refreshState();
      showSuccess('Support ticket marked resolved.');
    } catch (err) {
      showError(err);
    }
  };

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,
        testMode,
        setTestMode,
        authUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isBootstrapping,
        actionError,
        clearActionError,
        actionSuccess,
        clearActionSuccess,
        loginUser,
        registerUser,
        sendOtp,
        verifyOtp,
        resetPasswordWithOtp,
        logoutUser,
        loginDemoRole,
        adminNeedsClaim,
        claimAdminPasscode,
        loginAdminPasscode,
        refreshState,
        exportAccountData,
        deleteAccount,
        passenger,
        updatePassengerProfile,
        updateEmergencyContacts,
        activeRide,
        rideHistory,
        transactions,
        isSearchingDriver,
        currentDriver,
        allDrivers,
        incomingRideRequest,
        driverPayouts,
        toggleDriverOnline,
        updateDriverVerificationStatus,
        submitDriverOnboarding,
        requestDriverPayout,
        requestRide,
        driverAcceptRide,
        driverRejectRide,
        driverArriveAtPickup,
        driverStartRideWithPin,
        completeRide,
        payForRide,
        refundRide,
        rateRide,
        cancelRide,
        clearCompletedRide,
        safetyEvents,
        isSosModalOpen,
        setIsSosModalOpen,
        isShareRideModalOpen,
        setIsShareRideModalOpen,
        isSafetyCheckInOpen,
        safetyCheckInReason,
        triggerSos,
        resolveSos,
        triggerSimulatedSafetyAnomaly,
        answerSafetyCheckIn,
        isSirenActive,
        toggleSiren,
        isRealTimeMonitorActive,
        setIsRealTimeMonitorActive,
        safetyThresholds,
        setSafetyThresholds,
        updateAdminSafetyConfig,
        latestAnomalyDetected,
        isNetworkOnline: effectiveNetworkOnline,
        setIsNetworkOnline,
        isOfflineSimulated,
        setIsOfflineSimulated,
        supportTickets,
        createSupportTicket,
        resolveSupportTicket
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
