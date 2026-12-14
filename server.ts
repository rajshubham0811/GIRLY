import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback signing key when SESSION_SECRET is not set
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const DATA_DIR = path.resolve(process.cwd(), process.env.GIRLY_DATA_DIR || '.data');
const DB_FILE = path.join(DATA_DIR, 'girly-db.json');

interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
  isPrimary: boolean;
}

interface SavedLocation {
  id: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'passenger' | 'driver' | 'admin';
  genderVerified: boolean;
  isVerified: boolean;
  phoneVerified?: boolean;
  avatar: string;
  passwordHash: string;
  driverId?: string;
  emergencyContacts: EmergencyContact[];
  savedLocations: SavedLocation[];
  createdAt: string;
}

interface LocationPoint {
  name: string;
  address: string;
  lat: number;
  lng: number;
  safetyScore?: number;
  isCommercialHub?: boolean;
}

interface DriverRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatar: string;
  rating: number;
  ratingCount: number;
  totalTrips: number;
  status: 'PENDING' | 'UNDER_REVIEW' | 'RESUBMISSION_REQUIRED' | 'REJECTED' | 'VERIFIED' | 'ACTIVE';
  verificationNotes?: string;
  isOnline: boolean;
  genderVerified: boolean;
  vehicle: {
    makeModel: string;
    plateNumber: string;
    color: string;
    category: 'auto' | 'mini' | 'sedan' | 'ev';
  };
  currentLocation: {
    lat: number;
    lng: number;
    heading: number;
  };
  documents: {
    drivingLicenseNumber: string;
    dlVerified: boolean;
    dlExpiry?: string;
    rcNumber: string;
    rcVerified: boolean;
    rcExpiry?: string;
    docFileName?: string;
    docDataUrl?: string;
    aadhaarVerified: boolean;
    policeClearanceCert: boolean;
  };
  todayEarnings: number;
  joinedDate: string;
}

interface RideRecord {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  driverAvatar?: string;
  driverRating?: number;
  vehicleModel?: string;
  vehicleNumber?: string;
  vehicleColor?: string;
  vehicleCategory: 'auto' | 'mini' | 'sedan' | 'ev';
  pickup: LocationPoint;
  destination: LocationPoint;
  saferPickupRecommended: boolean;
  saferPickupSelected: boolean;
  distanceKm: number;
  durationMins: number;
  fare: number;
  tripPin: string;
  status: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  cancelledReason?: string;
  driverEtaMins?: number;
  currentCarPos?: { lat: number; lng: number };
  rejectedDriverIds: string[];
  assignedAtMs?: number;
  paymentMethod: 'UPI' | 'CARD' | 'CASH' | 'WALLET';
  paymentStatus: 'PENDING' | 'PAID' | 'REFUNDED';
  rating?: number;
  feedback?: string;
  anomalyDetected?: boolean;
  anomalyReason?: string;
}

interface PaymentTransactionRecord {
  id: string;
  rideId: string;
  passengerId: string;
  amount: number;
  method: 'UPI' | 'CARD' | 'CASH' | 'WALLET';
  type: 'CHARGE' | 'REFUND';
  status: 'SUCCESS' | 'REFUNDED' | 'FAILED';
  referenceId: string;
  idempotencyKey?: string;
  createdAt: string;
}

interface SafetyEventRecord {
  id: string;
  rideId?: string;
  passengerId?: string;
  timestamp: string;
  type: 'SOS_TRIGGERED' | 'ROUTE_DEVIATION' | 'UNSCHEDULED_STOP' | 'SAFETY_CHECKIN' | 'POLICE_ALERT' | 'SAFETY_ESCALATION';
  severity: 'HIGH' | 'CRITICAL' | 'WARNING';
  status: 'ACTIVE' | 'RESOLVED' | 'DISMISSED';
  passengerName: string;
  passengerPhone: string;
  location: { lat: number; lng: number; address: string };
  details: string;
  actionTaken?: string;
}

interface SupportTicketRecord {
  id: string;
  rideId?: string;
  userId?: string;
  userName: string;
  userRole: 'passenger' | 'driver' | 'admin';
  subject: string;
  category: 'Safety' | 'Driver Behavior' | 'Vehicle Quality' | 'Fare Dispute' | 'Lost Item';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}

interface PayoutRecord {
  id: string;
  driverId: string;
  amount: number;
  upiId: string;
  status: 'PROCESSED' | 'PENDING';
  createdAt: string;
}

interface GirlyDatabase {
  users: StoredUser[];
  drivers: DriverRecord[];
  activeRides: RideRecord[];
  rideHistory: RideRecord[];
  transactions: PaymentTransactionRecord[];
  safetyEvents: SafetyEventRecord[];
  supportTickets: SupportTicketRecord[];
  payouts: PayoutRecord[];
  adminPasscodeHash: string | null;
  safetyConfig: {
    isRealTimeMonitorActive: boolean;
    maxDeviationMeters: number;
    maxStopDurationSeconds: number;
    speedThresholdForStopKmh: number;
  };
}

// ---------------------------------------------------------------------------
// Password & Token Utilities
// ---------------------------------------------------------------------------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

interface TokenPayload {
  sub: string;
  role: 'passenger' | 'driver' | 'admin';
  jti: string;
  exp: number;
}

// Bounded map of revoked token JTIs (jti -> expiresAtMs)
const revokedTokenJtis = new Map<string, number>();

function revokeTokenJti(jti: string, expMs: number) {
  const now = Date.now();
  for (const [k, exp] of revokedTokenJtis.entries()) {
    if (exp < now) revokedTokenJtis.delete(k);
  }
  revokedTokenJtis.set(jti, expMs);
}

function signToken(userId: string, role: 'passenger' | 'driver' | 'admin'): string {
  const payload: TokenPayload = {
    sub: userId,
    role,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + TOKEN_TTL_MS
  };
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || !parsed.role || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    if (revokedTokenJtis.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// OTP Verification Store & Sliding-Window Rate Limiter
// ---------------------------------------------------------------------------
interface OtpChallenge {
  id: string;
  phoneKey: string;
  purpose: 'register' | 'login' | 'reset';
  codeHash: string;
  expiresAt: number;
  attempts: number;
  verifiedToken?: string;
  verifiedTokenExpiresAt?: number;
  used?: boolean;
}

const otpChallenges = new Map<string, OtpChallenge>();

function hashOtp(challengeId: string, code: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${challengeId}:${code}`).digest('hex');
}

function pruneOtpChallenges() {
  const now = Date.now();
  for (const [id, ch] of otpChallenges.entries()) {
    const maxLife = Math.max(ch.expiresAt, ch.verifiedTokenExpiresAt || 0);
    if (maxLife < now || ch.used) {
      otpChallenges.delete(id);
    }
  }
}

function hasSmsGatewayConfigured(): boolean {
  return Boolean(
    (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) ||
    process.env.MSG91_AUTH_KEY
  );
}

const rateLimitBuckets = new Map<string, number[]>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${bucketName}:${clientIp}`;
    const existing = (rateLimitBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (existing.length >= maxRequests) {
      rateLimitBuckets.set(key, existing);
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many attempts. Please wait a few minutes before trying again.'
      });
    }
    existing.push(now);
    rateLimitBuckets.set(key, existing);
    if (rateLimitBuckets.size > 2000) {
      for (const [k, list] of rateLimitBuckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) rateLimitBuckets.delete(k);
      }
    }
    next();
  };
}

const authRateLimiter = createRateLimiter('auth', 25, 15 * 60 * 1000);
const sosRateLimiter = createRateLimiter('sos', 25, 5 * 60 * 1000);

// ---------------------------------------------------------------------------
// Geo, Fare & Input Validation Utilities
// ---------------------------------------------------------------------------
function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

function estimateDurationMins(distanceKm: number): number {
  return Math.max(Math.round((distanceKm / 22) * 60), 5);
}

function calculateFare(category: 'auto' | 'mini' | 'sedan' | 'ev', distanceKm: number) {
  const rates = {
    auto: { base: 35, perKm: 15 },
    mini: { base: 65, perKm: 18 },
    ev: { base: 85, perKm: 21 },
    sedan: { base: 110, perKm: 24 }
  };
  const r = rates[category] || rates.mini;
  const baseFare = r.base;
  const distanceFare = Math.round(distanceKm * r.perKm);
  const safetyFund = 5;
  const subtotal = baseFare + distanceFare + safetyFund;
  const gst = Math.round(subtotal * 0.05);
  return { baseFare, distanceFare, safetyFund, gst, total: subtotal + gst };
}

function generateTripPin(): string {
  return crypto.randomInt(1000, 10000).toString();
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function sanitizeText(val: unknown, maxLen = 180): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function normalizePhoneKey(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  return null;
}

function formatIndianPhone(tenDigits: string): string {
  return `+91 ${tenDigits.slice(0, 5)} ${tenDigits.slice(5)}`;
}

function isValidIndianDL(dl: string): boolean {
  const clean = dl.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z]{2}\d{2}[A-Z0-9]{6,15}$/.test(clean);
}

function isValidIndianPlateOrRC(val: string): boolean {
  const clean = val.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$/.test(clean);
}

function isFutureDateString(dateStr: string): boolean {
  if (!dateStr) return true;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed.getTime() >= today.getTime();
}

// ---------------------------------------------------------------------------
// Curated Bengaluru Locations for Offline/Fast Autocomplete
// ---------------------------------------------------------------------------
const CURATED_LOCATIONS: LocationPoint[] = [
  {
    name: 'Indiranagar 100ft Road',
    address: '100 Feet Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
    lat: 12.9784,
    lng: 77.6389,
    safetyScore: 92,
    isCommercialHub: true
  },
  {
    name: 'Koramangala Sony World Signal',
    address: '80 Feet Rd, 4th Block, Koramangala, Bengaluru',
    lat: 12.9345,
    lng: 77.6265,
    safetyScore: 89,
    isCommercialHub: true
  },
  {
    name: 'MG Road Metro Station',
    address: 'Mahatma Gandhi Rd, Shanthala Nagar, Ashok Nagar, Bengaluru',
    lat: 12.9756,
    lng: 77.6066,
    safetyScore: 96,
    isCommercialHub: true
  },
  {
    name: 'HSR BDA Complex',
    address: 'Sector 6, HSR Layout, Bengaluru',
    lat: 12.9116,
    lng: 77.6389,
    safetyScore: 88,
    isCommercialHub: true
  },
  {
    name: 'RMZ Ecoworld Tech Park',
    address: 'Outer Ring Rd, Devarabisanahalli, Bellandur, Bengaluru',
    lat: 12.9237,
    lng: 77.6841,
    safetyScore: 94,
    isCommercialHub: true
  },
  {
    name: 'Kempegowda Int. Airport (BLR)',
    address: 'KIAL Rd, Devanahalli, Bengaluru',
    lat: 13.1986,
    lng: 77.7066,
    safetyScore: 98,
    isCommercialHub: true
  },
  {
    name: 'Dim Corner Lane (Simulated Unsafe Spot)',
    address: 'Isolated Backlane behind Old Warehouse, Austin Town, Bengaluru',
    lat: 12.9610,
    lng: 77.6150,
    safetyScore: 38,
    isCommercialHub: false
  },
  {
    name: 'Whitefield ITPL Main Gate',
    address: 'ITPL Main Rd, Pattandur Agrahara, Whitefield, Bengaluru',
    lat: 12.9850,
    lng: 77.7366,
    safetyScore: 93,
    isCommercialHub: true
  },
  {
    name: 'Jayanagar 4th Block Shopping Complex',
    address: '11th Main Rd, 4th Block, Jayanagar, Bengaluru',
    lat: 12.9299,
    lng: 77.5838,
    safetyScore: 95,
    isCommercialHub: true
  }
];

// ---------------------------------------------------------------------------
// Database Initialization & Atomic Persistence
// ---------------------------------------------------------------------------
function createSeedDatabase(): GirlyDatabase {
  const defaultDemoPassHash = hashPassword('girly-preview-session');

  const drivers: DriverRecord[] = [
    {
      id: 'drv_kavitha_01',
      name: 'Kavitha Murthy',
      phone: '+91 97412 88291',
      email: 'kavitha.m@girlyrides.in',
      avatar: 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&q=80&w=400',
      rating: 4.96,
      ratingCount: 48,
      totalTrips: 1840,
      status: 'ACTIVE',
      isOnline: true,
      genderVerified: true,
      vehicle: {
        makeModel: 'Tata Nexon EV Max',
        plateNumber: 'KA 03 EV 4821',
        color: 'Teal & Pearl White',
        category: 'ev'
      },
      currentLocation: { lat: 12.9745, lng: 77.6342, heading: 45 },
      documents: {
        drivingLicenseNumber: 'KA0320180049211',
        dlVerified: true,
        rcNumber: 'KA03EV4821',
        rcVerified: true,
        aadhaarVerified: true,
        policeClearanceCert: true
      },
      todayEarnings: 2450,
      joinedDate: 'Jan 2024'
    },
    {
      id: 'drv_rekha_02',
      name: 'Rekha Deshmukh',
      phone: '+91 98860 33149',
      email: 'rekha.d@girlyrides.in',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=400',
      rating: 4.92,
      ratingCount: 32,
      totalTrips: 1210,
      status: 'ACTIVE',
      isOnline: true,
      genderVerified: true,
      vehicle: {
        makeModel: 'Maruti Suzuki WagonR Pink Cab',
        plateNumber: 'KA 01 AH 7291',
        color: 'Silky Silver',
        category: 'mini'
      },
      currentLocation: { lat: 12.9798, lng: 77.6415, heading: 120 },
      documents: {
        drivingLicenseNumber: 'KA0120190018274',
        dlVerified: true,
        rcNumber: 'KA01AH7291',
        rcVerified: true,
        aadhaarVerified: true,
        policeClearanceCert: true
      },
      todayEarnings: 1890,
      joinedDate: 'May 2024'
    },
    {
      id: 'drv_fatima_03',
      name: 'Fatima Zohra',
      phone: '+91 99160 55410',
      email: 'fatima.z@girlyrides.in',
      avatar: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&q=80&w=400',
      rating: 4.98,
      ratingCount: 64,
      totalTrips: 2650,
      status: 'ACTIVE',
      isOnline: true,
      genderVerified: true,
      vehicle: {
        makeModel: 'Bajaj RE Pink Electric Auto',
        plateNumber: 'KA 05 AB 1091',
        color: 'Magenta & Gold Safety Band',
        category: 'auto'
      },
      currentLocation: { lat: 12.9712, lng: 77.6321, heading: 90 },
      documents: {
        drivingLicenseNumber: 'KA0520170093821',
        dlVerified: true,
        rcNumber: 'KA05AB1091',
        rcVerified: true,
        aadhaarVerified: true,
        policeClearanceCert: true
      },
      todayEarnings: 1620,
      joinedDate: 'Nov 2023'
    },
    {
      id: 'drv_shweta_04',
      name: 'Shweta Kulkarni',
      phone: '+91 96112 44901',
      email: 'shweta.k@girlyrides.in',
      avatar: 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&q=80&w=400',
      rating: 4.94,
      ratingCount: 29,
      totalTrips: 940,
      status: 'ACTIVE',
      isOnline: true,
      genderVerified: true,
      vehicle: {
        makeModel: 'Honda City Prime Comfort',
        plateNumber: 'KA 04 MM 5502',
        color: 'Pearl White',
        category: 'sedan'
      },
      currentLocation: { lat: 12.9812, lng: 77.6498, heading: 270 },
      documents: {
        drivingLicenseNumber: 'KA0420210088192',
        dlVerified: true,
        rcNumber: 'KA04MM5502',
        rcVerified: true,
        aadhaarVerified: true,
        policeClearanceCert: true
      },
      todayEarnings: 3100,
      joinedDate: 'Aug 2024'
    }
  ];

  const users: StoredUser[] = [
    {
      id: 'pass_priya_01',
      name: 'Priya Sharma',
      phone: '+91 98450 12345',
      email: 'priya.sharma@example.com',
      role: 'passenger',
      genderVerified: true,
      isVerified: true,
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400',
      passwordHash: defaultDemoPassHash,
      emergencyContacts: [
        { id: 'emg_1', name: 'Sunita Sharma (Mother)', phone: '+91 98450 99881', relation: 'Mother', isPrimary: true },
        { id: 'emg_2', name: 'Ananya Verma (Sister)', phone: '+91 98765 43210', relation: 'Sister', isPrimary: false },
        { id: 'emg_3', name: 'Neha Kapoor (Flatmate)', phone: '+91 94480 55112', relation: 'Friend', isPrimary: false }
      ],
      savedLocations: [
        { id: 'saved_home', label: 'Home', address: 'Prestige Ozone, Whitefield Main Rd, Bengaluru', lat: 12.9698, lng: 77.7499 },
        { id: 'saved_work', label: 'Office', address: 'RMZ Ecoworld, Outer Ring Road, Bellandur, Bengaluru', lat: 12.9237, lng: 77.6841 },
        { id: 'saved_metro', label: 'Metro Station', address: 'Indiranagar Metro Station, 100ft Road, Bengaluru', lat: 12.9784, lng: 77.6389 }
      ],
      createdAt: new Date().toISOString()
    },
    {
      id: 'user_kavitha_01',
      name: 'Kavitha Murthy',
      phone: '+91 97412 88291',
      email: 'kavitha.m@girlyrides.in',
      role: 'driver',
      genderVerified: true,
      isVerified: true,
      avatar: drivers[0].avatar,
      passwordHash: defaultDemoPassHash,
      driverId: 'drv_kavitha_01',
      emergencyContacts: [
        { id: 'emg_drv_1', name: 'Lakshmi Murthy', phone: '+91 97412 11002', relation: 'Mother', isPrimary: true }
      ],
      savedLocations: [],
      createdAt: new Date().toISOString()
    }
  ];

  const rideHistory: RideRecord[] = [
    {
      id: 'RIDE-GIRLY-8921',
      passengerId: 'pass_priya_01',
      passengerName: 'Priya Sharma',
      passengerPhone: '+91 98450 12345',
      driverId: 'drv_kavitha_01',
      driverName: 'Kavitha Murthy',
      driverPhone: '+91 97412 88291',
      driverAvatar: drivers[0].avatar,
      driverRating: 4.96,
      vehicleModel: 'Tata Nexon EV Max',
      vehicleNumber: 'KA 03 EV 4821',
      vehicleColor: 'Teal & White',
      vehicleCategory: 'ev',
      pickup: { name: 'Indiranagar Metro (Gate 2)', address: '100ft Road, Bengaluru', lat: 12.9784, lng: 77.6389 },
      destination: { name: 'RMZ Ecoworld', address: 'Bellandur Outer Ring Road, Bengaluru', lat: 12.9237, lng: 77.6841 },
      saferPickupRecommended: true,
      saferPickupSelected: true,
      distanceKm: 8.6,
      durationMins: 24,
      fare: 265,
      tripPin: '6194',
      status: 'RIDE_COMPLETED',
      createdAt: 'Yesterday, 8:45 PM',
      startedAt: '8:48 PM',
      completedAt: '9:12 PM',
      rejectedDriverIds: [],
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      rating: 5,
      feedback: 'Kavitha didi was wonderful! The car smelled great and I felt completely peaceful traveling at night.'
    },
    {
      id: 'RIDE-GIRLY-8840',
      passengerId: 'pass_priya_01',
      passengerName: 'Priya Sharma',
      passengerPhone: '+91 98450 12345',
      driverId: 'drv_fatima_03',
      driverName: 'Fatima Zohra',
      driverPhone: '+91 99160 55410',
      driverAvatar: drivers[2].avatar,
      driverRating: 4.98,
      vehicleModel: 'Bajaj RE Pink Electric Auto',
      vehicleNumber: 'KA 05 AB 1091',
      vehicleColor: 'Magenta & Gold',
      vehicleCategory: 'auto',
      pickup: { name: 'Koramangala 4th Block', address: '80ft Road, Bengaluru', lat: 12.9345, lng: 77.6265 },
      destination: { name: 'HSR BDA Complex', address: 'Sector 6, HSR Layout, Bengaluru', lat: 12.9116, lng: 77.6389 },
      saferPickupRecommended: false,
      saferPickupSelected: false,
      distanceKm: 4.2,
      durationMins: 14,
      fare: 98,
      tripPin: '3318',
      status: 'RIDE_COMPLETED',
      createdAt: '3 days ago, 6:15 PM',
      startedAt: '6:18 PM',
      completedAt: '6:32 PM',
      rejectedDriverIds: [],
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      rating: 5,
      feedback: 'Super fast and punctual driver! Loved the pink safety auto.'
    }
  ];

  const safetyEvents: SafetyEventRecord[] = [
    {
      id: 'EVT-SOS-901',
      rideId: 'RIDE-GIRLY-8921',
      timestamp: '2 days ago, 11:20 PM',
      type: 'SAFETY_CHECKIN',
      severity: 'WARNING',
      status: 'RESOLVED',
      passengerName: 'Ananya Rao',
      passengerPhone: '+91 98721 00922',
      location: { lat: 12.9351, lng: 77.6241, address: 'Koramangala Inner Ring Road Flyover' },
      details: 'Vehicle stopped for 3.8 mins at traffic signal bottleneck. Automated safety check-in prompt answered: "I am safe - traffic jam".',
      actionTaken: 'Operator verified vehicle resumed normal GPS track within 1.5 mins.'
    }
  ];

  const supportTickets: SupportTicketRecord[] = [
    {
      id: 'TCK-201',
      userId: 'pass_priya_01',
      userName: 'Priya Sharma',
      userRole: 'passenger',
      subject: 'Query regarding safer pickup points in Whitefield',
      category: 'Safety',
      priority: 'NORMAL',
      status: 'RESOLVED',
      createdAt: 'Yesterday'
    }
  ];

  return {
    users,
    drivers,
    activeRides: [],
    rideHistory,
    transactions: [],
    safetyEvents,
    supportTickets,
    payouts: [],
    adminPasscodeHash: null,
    safetyConfig: {
      isRealTimeMonitorActive: true,
      maxDeviationMeters: 400,
      maxStopDurationSeconds: 180,
      speedThresholdForStopKmh: 3
    }
  };
}

function loadDatabase(): GirlyDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as GirlyDatabase;
      if (!Array.isArray(parsed.transactions)) {
        parsed.transactions = [];
      }
      return parsed;
    }
  } catch (err) {
    console.error('Database load fallback to seed:', err);
  }
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

function saveDatabase(db: GirlyDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

const db: GirlyDatabase = loadDatabase();

// ---------------------------------------------------------------------------
// Helper: Match next eligible verified online female driver
// ---------------------------------------------------------------------------
function findEligibleDriver(
  category: 'auto' | 'mini' | 'sedan' | 'ev',
  excludedDriverIds: string[] = []
): DriverRecord | undefined {
  const busyDriverIds = new Set(
    db.activeRides
      .filter((r) => r.status !== 'RIDE_COMPLETED' && Boolean(r.driverId))
      .map((r) => r.driverId as string)
  );
  const eligible = db.drivers.filter(
    (d) =>
      d.status === 'ACTIVE' &&
      d.isOnline &&
      d.genderVerified &&
      !busyDriverIds.has(d.id) &&
      !excludedDriverIds.includes(d.id)
  );
  return eligible.find((d) => d.vehicle.category === category) || eligible[0];
}

// Automatically timeout unaccepted DRIVER_ASSIGNED rides after 20s and re-match
function checkPendingRideTimeouts() {
  let mutated = false;
  const now = Date.now();
  for (let i = db.activeRides.length - 1; i >= 0; i--) {
    const ride = db.activeRides[i];
    if (ride.status === 'DRIVER_ASSIGNED' && ride.assignedAtMs && now - ride.assignedAtMs > 20000) {
      if (ride.driverId && !ride.rejectedDriverIds.includes(ride.driverId)) {
        ride.rejectedDriverIds.push(ride.driverId);
      }
      const nextDriver = findEligibleDriver(ride.vehicleCategory, ride.rejectedDriverIds);
      if (nextDriver) {
        ride.driverId = nextDriver.id;
        ride.driverName = nextDriver.name;
        ride.driverPhone = nextDriver.phone;
        ride.driverAvatar = nextDriver.avatar;
        ride.driverRating = nextDriver.rating;
        ride.vehicleModel = nextDriver.vehicle.makeModel;
        ride.vehicleNumber = nextDriver.vehicle.plateNumber;
        ride.vehicleColor = nextDriver.vehicle.color;
        ride.currentCarPos = {
          lat: nextDriver.currentLocation.lat,
          lng: nextDriver.currentLocation.lng
        };
        ride.assignedAtMs = now;
        mutated = true;
      } else {
        ride.status = 'CANCELLED_BY_DRIVER';
        ride.cancelledReason = '20s dispatch timeout: no other verified drivers accepted the ride.';
        db.rideHistory.unshift({ ...ride });
        db.activeRides.splice(i, 1);
        mutated = true;
      }
    }
  }
  if (mutated) {
    saveDatabase(db);
  }
}

setInterval(checkPendingRideTimeouts, 4000);

// ---------------------------------------------------------------------------
// Express App & Middleware
// ---------------------------------------------------------------------------
const app = express();
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  next();
});
app.use(express.json({ limit: '1mb' }));

interface AuthenticatedRequest extends express.Request {
  auth?: TokenPayload;
  user?: StoredUser;
}

function requireAuth(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication token required.' });
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'SESSION_EXPIRED', message: 'Your session is invalid or expired. Please sign in again.' });
  }
  if (payload.role === 'admin' && payload.sub === 'admin_ops') {
    req.auth = payload;
    return next();
  }
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'USER_NOT_FOUND', message: 'Account not found. Please sign in again.' });
  }
  req.auth = payload;
  req.user = user;
  next();
}

function sanitizeDriverForClient(d: DriverRecord) {
  return {
    id: d.id,
    name: d.name,
    avatar: d.avatar,
    rating: d.rating,
    totalTrips: d.totalTrips,
    status: d.status,
    isOnline: d.isOnline,
    vehicle: d.vehicle,
    currentLocation: d.currentLocation,
    joinedDate: d.joinedDate,
    phone: '',
    email: '',
    todayEarnings: 0,
    documents: {
      drivingLicenseNumber: d.documents.dlVerified ? 'VERIFIED' : 'PENDING',
      dlVerified: d.documents.dlVerified,
      rcNumber: d.documents.rcVerified ? 'VERIFIED' : 'PENDING',
      rcVerified: d.documents.rcVerified,
      aadhaarVerified: d.documents.aadhaarVerified,
      policeClearanceCert: d.documents.policeClearanceCert
    }
  };
}

function stripDriverInternalBlobs(d: DriverRecord) {
  const { docDataUrl: _omitted, ...safeDocs } = d.documents;
  return { ...d, documents: safeDocs };
}

// ---------------------------------------------------------------------------
// Health & Auth Routes
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/auth/admin-status', (_req, res) => {
  const envPasscode = (process.env.GIRLY_ADMIN_PASSCODE || '').trim();
  res.json({
    configured: Boolean(envPasscode || db.adminPasscodeHash),
    needsClaim: !envPasscode && !db.adminPasscodeHash
  });
});

app.post('/api/auth/admin-claim', authRateLimiter, (req, res) => {
  const envPasscode = (process.env.GIRLY_ADMIN_PASSCODE || '').trim();
  if (envPasscode || db.adminPasscodeHash) {
    return res.status(409).json({
      error: 'ALREADY_CONFIGURED',
      message: 'Operations Admin passcode is already configured. Please sign in.'
    });
  }
  const passcode = sanitizeText(req.body?.passcode, 128);
  if (passcode.length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSCODE', message: 'Admin passcode must be at least 6 characters.' });
  }
  db.adminPasscodeHash = hashPassword(passcode);
  saveDatabase(db);
  const token = signToken('admin_ops', 'admin');
  res.json({
    token,
    user: {
      id: 'admin_ops',
      name: 'GIRLY Operations Desk',
      email: 'ops@girlyrides.in',
      phone: '1800-419-GIRL',
      role: 'admin',
      genderVerified: true,
      isVerified: true,
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=400'
    }
  });
});

app.post('/api/auth/admin-login', authRateLimiter, (req, res) => {
  const passcode = sanitizeText(req.body?.passcode, 128);
  const envPasscode = (process.env.GIRLY_ADMIN_PASSCODE || '').trim();
  let valid = false;
  if (envPasscode) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    valid = crypto.timingSafeEqual(a, b);
  } else if (db.adminPasscodeHash) {
    valid = verifyPassword(passcode, db.adminPasscodeHash);
  } else {
    return res.status(400).json({ error: 'NOT_CLAIMED', message: 'Please claim the initial Ops Admin passcode first.' });
  }

  if (!valid) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid Operations passcode.' });
  }

  const token = signToken('admin_ops', 'admin');
  res.json({
    token,
    user: {
      id: 'admin_ops',
      name: 'GIRLY Operations Desk',
      email: 'ops@girlyrides.in',
      phone: '1800-419-GIRL',
      role: 'admin',
      genderVerified: true,
      isVerified: true,
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=400'
    }
  });
});

app.post('/api/auth/send-otp', authRateLimiter, (req, res) => {
  pruneOtpChallenges();
  const rawPhone = sanitizeText(req.body?.phone, 24);
  const purpose = ['register', 'login', 'reset'].includes(req.body?.purpose) ? req.body.purpose : 'register';
  const phoneKey = normalizePhoneKey(rawPhone);
  if (!phoneKey) {
    return res.status(400).json({
      error: 'INVALID_PHONE',
      message: 'Enter a valid 10-digit Indian mobile number (starting with 6-9).'
    });
  }

  if (purpose === 'reset') {
    const matchingUser = db.users.find((u) => normalizePhoneKey(u.phone) === phoneKey);
    if (!matchingUser) {
      return res.status(404).json({
        error: 'ACCOUNT_NOT_FOUND',
        message: 'No GIRLY account found with that registered mobile number.'
      });
    }
  }

  if (IS_PROD && !hasSmsGatewayConfigured()) {
    return res.status(503).json({
      error: 'SMS_GATEWAY_NOT_CONFIGURED',
      message: 'Production SMS OTP provider (Twilio / MSG91) is not configured yet.'
    });
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const challengeId = `otp_${crypto.randomBytes(8).toString('hex')}`;
  otpChallenges.set(challengeId, {
    id: challengeId,
    phoneKey,
    purpose,
    codeHash: hashOtp(challengeId, code),
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0
  });

  // In non-production preview without external SMS credentials, return previewOtp explicitly labeled
  res.json({
    ok: true,
    challengeId,
    maskedPhone: `+91 ••••• ${phoneKey.slice(5)}`,
    expiresInSeconds: 300,
    deliveryMode: hasSmsGatewayConfigured() ? 'sms_gateway' : 'preview_sandbox',
    ...(!IS_PROD && !hasSmsGatewayConfigured() ? { previewOtp: code } : {})
  });
});

app.post('/api/auth/verify-otp', authRateLimiter, (req, res) => {
  pruneOtpChallenges();
  const challengeId = sanitizeText(req.body?.challengeId, 60);
  const code = sanitizeText(req.body?.otp, 10);
  const ch = otpChallenges.get(challengeId);
  if (!ch || ch.used) {
    return res.status(400).json({ error: 'OTP_INVALID', message: 'OTP session expired or invalid. Request a new OTP.' });
  }
  if (Date.now() > ch.expiresAt) {
    otpChallenges.delete(challengeId);
    return res.status(400).json({ error: 'OTP_EXPIRED', message: 'OTP has expired. Please request a fresh code.' });
  }
  if (ch.attempts >= 5) {
    otpChallenges.delete(challengeId);
    return res.status(429).json({ error: 'OTP_LOCKED', message: 'Maximum OTP attempts exceeded. Request a new code.' });
  }

  ch.attempts += 1;
  const candidate = Buffer.from(hashOtp(challengeId, code));
  const expected = Buffer.from(ch.codeHash);
  if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
    return res.status(400).json({ error: 'OTP_MISMATCH', message: 'Incorrect 6-digit OTP code.' });
  }

  const verifiedToken = crypto.randomBytes(16).toString('hex');
  ch.verifiedToken = verifiedToken;
  ch.verifiedTokenExpiresAt = Date.now() + 15 * 60 * 1000;
  res.json({ ok: true, otpVerificationToken: verifiedToken, phoneVerified: true });
});

app.post('/api/auth/reset-password', authRateLimiter, (req, res) => {
  pruneOtpChallenges();
  const phoneKey = normalizePhoneKey(sanitizeText(req.body?.phone, 24));
  const newPassword = sanitizeText(req.body?.newPassword, 128);
  const otpVerificationToken = sanitizeText(req.body?.otpVerificationToken, 80);

  if (!phoneKey || newPassword.length < 6 || !otpVerificationToken) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Valid mobile number, verified OTP token, and a new password (min 6 chars) are required.'
    });
  }

  const matchingChallenge = Array.from(otpChallenges.values()).find(
    (c) =>
      c.purpose === 'reset' &&
      c.phoneKey === phoneKey &&
      c.verifiedToken === otpVerificationToken &&
      c.verifiedTokenExpiresAt &&
      c.verifiedTokenExpiresAt > Date.now() &&
      !c.used
  );

  if (!matchingChallenge) {
    return res.status(401).json({
      error: 'OTP_VERIFICATION_REQUIRED',
      message: 'Please verify your mobile OTP before resetting your password.'
    });
  }

  const user = db.users.find((u) => normalizePhoneKey(u.phone) === phoneKey);
  if (!user) {
    return res.status(404).json({ error: 'ACCOUNT_NOT_FOUND', message: 'No account matches that mobile number.' });
  }

  user.passwordHash = hashPassword(newPassword);
  user.phoneVerified = true;
  matchingChallenge.used = true;
  saveDatabase(db);
  res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
});

app.post('/api/auth/register', authRateLimiter, (req, res) => {
  pruneOtpChallenges();
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const rawPhone = sanitizeText(req.body?.phone, 24);
  const phoneKey = normalizePhoneKey(rawPhone);
  const password = sanitizeText(req.body?.password, 128);
  const role = req.body?.role === 'driver' ? 'driver' : 'passenger';
  const genderEligibleConfirmed = req.body?.genderEligibleConfirmed === true;
  const otpVerificationToken = sanitizeText(req.body?.otpVerificationToken, 80);

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'INVALID_NAME', message: 'Please enter your full name (at least 2 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
  }
  if (!phoneKey) {
    return res.status(400).json({
      error: 'INVALID_PHONE',
      message: 'Please enter a valid 10-digit Indian mobile number (starting with 6-9).'
    });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters.' });
  }
  if (!genderEligibleConfirmed) {
    return res.status(403).json({
      error: 'ELIGIBILITY_REQUIRED',
      message: 'GIRLY is strictly a women-only mobility platform. Women-only eligibility confirmation is mandatory.'
    });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
  }
  if (db.users.some((u) => normalizePhoneKey(u.phone) === phoneKey)) {
    return res.status(409).json({ error: 'PHONE_EXISTS', message: 'An account with this mobile number already exists.' });
  }

  let phoneVerified = false;
  if (otpVerificationToken) {
    const ch = Array.from(otpChallenges.values()).find(
      (c) =>
        c.purpose === 'register' &&
        c.phoneKey === phoneKey &&
        c.verifiedToken === otpVerificationToken &&
        c.verifiedTokenExpiresAt &&
        c.verifiedTokenExpiresAt > Date.now() &&
        !c.used
    );
    if (!ch) {
      return res.status(400).json({
        error: 'INVALID_OTP_TOKEN',
        message: 'Mobile OTP verification is invalid or expired. Please verify your mobile number again.'
      });
    }
    ch.used = true;
    phoneVerified = true;
  } else if (IS_PROD) {
    return res.status(400).json({
      error: 'OTP_REQUIRED',
      message: 'Mobile OTP verification is required to register.'
    });
  }

  const formattedPhone = formatIndianPhone(phoneKey);
  const userId = `${role === 'driver' ? 'usr_drv' : 'pass'}_${crypto.randomBytes(4).toString('hex')}`;
  let driverId: string | undefined;

  if (role === 'driver') {
    const vehicleModel = sanitizeText(req.body?.vehicleModel, 60);
    const vehiclePlate = sanitizeText(req.body?.vehiclePlate, 20).toUpperCase();
    const dlNumber = sanitizeText(req.body?.dlNumber, 30).toUpperCase();
    const rcNumber = sanitizeText(req.body?.rcNumber, 30).toUpperCase();

    if (dlNumber && !isValidIndianDL(dlNumber)) {
      return res.status(400).json({
        error: 'INVALID_DL',
        message: 'Driving License format is invalid (e.g. KA0320180049211).'
      });
    }
    if (rcNumber && !isValidIndianPlateOrRC(rcNumber)) {
      return res.status(400).json({
        error: 'INVALID_RC',
        message: 'Vehicle RC number format is invalid (e.g. KA03EV4821).'
      });
    }
    if (vehiclePlate && !isValidIndianPlateOrRC(vehiclePlate)) {
      return res.status(400).json({
        error: 'INVALID_PLATE',
        message: 'Vehicle plate format is invalid (e.g. KA 03 EV 4821).'
      });
    }

    driverId = `drv_${crypto.randomBytes(4).toString('hex')}`;
    const newDriver: DriverRecord = {
      id: driverId,
      name,
      phone: formattedPhone,
      email,
      avatar: 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&q=80&w=400',
      rating: 5.0,
      ratingCount: 1,
      totalTrips: 0,
      status: 'PENDING',
      isOnline: false,
      genderVerified: true,
      vehicle: {
        makeModel: vehicleModel || 'Pending Vehicle Registration',
        plateNumber: vehiclePlate || 'PENDING',
        color: 'Pearl White',
        category: ['auto', 'mini', 'sedan', 'ev'].includes(req.body?.vehicleCategory) ? req.body.vehicleCategory : 'mini'
      },
      currentLocation: { lat: 12.976, lng: 77.638, heading: 0 },
      documents: {
        drivingLicenseNumber: dlNumber || 'PENDING',
        dlVerified: false,
        rcNumber: rcNumber || 'PENDING',
        rcVerified: false,
        aadhaarVerified: false,
        policeClearanceCert: false
      },
      todayEarnings: 0,
      joinedDate: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    };
    db.drivers.push(newDriver);
  }

  const newUser: StoredUser = {
    id: userId,
    name,
    email,
    phone: formattedPhone,
    role,
    genderVerified: true,
    isVerified: true,
    phoneVerified,
    avatar:
      role === 'driver'
        ? 'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&q=80&w=400'
        : 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400',
    passwordHash: hashPassword(password),
    driverId,
    emergencyContacts: [],
    savedLocations: [],
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  saveDatabase(db);

  const token = signToken(newUser.id, newUser.role);
  res.status(201).json({
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      genderVerified: newUser.genderVerified,
      isVerified: newUser.isVerified,
      phoneVerified: newUser.phoneVerified,
      avatar: newUser.avatar,
      driverId: newUser.driverId
    }
  });
});

app.post('/api/auth/login', authRateLimiter, (req, res) => {
  const identifier = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = sanitizeText(req.body?.password, 128);
  if (!identifier || !password) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Email (or registered phone) and password are required.' });
  }
  const phoneKey = normalizePhoneKey(identifier);
  const user = db.users.find(
    (u) => u.email === identifier || (phoneKey !== null && normalizePhoneKey(u.phone) === phoneKey)
  );
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid credentials.' });
  }
  const token = signToken(user.id, user.role);
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      genderVerified: user.genderVerified,
      isVerified: user.isVerified,
      phoneVerified: user.phoneVerified,
      avatar: user.avatar,
      driverId: user.driverId
    }
  });
});

// Preview/Test Mode quick session switcher (disabled automatically in production)
app.post('/api/auth/demo', (req, res) => {
  if (IS_PROD) {
    return res.status(403).json({
      error: 'DEMO_DISABLED',
      message: 'Preview demo accounts are disabled in production mode.'
    });
  }
  const targetRole = req.body?.role === 'driver' ? 'driver' : 'passenger';
  const user =
    targetRole === 'driver'
      ? db.users.find((u) => u.role === 'driver')
      : db.users.find((u) => u.role === 'passenger');
  if (!user) {
    return res.status(404).json({ error: 'DEMO_NOT_FOUND', message: 'Demo profile unavailable.' });
  }
  const token = signToken(user.id, user.role);
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      genderVerified: user.genderVerified,
      isVerified: user.isVerified,
      phoneVerified: user.phoneVerified,
      avatar: user.avatar,
      driverId: user.driverId
    }
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth?.jti && req.auth?.exp) {
    revokeTokenJti(req.auth.jti, req.auth.exp);
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Bootstrap State (Strictly Scoped by Authenticated Role & Ownership)
// ---------------------------------------------------------------------------
app.get('/api/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
  checkPendingRideTimeouts();
  const role = req.auth!.role;
  const user = req.user;

  const emptyPassenger = {
    id: '',
    name: 'Passenger Account',
    phone: '',
    email: '',
    avatar: '',
    isVerified: false,
    genderVerified: false,
    emergencyContacts: [],
    savedLocations: []
  };

  const passengerProfile =
    role === 'passenger' && user
      ? {
          id: user.id,
          name: user.name,
          phone: user.phone,
          email: user.email,
          avatar: user.avatar,
          isVerified: user.isVerified,
          genderVerified: user.genderVerified,
          emergencyContacts: user.emergencyContacts,
          savedLocations: user.savedLocations
        }
      : emptyPassenger;

  const ownDriverRecord =
    role === 'driver' && user?.driverId
      ? db.drivers.find((d) => d.id === user.driverId) || null
      : null;

  let activeRide: RideRecord | null = null;
  let incomingRideRequest: RideRecord | null = null;

  if (role === 'admin') {
    activeRide = db.activeRides[0] || null;
  } else if (role === 'passenger' && user) {
    activeRide = db.activeRides.find((r) => r.passengerId === user.id) || null;
  } else if (role === 'driver' && ownDriverRecord) {
    const assigned = db.activeRides.find((r) => r.driverId === ownDriverRecord.id) || null;
    if (assigned?.status === 'DRIVER_ASSIGNED') {
      incomingRideRequest = assigned;
    } else {
      activeRide = assigned;
    }
  }

  const rideHistory =
    role === 'admin'
      ? db.rideHistory
      : role === 'driver' && ownDriverRecord
      ? db.rideHistory.filter((r) => r.driverId === ownDriverRecord.id)
      : role === 'passenger' && user
      ? db.rideHistory.filter((r) => r.passengerId === user.id)
      : [];

  // Strict data minimization: passengers & drivers never receive other drivers' private PII/earnings/docs
  const driversList =
    role === 'admin'
      ? db.drivers.map(stripDriverInternalBlobs)
      : db.drivers.map((d) =>
          role === 'driver' && ownDriverRecord && d.id === ownDriverRecord.id
            ? stripDriverInternalBlobs(d)
            : sanitizeDriverForClient(d)
        );

  // Passenger receives sanitized assigned driver only when an active ride exists; never unrelated driver's PII
  const currentDriverForClient =
    role === 'driver' && ownDriverRecord
      ? stripDriverInternalBlobs(ownDriverRecord)
      : role === 'passenger' && activeRide?.driverId
      ? (() => {
          const assigned = db.drivers.find((d) => d.id === activeRide!.driverId);
          return assigned ? sanitizeDriverForClient(assigned) : null;
        })()
      : null;

  const safetyEvents =
    role === 'admin'
      ? db.safetyEvents
      : db.safetyEvents.filter(
          (e) =>
            (user && e.passengerId === user.id) ||
            (activeRide && e.rideId === activeRide.id)
        );

  const supportTickets =
    role === 'admin'
      ? db.supportTickets
      : db.supportTickets.filter((t) => user && t.userId === user.id);

  const payouts =
    role === 'driver' && ownDriverRecord
      ? db.payouts.filter((p) => p.driverId === ownDriverRecord.id)
      : role === 'admin'
      ? db.payouts
      : [];

  const transactions =
    role === 'admin'
      ? db.transactions
      : role === 'passenger' && user
      ? db.transactions.filter((tx) => tx.passengerId === user.id)
      : [];

  res.json({
    authUser:
      role === 'admin'
        ? {
            id: 'admin_ops',
            name: 'GIRLY Operations Desk',
            email: 'ops@girlyrides.in',
            phone: '1800-419-GIRL',
            role: 'admin',
            genderVerified: true,
            isVerified: true,
            avatar: db.drivers[0]?.avatar || ''
          }
        : {
            id: user!.id,
            name: user!.name,
            email: user!.email,
            phone: user!.phone,
            role: user!.role,
            genderVerified: user!.genderVerified,
            isVerified: user!.isVerified,
            phoneVerified: user!.phoneVerified,
            avatar: user!.avatar,
            driverId: user!.driverId
          },
    passenger: passengerProfile,
    currentDriver: currentDriverForClient,
    allDrivers: driversList,
    activeRide,
    incomingRideRequest,
    rideHistory,
    transactions,
    safetyEvents,
    supportTickets,
    payouts,
    safetyConfig: db.safetyConfig
  });
});

// ---------------------------------------------------------------------------
// Profile, Emergency Contacts & DPDP Account Export / Deletion
// ---------------------------------------------------------------------------
app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'User account required.' });
  }
  const name = sanitizeText(req.body?.name, 80);
  const rawPhone = sanitizeText(req.body?.phone, 24);
  if (name) req.user.name = name;
  if (rawPhone) {
    const phoneKey = normalizePhoneKey(rawPhone);
    if (!phoneKey) {
      return res.status(400).json({ error: 'INVALID_PHONE', message: 'Enter a valid 10-digit Indian mobile number.' });
    }
    const conflict = db.users.find((u) => u.id !== req.user!.id && normalizePhoneKey(u.phone) === phoneKey);
    if (conflict) {
      return res.status(409).json({ error: 'PHONE_EXISTS', message: 'This mobile number is already registered.' });
    }
    req.user.phone = formatIndianPhone(phoneKey);
  }

  if (Array.isArray(req.body?.emergencyContacts)) {
    req.user.emergencyContacts = req.body.emergencyContacts
      .slice(0, 10)
      .map((c: any) => ({
        id: sanitizeText(c.id, 40) || `emg_${Date.now()}`,
        name: sanitizeText(c.name, 60),
        phone: sanitizeText(c.phone, 24),
        relation: sanitizeText(c.relation, 30) || 'Family',
        isPrimary: Boolean(c.isPrimary)
      }))
      .filter((c: EmergencyContact) => c.name && c.phone);
  }

  if (req.user.role === 'driver' && req.user.driverId) {
    const drv = db.drivers.find((d) => d.id === req.user!.driverId);
    if (drv) {
      if (name) drv.name = name;
      if (rawPhone) drv.phone = req.user.phone;
    }
  }

  saveDatabase(db);
  res.json({
    ok: true,
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
      genderVerified: req.user.genderVerified,
      isVerified: req.user.isVerified,
      avatar: req.user.avatar,
      driverId: req.user.driverId,
      emergencyContacts: req.user.emergencyContacts
    }
  });
});

app.get('/api/account/export', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'User account required for export.' });
  }
  const userId = req.user.id;
  const driverId = req.user.driverId;
  const { passwordHash: _omittedHash, ...safeUser } = req.user;
  const driverRecord = driverId ? db.drivers.find((d) => d.id === driverId) : null;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    platform: 'GIRLY Women-Only Mobility',
    compliance: 'DPDP Act 2023 Data Portability Export',
    account: safeUser,
    driverProfile: driverRecord ? stripDriverInternalBlobs(driverRecord) : null,
    rides: db.rideHistory.filter((r) => r.passengerId === userId || (driverId && r.driverId === driverId)),
    transactions: db.transactions.filter((tx) => tx.passengerId === userId),
    supportTickets: db.supportTickets.filter((t) => t.userId === userId),
    safetyEvents: db.safetyEvents.filter((e) => e.passengerId === userId)
  };
  res.json(exportPayload);
});

app.delete('/api/account', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Admin desk account cannot be deleted here.' });
  }
  const userId = req.user.id;
  const driverId = req.user.driverId;

  const hasActiveRide = db.activeRides.some(
    (r) => (r.passengerId === userId || (driverId && r.driverId === driverId)) && r.status !== 'RIDE_COMPLETED'
  );
  if (hasActiveRide) {
    return res.status(409).json({
      error: 'ACTIVE_RIDE_EXISTS',
      message: 'Complete or cancel your active ride before deleting your account.'
    });
  }

  db.users = db.users.filter((u) => u.id !== userId);
  if (driverId) {
    db.drivers = db.drivers.filter((d) => d.id !== driverId);
  }
  if (req.auth?.jti && req.auth?.exp) {
    revokeTokenJti(req.auth.jti, req.auth.exp);
  }
  saveDatabase(db);
  res.json({ ok: true, message: 'Account and associated personal profile data deleted.' });
});

// ---------------------------------------------------------------------------
// Driver Onboarding, Availability, Verification & Payouts
// ---------------------------------------------------------------------------
app.post('/api/drivers/onboarding', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'driver' || !req.user?.driverId) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Only driver accounts can submit driver onboarding.' });
  }
  const driver = db.drivers.find((d) => d.id === req.user!.driverId);
  if (!driver) return res.status(404).json({ error: 'NOT_FOUND' });

  if (driver.status === 'ACTIVE') {
    return res.status(409).json({
      error: 'ALREADY_ACTIVE',
      message: 'Your driver partner account is already verified and active.'
    });
  }

  const dlNumber = sanitizeText(req.body?.dlNumber, 30).toUpperCase();
  const rcNumber = sanitizeText(req.body?.rcNumber, 30).toUpperCase();
  const dlExpiry = sanitizeText(req.body?.dlExpiry, 20);
  const rcExpiry = sanitizeText(req.body?.rcExpiry, 20);
  const vehicleModel = sanitizeText(req.body?.vehicleModel, 60);
  const vehiclePlate = sanitizeText(req.body?.vehiclePlate, 20).toUpperCase();
  const vehicleCategory = req.body?.vehicleCategory;
  const docFileName = sanitizeText(req.body?.docFileName, 120);
  const docDataUrl = typeof req.body?.docDataUrl === 'string' ? req.body.docDataUrl : '';

  if (!isValidIndianDL(dlNumber)) {
    return res.status(400).json({
      error: 'INVALID_DL',
      message: 'Enter a valid Driving License number (e.g. KA0320180049211).'
    });
  }
  if (!isValidIndianPlateOrRC(rcNumber)) {
    return res.status(400).json({
      error: 'INVALID_RC',
      message: 'Enter a valid Vehicle RC number (e.g. KA03EV4821).'
    });
  }
  if (!vehicleModel || vehicleModel.length < 3 || vehicleModel.toLowerCase().includes('pending')) {
    return res.status(400).json({ error: 'INVALID_VEHICLE', message: 'Valid vehicle make and model are required.' });
  }
  if (!vehiclePlate || !isValidIndianPlateOrRC(vehiclePlate)) {
    return res.status(400).json({
      error: 'INVALID_PLATE',
      message: 'Enter a valid vehicle registration plate (e.g. KA 03 EV 4821).'
    });
  }
  if (dlExpiry && !isFutureDateString(dlExpiry)) {
    return res.status(400).json({
      error: 'DOCUMENT_EXPIRED',
      message: 'Driving License is expired. Please submit a currently valid Driving License.'
    });
  }
  if (rcExpiry && !isFutureDateString(rcExpiry)) {
    return res.status(400).json({
      error: 'DOCUMENT_EXPIRED',
      message: 'Vehicle Registration (RC) is expired. Please renew before onboarding.'
    });
  }
  if (docDataUrl) {
    const allowedPrefix = /^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,/;
    if (!allowedPrefix.test(docDataUrl) || docDataUrl.length > 450000) {
      return res.status(400).json({
        error: 'INVALID_DOCUMENT_FILE',
        message: 'Uploaded document must be a PNG, JPG, WebP, or PDF file under 300 KB.'
      });
    }
  }

  driver.documents.drivingLicenseNumber = dlNumber;
  driver.documents.rcNumber = rcNumber;
  if (dlExpiry) driver.documents.dlExpiry = dlExpiry;
  if (rcExpiry) driver.documents.rcExpiry = rcExpiry;
  if (docFileName) driver.documents.docFileName = docFileName;
  if (docDataUrl) driver.documents.docDataUrl = docDataUrl;
  // Security fix: documents remain unverified until Operations Admin reviews & approves
  driver.documents.dlVerified = false;
  driver.documents.rcVerified = false;
  driver.documents.policeClearanceCert = false;
  driver.vehicle.makeModel = vehicleModel;
  driver.vehicle.plateNumber = vehiclePlate;
  if (['auto', 'mini', 'sedan', 'ev'].includes(vehicleCategory)) {
    driver.vehicle.category = vehicleCategory;
  }
  driver.status = 'UNDER_REVIEW';
  driver.verificationNotes = undefined;
  driver.isOnline = false;

  saveDatabase(db);
  res.json({ ok: true, driver: stripDriverInternalBlobs(driver) });
});

app.patch('/api/drivers/availability', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'driver' || !req.user?.driverId) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Driver access required.' });
  }
  const driver = db.drivers.find((d) => d.id === req.user!.driverId);
  if (!driver) return res.status(404).json({ error: 'NOT_FOUND' });

  if (driver.status !== 'ACTIVE' || !driver.genderVerified) {
    return res.status(403).json({
      error: 'DRIVER_NOT_VERIFIED',
      message: 'Only verified female drivers with ACTIVE status can go online.'
    });
  }

  driver.isOnline = typeof req.body?.isOnline === 'boolean' ? req.body.isOnline : !driver.isOnline;
  saveDatabase(db);
  res.json({ ok: true, driver: stripDriverInternalBlobs(driver) });
});

app.patch('/api/admin/drivers/:id/verification', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'ADMIN_ONLY', message: 'Operations Admin authorization required to verify drivers.' });
  }
  const driver = db.drivers.find((d) => d.id === req.params.id);
  if (!driver) return res.status(404).json({ error: 'NOT_FOUND' });

  const status = req.body?.status;
  const notes = sanitizeText(req.body?.notes, 300);
  if (!['PENDING', 'UNDER_REVIEW', 'RESUBMISSION_REQUIRED', 'REJECTED', 'VERIFIED', 'ACTIVE'].includes(status)) {
    return res.status(400).json({ error: 'INVALID_STATUS' });
  }

  if (status === 'ACTIVE') {
    if (
      !driver.documents.drivingLicenseNumber ||
      driver.documents.drivingLicenseNumber === 'PENDING' ||
      !driver.documents.rcNumber ||
      driver.documents.rcNumber === 'PENDING'
    ) {
      return res.status(400).json({
        error: 'DOCUMENTS_INCOMPLETE',
        message: 'Cannot activate driver before Driving License and Vehicle RC numbers are submitted.'
      });
    }
    driver.documents.dlVerified = true;
    driver.documents.rcVerified = true;
    driver.documents.aadhaarVerified = true;
    driver.documents.policeClearanceCert = true;
    driver.verificationNotes = notes || 'Verified by GIRLY Operations Desk';
  } else {
    driver.isOnline = false;
    if (['REJECTED', 'RESUBMISSION_REQUIRED', 'PENDING'].includes(status)) {
      driver.documents.dlVerified = false;
      driver.documents.rcVerified = false;
      driver.documents.policeClearanceCert = false;
    }
    driver.verificationNotes =
      notes ||
      (status === 'REJECTED'
        ? 'Application declined by Operations verification.'
        : status === 'RESUBMISSION_REQUIRED'
        ? 'Please upload clear, valid DL and RC details for review.'
        : driver.verificationNotes);
  }

  driver.status = status;
  saveDatabase(db);
  res.json({ ok: true, driver: stripDriverInternalBlobs(driver) });
});

app.post('/api/drivers/payout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'driver' || !req.user?.driverId) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Driver access required.' });
  }
  const driver = db.drivers.find((d) => d.id === req.user!.driverId);
  if (!driver) return res.status(404).json({ error: 'NOT_FOUND' });

  const upiId = sanitizeText(req.body?.upiId, 80) || `${driver.name.toLowerCase().replace(/\s+/g, '.')}@upi`;
  if (driver.todayEarnings <= 0) {
    return res.status(400).json({ error: 'ZERO_BALANCE', message: 'No pending earnings available for payout.' });
  }

  const payout: PayoutRecord = {
    id: `PAY-${crypto.randomInt(1000, 9999)}`,
    driverId: driver.id,
    amount: driver.todayEarnings,
    upiId,
    status: 'PROCESSED',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  driver.todayEarnings = 0;
  db.payouts.unshift(payout);
  saveDatabase(db);
  res.json({ ok: true, payout, driver });
});

// ---------------------------------------------------------------------------
// Ride Lifecycle & Matching Routes
// ---------------------------------------------------------------------------
app.post('/api/rides/request', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'passenger' || !req.user) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Only verified female passengers can request rides.' });
  }
  if (!req.user.genderVerified || !req.user.isVerified) {
    return res.status(403).json({ error: 'ELIGIBILITY_DENIED', message: 'Account verification required for women-only rides.' });
  }

  const existing = db.activeRides.find(
    (r) => r.passengerId === req.user!.id && r.status !== 'RIDE_COMPLETED'
  );
  if (existing) {
    return res.status(409).json({
      error: 'ACTIVE_RIDE_EXISTS',
      message: 'You already have an active ride in progress. Complete or cancel it before booking another.'
    });
  }

  const pickup = req.body?.pickup;
  const destination = req.body?.destination;
  const vehicleCategory = ['auto', 'mini', 'sedan', 'ev'].includes(req.body?.vehicleCategory)
    ? req.body.vehicleCategory
    : 'mini';
  const saferPickupSelected = Boolean(req.body?.saferPickupSelected);

  if (
    !pickup ||
    !destination ||
    !isValidCoord(pickup.lat, pickup.lng) ||
    !isValidCoord(destination.lat, destination.lng)
  ) {
    return res.status(400).json({ error: 'INVALID_LOCATIONS', message: 'Valid pickup and destination coordinates are required.' });
  }

  const dist = calculateDistanceKm(pickup.lat, pickup.lng, destination.lat, destination.lng);
  if (dist < 0.2) {
    return res.status(400).json({
      error: 'SAME_LOCATION',
      message: 'Pickup and destination are too close or identical. Please choose a distinct destination.'
    });
  }

  const eligibleDriver = findEligibleDriver(vehicleCategory, []);
  if (!eligibleDriver) {
    return res.status(409).json({
      error: 'NO_DRIVERS_AVAILABLE',
      message: 'No verified female drivers are currently online nearby. Please try again shortly.'
    });
  }

  const duration = estimateDurationMins(dist);
  const fareDetails = calculateFare(vehicleCategory, dist);
  const tripPin = generateTripPin();

  const ride: RideRecord = {
    id: `RIDE-GIRLY-${crypto.randomInt(1000, 9999)}`,
    passengerId: req.user.id,
    passengerName: req.user.name,
    passengerPhone: req.user.phone,
    driverId: eligibleDriver.id,
    driverName: eligibleDriver.name,
    driverPhone: eligibleDriver.phone,
    driverAvatar: eligibleDriver.avatar,
    driverRating: eligibleDriver.rating,
    vehicleModel: eligibleDriver.vehicle.makeModel,
    vehicleNumber: eligibleDriver.vehicle.plateNumber,
    vehicleColor: eligibleDriver.vehicle.color,
    vehicleCategory,
    pickup: {
      name: sanitizeText(pickup.name, 120) || 'Selected Pickup',
      address: sanitizeText(pickup.address, 220) || 'Bengaluru',
      lat: Number(pickup.lat),
      lng: Number(pickup.lng),
      safetyScore: typeof pickup.safetyScore === 'number' ? pickup.safetyScore : undefined,
      isCommercialHub: Boolean(pickup.isCommercialHub)
    },
    destination: {
      name: sanitizeText(destination.name, 120) || 'Selected Destination',
      address: sanitizeText(destination.address, 220) || 'Bengaluru',
      lat: Number(destination.lat),
      lng: Number(destination.lng),
      safetyScore: typeof destination.safetyScore === 'number' ? destination.safetyScore : undefined,
      isCommercialHub: Boolean(destination.isCommercialHub)
    },
    saferPickupRecommended: saferPickupSelected,
    saferPickupSelected,
    distanceKm: dist,
    durationMins: duration,
    fare: fareDetails.total,
    tripPin,
    status: 'DRIVER_ASSIGNED',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    driverEtaMins: 3,
    currentCarPos: {
      lat: eligibleDriver.currentLocation.lat,
      lng: eligibleDriver.currentLocation.lng
    },
    rejectedDriverIds: [],
    assignedAtMs: Date.now(),
    paymentMethod: 'UPI',
    paymentStatus: 'PENDING'
  };

  db.activeRides.push(ride);
  saveDatabase(db);
  res.status(201).json({ ok: true, ride });
});

function authorizeRideParticipant(
  req: AuthenticatedRequest,
  ride: RideRecord,
  allowedRoles: Array<'passenger' | 'driver' | 'admin'>
): boolean {
  const role = req.auth!.role;
  if (!allowedRoles.includes(role)) return false;
  if (role === 'admin') return true;
  if (role === 'passenger' && req.user && ride.passengerId === req.user.id) return true;
  if (role === 'driver' && req.user?.driverId && ride.driverId === req.user.driverId) return true;
  return false;
}

app.post('/api/rides/:id/accept', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride = db.activeRides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  if (!authorizeRideParticipant(req, ride, ['driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (ride.status !== 'DRIVER_ASSIGNED') {
    return res.status(409).json({ error: 'INVALID_TRANSITION', message: `Cannot accept ride in status ${ride.status}` });
  }
  ride.status = 'DRIVER_EN_ROUTE';
  ride.driverEtaMins = 3;
  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/reject', requireAuth, (req: AuthenticatedRequest, res) => {
  const idx = db.activeRides.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  const ride = db.activeRides[idx];
  if (!authorizeRideParticipant(req, ride, ['driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (ride.driverId && !ride.rejectedDriverIds.includes(ride.driverId)) {
    ride.rejectedDriverIds.push(ride.driverId);
  }
  const nextDriver = findEligibleDriver(ride.vehicleCategory, ride.rejectedDriverIds);
  if (nextDriver) {
    ride.driverId = nextDriver.id;
    ride.driverName = nextDriver.name;
    ride.driverPhone = nextDriver.phone;
    ride.driverAvatar = nextDriver.avatar;
    ride.driverRating = nextDriver.rating;
    ride.vehicleModel = nextDriver.vehicle.makeModel;
    ride.vehicleNumber = nextDriver.vehicle.plateNumber;
    ride.vehicleColor = nextDriver.vehicle.color;
    ride.status = 'DRIVER_ASSIGNED';
    ride.assignedAtMs = Date.now();
    ride.currentCarPos = {
      lat: nextDriver.currentLocation.lat,
      lng: nextDriver.currentLocation.lng
    };
    saveDatabase(db);
    return res.json({ ok: true, reassigned: true, ride });
  }

  ride.status = 'CANCELLED_BY_DRIVER';
  ride.cancelledReason = 'Driver declined and no other verified drivers are currently available.';
  db.rideHistory.unshift({ ...ride });
  db.activeRides.splice(idx, 1);
  saveDatabase(db);
  res.json({ ok: true, reassigned: false, ride });
});

app.post('/api/rides/:id/arrive', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride = db.activeRides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  const isTestModeAction =
    !IS_PROD && req.body?.testMode === true && req.auth!.role === 'passenger' && ride.passengerId === req.user?.id;
  if (!isTestModeAction && !authorizeRideParticipant(req, ride, ['driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (!['DRIVER_ASSIGNED', 'DRIVER_EN_ROUTE'].includes(ride.status)) {
    return res.status(409).json({
      error: 'INVALID_TRANSITION',
      message: `Cannot mark arrived while ride status is ${ride.status}.`
    });
  }
  ride.status = 'DRIVER_ARRIVED';
  ride.driverEtaMins = 0;
  ride.currentCarPos = { lat: ride.pickup.lat, lng: ride.pickup.lng };
  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/start', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride = db.activeRides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  const isTestModeAction =
    !IS_PROD && req.body?.testMode === true && req.auth!.role === 'passenger' && ride.passengerId === req.user?.id;
  if (!isTestModeAction && !authorizeRideParticipant(req, ride, ['driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }

  const allowedPrevStatuses = isTestModeAction
    ? ['DRIVER_ASSIGNED', 'DRIVER_EN_ROUTE', 'DRIVER_ARRIVED']
    : ['DRIVER_ARRIVED'];
  if (!allowedPrevStatuses.includes(ride.status)) {
    return res.status(409).json({
      error: 'INVALID_TRANSITION',
      message: `Driver must arrive at pickup before starting the trip (current: ${ride.status}).`
    });
  }

  const enteredPin = sanitizeText(req.body?.pin, 8);
  if (ride.tripPin !== enteredPin) {
    return res.status(400).json({
      error: 'INVALID_PIN',
      message: 'Invalid Trip PIN. Ask the female passenger to confirm PIN from her GIRLY screen.'
    });
  }

  ride.status = 'RIDE_IN_PROGRESS';
  ride.startedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  ride.currentCarPos = { lat: ride.pickup.lat, lng: ride.pickup.lng };
  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/telemetry', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride = db.activeRides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  if (!authorizeRideParticipant(req, ride, ['driver', 'passenger', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  const lat = req.body?.lat;
  const lng = req.body?.lng;
  if (isValidCoord(lat, lng)) {
    ride.currentCarPos = { lat, lng };
    if (ride.driverId) {
      const drv = db.drivers.find((d) => d.id === ride.driverId);
      if (drv) {
        drv.currentLocation.lat = lat;
        drv.currentLocation.lng = lng;
      }
    }
  }
  if (req.body?.anomalyReason && req.body?.escalate === true) {
    ride.status = 'SAFETY_ESCALATION';
    ride.anomalyDetected = true;
    ride.anomalyReason = sanitizeText(req.body.anomalyReason, 300);
  }
  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/complete', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride = db.activeRides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  const isTestModeAction =
    !IS_PROD && req.body?.testMode === true && req.auth!.role === 'passenger' && ride.passengerId === req.user?.id;
  if (!isTestModeAction && !authorizeRideParticipant(req, ride, ['driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (ride.status === 'RIDE_COMPLETED') {
    return res.json({ ok: true, ride });
  }
  if (!['RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(ride.status)) {
    return res.status(409).json({
      error: 'INVALID_TRANSITION',
      message: `Cannot complete ride before trip starts (current: ${ride.status}).`
    });
  }

  ride.status = 'RIDE_COMPLETED';
  ride.completedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  ride.currentCarPos = { lat: ride.destination.lat, lng: ride.destination.lng };

  if (ride.driverId) {
    const drv = db.drivers.find((d) => d.id === ride.driverId);
    if (drv) {
      drv.todayEarnings += ride.fare;
      drv.totalTrips += 1;
    }
  }

  if (!db.rideHistory.some((r) => r.id === ride.id)) {
    db.rideHistory.unshift({ ...ride });
  }
  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/clear', requireAuth, (req: AuthenticatedRequest, res) => {
  const idx = db.activeRides.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.json({ ok: true });
  const ride = db.activeRides[idx];
  if (!authorizeRideParticipant(req, ride, ['passenger', 'driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (ride.status === 'RIDE_COMPLETED') {
    db.activeRides.splice(idx, 1);
    saveDatabase(db);
  }
  res.json({ ok: true });
});

app.post('/api/rides/:id/pay', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride =
    db.activeRides.find((r) => r.id === req.params.id) ||
    db.rideHistory.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  if (!authorizeRideParticipant(req, ride, ['passenger', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (!['RIDE_COMPLETED', 'RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(ride.status)) {
    return res.status(409).json({
      error: 'INVALID_RIDE_STATUS',
      message: `Cannot process payment for ride in status ${ride.status}.`
    });
  }

  const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 80);
  if (idempotencyKey) {
    const existingTx = db.transactions.find(
      (tx) => tx.rideId === ride.id && tx.idempotencyKey === idempotencyKey && tx.status === 'SUCCESS'
    );
    if (existingTx) {
      return res.json({ ok: true, ride, transaction: existingTx, idempotentReplay: true });
    }
  }

  if (ride.paymentStatus === 'PAID') {
    return res.status(409).json({
      error: 'ALREADY_PAID',
      message: 'Payment has already been completed for this ride.'
    });
  }

  const method = ['UPI', 'CARD', 'CASH', 'WALLET'].includes(req.body?.method) ? req.body.method : 'UPI';

  if (req.body?.simulateFailure === true) {
    const failedTx: PaymentTransactionRecord = {
      id: `TXN-${crypto.randomInt(10000, 99999)}`,
      rideId: ride.id,
      passengerId: ride.passengerId,
      amount: ride.fare,
      method,
      type: 'CHARGE',
      status: 'FAILED',
      referenceId: `FAIL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString()
    };
    db.transactions.unshift(failedTx);
    saveDatabase(db);
    return res.status(402).json({
      error: 'PAYMENT_DECLINED',
      message: 'UPI/Bank gateway timed out. Please retry or switch to another payment method (Card, Wallet, or Cash).'
    });
  }

  ride.paymentMethod = method;
  ride.paymentStatus = 'PAID';

  const histMatch = db.rideHistory.find((r) => r.id === ride.id);
  if (histMatch) {
    histMatch.paymentMethod = method;
    histMatch.paymentStatus = 'PAID';
  }
  const activeMatch = db.activeRides.find((r) => r.id === ride.id);
  if (activeMatch) {
    activeMatch.paymentMethod = method;
    activeMatch.paymentStatus = 'PAID';
  }

  const tx: PaymentTransactionRecord = {
    id: `TXN-${crypto.randomInt(10000, 99999)}`,
    rideId: ride.id,
    passengerId: ride.passengerId,
    amount: ride.fare,
    method,
    type: 'CHARGE',
    status: 'SUCCESS',
    referenceId: `GRL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    ...(idempotencyKey ? { idempotencyKey } : {}),
    createdAt: new Date().toISOString()
  };
  db.transactions.unshift(tx);

  saveDatabase(db);
  res.json({ ok: true, ride, transaction: tx });
});

app.post('/api/rides/:id/refund', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride =
    db.activeRides.find((r) => r.id === req.params.id) ||
    db.rideHistory.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });

  const isAdmin = req.auth!.role === 'admin';
  const isOwnerPassengerCancelled =
    req.auth!.role === 'passenger' &&
    req.user?.id === ride.passengerId &&
    ride.status.startsWith('CANCELLED');

  if (!isAdmin && !isOwnerPassengerCancelled) {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Only Operations Admin (or passenger for cancelled paid rides) can issue a refund.'
    });
  }

  if (ride.paymentStatus !== 'PAID') {
    return res.status(409).json({
      error: 'NOT_REFUNDABLE',
      message: `Cannot refund ride with payment status ${ride.paymentStatus}.`
    });
  }

  ride.paymentStatus = 'REFUNDED';
  const histMatch = db.rideHistory.find((r) => r.id === ride.id);
  if (histMatch) histMatch.paymentStatus = 'REFUNDED';
  const activeMatch = db.activeRides.find((r) => r.id === ride.id);
  if (activeMatch) activeMatch.paymentStatus = 'REFUNDED';

  const refundTx: PaymentTransactionRecord = {
    id: `REF-${crypto.randomInt(10000, 99999)}`,
    rideId: ride.id,
    passengerId: ride.passengerId,
    amount: ride.fare,
    method: ride.paymentMethod,
    type: 'REFUND',
    status: 'REFUNDED',
    referenceId: `RFN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    createdAt: new Date().toISOString()
  };
  db.transactions.unshift(refundTx);

  saveDatabase(db);
  res.json({ ok: true, ride, transaction: refundTx });
});

app.post('/api/rides/:id/rate', requireAuth, (req: AuthenticatedRequest, res) => {
  const ride =
    db.activeRides.find((r) => r.id === req.params.id) ||
    db.rideHistory.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  if (!authorizeRideParticipant(req, ride, ['passenger', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }

  const rating = Number(req.body?.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'INVALID_RATING', message: 'Rating must be between 1 and 5.' });
  }
  const feedback = sanitizeText(req.body?.feedback, 400);

  ride.rating = rating;
  ride.feedback = feedback;

  const histMatch = db.rideHistory.find((r) => r.id === ride.id);
  if (histMatch) {
    histMatch.rating = rating;
    histMatch.feedback = feedback;
  }
  const activeMatch = db.activeRides.find((r) => r.id === ride.id);
  if (activeMatch) {
    activeMatch.rating = rating;
    activeMatch.feedback = feedback;
  }

  if (ride.driverId) {
    const drv = db.drivers.find((d) => d.id === ride.driverId);
    if (drv) {
      const nextCount = (drv.ratingCount || 20) + 1;
      drv.rating = parseFloat((((drv.rating * (nextCount - 1)) + rating) / nextCount).toFixed(2));
      drv.ratingCount = nextCount;
    }
  }

  saveDatabase(db);
  res.json({ ok: true, ride });
});

app.post('/api/rides/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  const idx = db.activeRides.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'RIDE_NOT_FOUND' });
  const ride = db.activeRides[idx];
  if (!authorizeRideParticipant(req, ride, ['passenger', 'driver', 'admin'])) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  if (ride.status === 'RIDE_COMPLETED') {
    return res.status(409).json({
      error: 'ALREADY_COMPLETED',
      message: 'Completed rides cannot be cancelled.'
    });
  }

  const cancelledBy = req.auth!.role === 'driver' ? 'driver' : 'passenger';
  const reason = sanitizeText(req.body?.reason, 200) || `Cancelled by ${cancelledBy}`;

  ride.status = cancelledBy === 'driver' ? 'CANCELLED_BY_DRIVER' : 'CANCELLED_BY_PASSENGER';
  ride.cancelledReason = reason;

  db.rideHistory.unshift({ ...ride });
  db.activeRides.splice(idx, 1);
  saveDatabase(db);
  res.json({ ok: true, ride });
});

// ---------------------------------------------------------------------------
// Safety, SOS, Check-In & Support Routes
// ---------------------------------------------------------------------------
app.post('/api/safety/sos', requireAuth, sosRateLimiter, (req: AuthenticatedRequest, res) => {
  const user = req.user;
  const rideId = sanitizeText(req.body?.rideId, 40) || undefined;
  const ride = rideId ? db.activeRides.find((r) => r.id === rideId) : undefined;
  const lat = isValidCoord(req.body?.lat, req.body?.lng)
    ? req.body.lat
    : ride?.currentCarPos?.lat || ride?.pickup.lat || 12.9784;
  const lng = isValidCoord(req.body?.lat, req.body?.lng)
    ? req.body.lng
    : ride?.currentCarPos?.lng || ride?.pickup.lng || 77.6389;

  const event: SafetyEventRecord = {
    id: `EVT-SOS-${crypto.randomInt(100, 999)}`,
    rideId,
    passengerId: user?.id || ride?.passengerId,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    type: sanitizeText(req.body?.type, 40) as any || 'SOS_TRIGGERED',
    severity: req.body?.severity === 'WARNING' ? 'WARNING' : 'CRITICAL',
    status: 'ACTIVE',
    passengerName: user?.name || ride?.passengerName || 'GIRLY User',
    passengerPhone: user?.phone || ride?.passengerPhone || 'Verified User',
    location: {
      lat,
      lng,
      address: sanitizeText(req.body?.address, 200) || ride?.pickup.address || 'Active Transit Corridor, Bengaluru'
    },
    details: sanitizeText(req.body?.reason, 300) || 'Instant Emergency SOS activated.'
  };

  db.safetyEvents.unshift(event);
  saveDatabase(db);
  res.status(201).json({ ok: true, event });
});

app.post('/api/safety/events/:id/resolve', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'ADMIN_ONLY', message: 'Operations Admin required to resolve safety events.' });
  }
  const evt = db.safetyEvents.find((e) => e.id === req.params.id);
  if (!evt) return res.status(404).json({ error: 'NOT_FOUND' });

  evt.status = 'RESOLVED';
  evt.actionTaken =
    sanitizeText(req.body?.notes, 300) || 'Safety protocol confirmed with passenger and driver. Event resolved.';

  if (evt.rideId) {
    const active = db.activeRides.find((r) => r.id === evt.rideId);
    if (active && active.status === 'SAFETY_ESCALATION') {
      active.status = 'RIDE_IN_PROGRESS';
      active.anomalyDetected = false;
    }
  }
  saveDatabase(db);
  res.json({ ok: true, event: evt });
});

app.patch('/api/admin/safety-config', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'ADMIN_ONLY' });
  }
  if (typeof req.body?.isRealTimeMonitorActive === 'boolean') {
    db.safetyConfig.isRealTimeMonitorActive = req.body.isRealTimeMonitorActive;
  }
  if (typeof req.body?.maxDeviationMeters === 'number' && req.body.maxDeviationMeters >= 100 && req.body.maxDeviationMeters <= 5000) {
    db.safetyConfig.maxDeviationMeters = Math.round(req.body.maxDeviationMeters);
  }
  if (typeof req.body?.maxStopDurationSeconds === 'number' && req.body.maxStopDurationSeconds >= 30 && req.body.maxStopDurationSeconds <= 1800) {
    db.safetyConfig.maxStopDurationSeconds = Math.round(req.body.maxStopDurationSeconds);
  }
  saveDatabase(db);
  res.json({ ok: true, safetyConfig: db.safetyConfig });
});

app.post('/api/support/tickets', requireAuth, (req: AuthenticatedRequest, res) => {
  const subject = sanitizeText(req.body?.subject, 240);
  if (!subject) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Ticket subject/description is required.' });
  }
  const ticket: SupportTicketRecord = {
    id: `TCK-${crypto.randomInt(100, 999)}`,
    rideId: sanitizeText(req.body?.rideId, 40) || undefined,
    userId: req.user?.id || req.auth!.sub,
    userName: req.user?.name || 'GIRLY User',
    userRole: req.auth!.role,
    subject,
    category: ['Safety', 'Driver Behavior', 'Vehicle Quality', 'Fare Dispute', 'Lost Item'].includes(req.body?.category)
      ? req.body.category
      : 'Safety',
    priority: ['NORMAL', 'HIGH', 'URGENT'].includes(req.body?.priority) ? req.body.priority : 'NORMAL',
    status: 'OPEN',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  db.supportTickets.unshift(ticket);
  saveDatabase(db);
  res.status(201).json({ ok: true, ticket });
});

app.patch('/api/support/tickets/:id/resolve', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'ADMIN_ONLY' });
  }
  const ticket = db.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });
  ticket.status = 'RESOLVED';
  saveDatabase(db);
  res.json({ ok: true, ticket });
});

// ---------------------------------------------------------------------------
// Location Search Proxy (Curated Bengaluru + Safe OpenStreetMap Nominatim)
// ---------------------------------------------------------------------------
app.get('/api/locations/search', async (req, res) => {
  const q = sanitizeText(req.query?.q, 100);
  const lower = q.toLowerCase();

  const localMatches = lower
    ? CURATED_LOCATIONS.filter(
        (loc) => loc.name.toLowerCase().includes(lower) || loc.address.toLowerCase().includes(lower)
      )
    : CURATED_LOCATIONS;

  if (q.length < 3) {
    return res.json({ locations: localMatches, source: 'local' });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    // Hardcoded trusted OpenStreetMap Nominatim endpoint scoped to Bengaluru
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(q + ', Bengaluru, India')}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'GIRLY-Mobility-App/1.0' },
      signal: controller.signal
    });
    clearTimeout(timer);

    if (response.ok) {
      const results = (await response.json()) as Array<{ display_name: string; lat: string; lon: string }>;
      const mapped: LocationPoint[] = results
        .map((r) => ({
          name: r.display_name.split(',')[0].trim(),
          address: r.display_name,
          lat: parseFloat(r.lat),
          lng: parseFloat(r.lon),
          safetyScore: 84,
          isCommercialHub: true
        }))
        .filter((l) => isValidCoord(l.lat, l.lng));

      const combined = [...localMatches, ...mapped].slice(0, 8);
      return res.json({ locations: combined, source: 'nominatim+local' });
    }
  } catch {
    // Graceful offline / timeout fallback to curated Bengaluru database
  }

  res.json({ locations: localMatches, source: 'local-fallback' });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware OR Production Static Serving
// ---------------------------------------------------------------------------
async function startServer() {
  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        watch: disableHmr ? null : {}
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GIRLY server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.GIRLY_SKIP_AUTO_LISTEN !== 'true') {
  startServer();
}

export { app };
