import { LocationPoint } from '../types';

/**
 * Calculates distance in kilometers between two lat/lng points using Haversine formula
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radius of the Earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
      Math.cos(deg2rad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return parseFloat(d.toFixed(1));
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Estimates travel duration in minutes given distance in km and city traffic
 */
export function estimateDurationMins(distanceKm: number): number {
  // Average Bangalore city speed ~ 20-25 km/h with signals
  const baseMinutes = Math.round((distanceKm / 22) * 60);
  return Math.max(baseMinutes, 5);
}

/**
 * Generates deterministic smooth path waypoints simulating city roads between two coordinates
 */
export function generateRouteWaypoints(
  start: { lat: number; lng: number },
  end: { lat: number; lng: number },
  steps: number = 20
): { lat: number; lng: number }[] {
  const points: { lat: number; lng: number }[] = [];

  // Deterministic subtle road curve perpendicular to travel vector
  const dLat = end.lat - start.lat;
  const dLng = end.lng - start.lng;
  const midLat = (start.lat + end.lat) / 2 - dLng * 0.08;
  const midLng = (start.lng + end.lng) / 2 + dLat * 0.08;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Quadratic bezier curve for natural road trajectory
    const lat = (1 - t) * (1 - t) * start.lat + 2 * (1 - t) * t * midLat + t * t * end.lat;
    const lng = (1 - t) * (1 - t) * start.lng + 2 * (1 - t) * t * midLng + t * t * end.lng;
    points.push({ lat, lng });
  }

  return points;
}

/**
 * Calculates current route progress percentage (0 - 100%), distance covered, and remaining ETA
 * based on the driver's current coordinates relative to pickup and destination.
 */
export function calculateRouteProgress(
  currentPos: { lat: number; lng: number } | undefined,
  pickup: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  totalDistanceKm: number
): {
  progressPercent: number;
  coveredKm: number;
  remainingKm: number;
  remainingMins: number;
} {
  const total = Math.max(totalDistanceKm, 0.5);

  if (!currentPos) {
    return {
      progressPercent: 0,
      coveredKm: 0,
      remainingKm: parseFloat(total.toFixed(1)),
      remainingMins: estimateDurationMins(total)
    };
  }

  // Distance from pickup to current pos
  const distFromPickup = calculateDistanceKm(pickup.lat, pickup.lng, currentPos.lat, currentPos.lng);
  // Distance from current pos to destination
  const distToDest = calculateDistanceKm(currentPos.lat, currentPos.lng, destination.lat, destination.lng);

  // Fractional progress: ratio of covered distance
  const progressRatio = Math.max(0, Math.min(1, distFromPickup / (distFromPickup + distToDest)));
  const progressPercent = Math.round(progressRatio * 100);
  const coveredKm = parseFloat((total * progressRatio).toFixed(1));
  const remainingKm = parseFloat(Math.max(0, total - coveredKm).toFixed(1));
  const remainingMins = estimateDurationMins(remainingKm);

  return {
    progressPercent,
    coveredKm,
    remainingKm,
    remainingMins
  };
}

/**
 * Calculate fare breakdown
 */
export function calculateFare(
  category: 'auto' | 'mini' | 'sedan' | 'ev',
  distanceKm: number
): {
  baseFare: number;
  distanceFare: number;
  safetyFund: number;
  gst: number;
  total: number;
} {
  const rates = {
    auto: { base: 35, perKm: 15 },
    mini: { base: 65, perKm: 18 },
    ev: { base: 85, perKm: 21 },
    sedan: { base: 110, perKm: 24 }
  };

  const currentRate = rates[category] || rates.mini;
  const baseFare = currentRate.base;
  const distanceFare = Math.round(distanceKm * currentRate.perKm);
  const safetyFund = 5; // 24x7 Safety Operations fund
  const subtotal = baseFare + distanceFare + safetyFund;
  const gst = Math.round(subtotal * 0.05); // 5% GST
  const total = subtotal + gst;

  return {
    baseFare,
    distanceFare,
    safetyFund,
    gst,
    total
  };
}

/**
 * Generates secure 4-digit numeric OTP trip PIN for passenger-driver handshake
 */
export function generateTripPin(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}
