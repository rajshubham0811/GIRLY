import { SaferPickupRecommendation, LocationPoint, Ride, EmergencyContact } from '../types';
import { SAFER_PICKUP_CATALOG } from '../data/mockData';
import { calculateDistanceKm } from './locationService';

let audioCtx: AudioContext | null = null;
let sirenOscillator: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenInterval: any = null;

/**
 * Evaluates whether a pickup point would benefit from a busier recommendation
 */
export function evaluatePickupSafety(pickup: LocationPoint): {
  needsRecommendation: boolean;
  recommendations: SaferPickupRecommendation[];
  primaryRecommendation: SaferPickupRecommendation | null;
} {
  // If explicitly flagged with low safety score (< 75) or secluded street keyword
  const isPotentiallySecluded =
    (pickup.safetyScore !== undefined && pickup.safetyScore < 75) ||
    pickup.name.toLowerCase().includes('dim') ||
    pickup.name.toLowerCase().includes('isolated') ||
    pickup.name.toLowerCase().includes('backlane') ||
    pickup.name.toLowerCase().includes('alley') ||
    pickup.name.toLowerCase().includes('corner');

  // Compute actual distance from pickup to each item in the safer pickup catalog
  const scored = SAFER_PICKUP_CATALOG.map((item) => {
    const distKm = calculateDistanceKm(pickup.lat, pickup.lng, item.lat, item.lng);
    const distMeters = Math.max(80, Math.round(distKm * 1000));
    const walkMins = Math.max(1, Math.round(distMeters / 70)); // avg walking speed ~ 70m/min
    return {
      ...item,
      distanceMeters: distMeters,
      walkMins
    };
  }).sort((a, b) => a.distanceMeters - b.distanceMeters);

  return {
    needsRecommendation: isPotentiallySecluded,
    recommendations: scored,
    primaryRecommendation: scored[0] || null
  };
}

/**
 * Starts an audible emergency siren using Web Audio API (client-side synthesizer)
 */
export function startEmergencySiren(): boolean {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return false;
      audioCtx = new AudioContextClass();
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    if (sirenOscillator) {
      stopEmergencySiren();
    }

    sirenOscillator = audioCtx.createOscillator();
    sirenGain = audioCtx.createGain();

    sirenOscillator.type = 'sawtooth';
    sirenGain.gain.setValueAtTime(0.15, audioCtx.currentTime);

    sirenOscillator.connect(sirenGain);
    sirenGain.connect(audioCtx.destination);

    sirenOscillator.start();

    // Warble between 600Hz and 1000Hz (emergency siren oscillation)
    let high = false;
    sirenInterval = setInterval(() => {
      if (!sirenOscillator || !audioCtx) return;
      const targetFreq = high ? 600 : 960;
      sirenOscillator.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.08);
      high = !high;
    }, 350);

    return true;
  } catch (err) {
    console.warn('Web Audio Siren unavailable or permission blocked', err);
    return false;
  }
}

/**
 * Stops the audible emergency siren
 */
export function stopEmergencySiren(): void {
  try {
    if (sirenInterval) {
      clearInterval(sirenInterval);
      sirenInterval = null;
    }
    if (sirenOscillator) {
      sirenOscillator.stop();
      sirenOscillator.disconnect();
      sirenOscillator = null;
    }
    if (sirenGain) {
      sirenGain.disconnect();
      sirenGain = null;
    }
  } catch (e) {
    // ignore
  }
}

/**
 * Prepares a comprehensive emergency SMS / WhatsApp message with live trip tracking
 */
export function generateEmergencySosMessage(
  passengerName: string,
  ride: Ride | null,
  currentLocationName: string
): string {
  if (ride) {
    return `🚨 EMERGENCY ALERT FROM ${passengerName.toUpperCase()}:
I need urgent assistance. I am currently in a GIRLY verified cab.

• Ride ID: ${ride.id}
• Driver: ${ride.driverName || 'Assigned Driver'} (${ride.vehicleModel || 'Cab'}, ${ride.vehicleNumber || 'N/A'})
• Driver Phone: ${ride.driverPhone || 'N/A'}
• From: ${ride.pickup.name}
• To: ${ride.destination.name}
• Live Track: https://girly.safety.in/track/${ride.id}?t=${Date.now()}
• Current Location: ${currentLocationName}

Please call me immediately or notify 112 / Women Helpline 1091.`;
  }

  return `🚨 EMERGENCY ALERT FROM ${passengerName.toUpperCase()}:
I have activated my GIRLY Emergency SOS button.
• Current Location: ${currentLocationName}
• Time: ${new Date().toLocaleTimeString()}
Please contact me immediately or call 112 / 1091.`;
}

/**
 * Prepares a standard "Share My Ride" message for trusted family / friends
 */
export function generateShareRideMessage(
  passengerName: string,
  ride: Ride
): string {
  return `Hi! I am sharing my live GIRLY ride with you for peace of mind:

🚗 Vehicle: ${ride.vehicleModel} (${ride.vehicleNumber}) - ${ride.vehicleColor || 'Clean vehicle'}
👩‍✈️ Driver Partner: ${ride.driverName} (Verified Female Driver, ⭐ ${ride.driverRating})
📍 Pickup: ${ride.pickup.name}
🏁 Destination: ${ride.destination.name}
⏱️ ETA: ~${ride.durationMins} mins
🔒 Trip PIN: ${ride.tripPin} (Only given to driver before ride start)

Track my ride in real-time here:
https://girly.safety.in/live/${ride.id}

All GIRLY rides are 100% women-only and monitored 24/7.`;
}

/**
 * Real-time Ride Safety Monitor criteria & evaluator
 */
export interface RideTelemetrySample {
  timestamp: number;
  lat: number;
  lng: number;
  speedKmh?: number;
}

export interface RideSafetyThresholds {
  maxDeviationMeters: number; // e.g. 400m
  maxStopDurationSeconds: number; // e.g. 180s (3 minutes)
  speedThresholdForStopKmh: number; // speed under which vehicle is considered stationary (e.g. 3 km/h)
}

export const DEFAULT_SAFETY_THRESHOLDS: RideSafetyThresholds = {
  maxDeviationMeters: 400,
  maxStopDurationSeconds: 180,
  speedThresholdForStopKmh: 3
};

export interface TrafficIncidentAlert {
  id: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  type: 'CONGESTION' | 'ROAD_WORK' | 'ACCIDENT' | 'DIVERSION';
  description: string;
  activeUntil: number;
}

export const ACTIVE_CITY_TRAFFIC_ALERTS: TrafficIncidentAlert[] = [
  {
    id: 'TRF-BLR-01',
    lat: 12.9345,
    lng: 77.6265,
    radiusMeters: 800,
    type: 'ROAD_WORK',
    description: 'Flyover maintenance and official police traffic detour around Koramangala 80ft road.',
    activeUntil: Date.now() + 86400000
  },
  {
    id: 'TRF-BLR-02',
    lat: 12.9756,
    lng: 77.6066,
    radiusMeters: 600,
    type: 'DIVERSION',
    description: 'Procession and transit diversion near MG Road Metro corridor.',
    activeUntil: Date.now() + 86400000
  }
];

export interface RideSafetyAnomalyResult {
  hasAnomaly: boolean;
  anomalyType?: 'ROUTE_DEVIATION' | 'UNSCHEDULED_STOP' | 'SAFETY_ESCALATION';
  escalateToSafetyEscalation?: boolean;
  hasMatchingTrafficAlert?: boolean;
  trafficAlertDescription?: string;
  reason?: string;
  details?: string;
  deviationMeters?: number;
  stopDurationSeconds?: number;
  sampleLocation?: { lat: number; lng: number };
}

/**
 * Checks whether an anomaly location falls within an active municipal or navigation traffic incident/diversion zone
 */
export function checkNearbyTrafficAlert(
  location: { lat: number; lng: number },
  alerts: TrafficIncidentAlert[] = ACTIVE_CITY_TRAFFIC_ALERTS
): TrafficIncidentAlert | null {
  for (const alert of alerts) {
    const distMeters = calculateDistanceKm(location.lat, location.lng, alert.lat, alert.lng) * 1000;
    if (distMeters <= alert.radiusMeters && alert.activeUntil > Date.now()) {
      return alert;
    }
  }
  return null;
}

/**
 * Calculates perpendicular distance from a point to a line segment in meters
 */
function distanceToSegmentMeters(
  point: { lat: number; lng: number },
  v: { lat: number; lng: number },
  w: { lat: number; lng: number }
): number {
  // Approximate conversion factor at Bangalore latitude: 1 deg lat ~ 111,000m, 1 deg lng ~ 108,000m
  const latScale = 111000;
  const lngScale = 108000;

  const px = (point.lng - v.lng) * lngScale;
  const py = (point.lat - v.lat) * latScale;
  const wx = (w.lng - v.lng) * lngScale;
  const wy = (w.lat - v.lat) * latScale;

  const l2 = wx * wx + wy * wy;
  if (l2 === 0) return Math.sqrt(px * px + py * py);

  const t = Math.max(0, Math.min(1, (px * wx + py * wy) / l2));
  const projX = t * wx;
  const projY = t * wy;

  const dx = px - projX;
  const dy = py - projY;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Checks if current vehicle position deviates from the planned corridor
 */
export function checkRouteDeviation(
  currentPos: { lat: number; lng: number },
  plannedWaypoints: { lat: number; lng: number }[],
  thresholdMeters: number = DEFAULT_SAFETY_THRESHOLDS.maxDeviationMeters
): { isDeviated: boolean; minDistanceMeters: number } {
  if (plannedWaypoints.length < 2) {
    return { isDeviated: false, minDistanceMeters: 0 };
  }

  let minDistance = Infinity;

  for (let i = 0; i < plannedWaypoints.length - 1; i++) {
    const d = distanceToSegmentMeters(currentPos, plannedWaypoints[i], plannedWaypoints[i + 1]);
    if (d < minDistance) {
      minDistance = d;
    }
  }

  return {
    isDeviated: minDistance > thresholdMeters,
    minDistanceMeters: Math.round(minDistance)
  };
}

/**
 * Evaluates real-time ride safety status based on telemetry history
 */
export function evaluateRideSafetyTelemetry(
  ride: Ride,
  telemetryHistory: RideTelemetrySample[],
  plannedWaypoints: { lat: number; lng: number }[],
  thresholds: RideSafetyThresholds = DEFAULT_SAFETY_THRESHOLDS
): RideSafetyAnomalyResult {
  if (ride.status !== 'RIDE_IN_PROGRESS') {
    return { hasAnomaly: false };
  }

  if (telemetryHistory.length === 0) {
    return { hasAnomaly: false };
  }

  const latestSample = telemetryHistory[telemetryHistory.length - 1];

  // 1. Check for Route Deviation
  const deviation = checkRouteDeviation(
    { lat: latestSample.lat, lng: latestSample.lng },
    plannedWaypoints,
    thresholds.maxDeviationMeters
  );

  if (deviation.isDeviated) {
    const nearbyTraffic = checkNearbyTrafficAlert({ lat: latestSample.lat, lng: latestSample.lng });

    if (nearbyTraffic) {
      // Deviation is explained by a verified city traffic diversion or road work
      return {
        hasAnomaly: true,
        anomalyType: 'ROUTE_DEVIATION',
        escalateToSafetyEscalation: false,
        hasMatchingTrafficAlert: true,
        trafficAlertDescription: nearbyTraffic.description,
        reason: `Route deviation correlated with city traffic alert: ${nearbyTraffic.description} (${deviation.minDistanceMeters}m detour).`,
        details: `Detour near ${nearbyTraffic.type} zone (Alert ID: ${nearbyTraffic.id}).`,
        deviationMeters: deviation.minDistanceMeters,
        sampleLocation: { lat: latestSample.lat, lng: latestSample.lng }
      };
    }

    // Significant deviation WITHOUT corresponding traffic alert -> Automatic SAFETY_ESCALATION
    return {
      hasAnomaly: true,
      anomalyType: 'SAFETY_ESCALATION',
      escalateToSafetyEscalation: true,
      hasMatchingTrafficAlert: false,
      reason: `Significant route deviation detected (${deviation.minDistanceMeters}m off planned route corridor) with NO matching traffic diversion or municipal road alert. Escalated to SAFETY_ESCALATION.`,
      details: `Vehicle exited corridor near lat ${latestSample.lat.toFixed(4)}, lng ${latestSample.lng.toFixed(4)}. No traffic diversion recorded in zone.`,
      deviationMeters: deviation.minDistanceMeters,
      sampleLocation: { lat: latestSample.lat, lng: latestSample.lng }
    };
  }

  // 2. Check for Long Unscheduled Stop
  // Look at recent continuous samples with speed <= speedThresholdForStopKmh or displacement < 25m
  const now = latestSample.timestamp;
  let stationaryStartTime = now;

  for (let i = telemetryHistory.length - 1; i >= 0; i--) {
    const s = telemetryHistory[i];
    const distFromLatest = calculateDistanceKm(s.lat, s.lng, latestSample.lat, latestSample.lng) * 1000;
    const isStationary =
      (s.speedKmh !== undefined ? s.speedKmh <= thresholds.speedThresholdForStopKmh : false) ||
      distFromLatest < 25; // less than 25 meters movement

    if (isStationary) {
      stationaryStartTime = s.timestamp;
    } else {
      break;
    }
  }

  const stopDurationSec = Math.round((now - stationaryStartTime) / 1000);

  if (stopDurationSec >= thresholds.maxStopDurationSeconds) {
    const stopDurationMins = (stopDurationSec / 60).toFixed(1);
    return {
      hasAnomaly: true,
      anomalyType: 'UNSCHEDULED_STOP',
      reason: `Prolonged stationary stop detected: Vehicle has been stationary for ${stopDurationMins} minutes away from designated stops.`,
      details: `Vehicle stationary at lat ${latestSample.lat.toFixed(4)}, lng ${latestSample.lng.toFixed(4)} for ${stopDurationSec}s (Threshold: ${thresholds.maxStopDurationSeconds}s).`,
      stopDurationSeconds: stopDurationSec,
      sampleLocation: { lat: latestSample.lat, lng: latestSample.lng }
    };
  }

  return { hasAnomaly: false };
}
