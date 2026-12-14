export type UserRole = 'passenger' | 'driver' | 'admin';

export type DriverVerificationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'RESUBMISSION_REQUIRED'
  | 'REJECTED'
  | 'VERIFIED'
  | 'ACTIVE';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  genderVerified: boolean;
  isVerified: boolean;
  phoneVerified?: boolean;
  avatar: string;
  driverId?: string;
}

export interface LocationPoint {
  name: string;
  address: string;
  lat: number;
  lng: number;
  safetyScore?: number; // 0 - 100
  isCommercialHub?: boolean;
}

export interface SaferPickupRecommendation {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  walkMins: number;
  reason: string;
  safetySignals: string[];
  type: 'metro' | 'police_kiosk' | 'commercial_hub' | 'petrol_pump' | 'hospital';
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
  isPrimary: boolean;
}

export interface PassengerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatar: string;
  isVerified: boolean;
  genderVerified?: boolean;
  emergencyContacts: EmergencyContact[];
  savedLocations: {
    id: string;
    label: string;
    address: string;
    lat: number;
    lng: number;
  }[];
}

export interface DriverProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  avatar: string;
  rating: number;
  totalTrips: number;
  status: DriverVerificationStatus;
  verificationNotes?: string;
  isOnline: boolean;
  genderVerified?: boolean;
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
    aadhaarVerified: boolean;
    policeClearanceCert: boolean;
  };
  todayEarnings: number;
  joinedDate: string;
}

export interface DriverPayoutRecord {
  id: string;
  driverId: string;
  amount: number;
  upiId: string;
  status: 'PROCESSED' | 'PENDING';
  createdAt: string;
}

export type RideStatus =
  | 'REQUESTED'
  | 'SEARCHING_DRIVER'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_EN_ROUTE'
  | 'DRIVER_ARRIVED'
  | 'RIDE_STARTED'
  | 'RIDE_IN_PROGRESS'
  | 'RIDE_COMPLETED'
  | 'CANCELLED_BY_PASSENGER'
  | 'CANCELLED_BY_DRIVER'
  | 'SAFETY_ESCALATION';

export interface VehicleOption {
  id: 'auto' | 'mini' | 'sedan' | 'ev';
  name: string;
  tagline: string;
  capacity: number;
  baseFare: number;
  perKm: number;
  etaMins: number;
  availableDriversCount: number;
  icon: string;
}

export interface Ride {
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
  status: RideStatus;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  cancelledReason?: string;
  driverEtaMins?: number;
  currentCarPos?: { lat: number; lng: number };
  rejectedDriverIds?: string[];
  assignedAtMs?: number;
  paymentMethod: 'UPI' | 'CARD' | 'CASH' | 'WALLET';
  paymentStatus: 'PENDING' | 'PAID' | 'REFUNDED';
  rating?: number;
  feedback?: string;
  anomalyDetected?: boolean;
  anomalyReason?: string;
}

export interface PaymentTransaction {
  id: string;
  rideId: string;
  passengerId: string;
  amount: number;
  method: 'UPI' | 'CARD' | 'CASH' | 'WALLET';
  type: 'CHARGE' | 'REFUND';
  status: 'SUCCESS' | 'REFUNDED' | 'FAILED';
  referenceId: string;
  createdAt: string;
}

export interface SafetyEvent {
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

export interface SupportTicket {
  id: string;
  rideId?: string;
  userId?: string;
  userName: string;
  userRole: UserRole;
  subject: string;
  category: 'Safety' | 'Driver Behavior' | 'Vehicle Quality' | 'Fare Dispute' | 'Lost Item';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}
