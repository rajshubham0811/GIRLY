import {
  PassengerProfile,
  DriverProfile,
  VehicleOption,
  LocationPoint,
  SaferPickupRecommendation,
  Ride,
  SafetyEvent
} from '../types';

import passengerAvatarImg from '../assets/images/girly_female_passenger_1790442114447.jpg';
import driverAvatarImg from '../assets/images/girly_driver_partner_1790442090883.jpg';
import heroSafetyImg from '../assets/images/girly_hero_safety_1790442054319.jpg';
import saferPickupImg from '../assets/images/girly_safer_pickup_1790442075549.jpg';

export const PASSENGER_AVATAR = passengerAvatarImg;
export const DRIVER_AVATAR_1 = driverAvatarImg;
export const HERO_SAFETY_IMG = heroSafetyImg;
export const SAFER_PICKUP_IMG = saferPickupImg;

export const INITIAL_PASSENGER: PassengerProfile = {
  id: 'pass_priya_01',
  name: 'Priya Sharma',
  phone: '+91 98450 12345',
  email: 'priya.sharma@example.com',
  avatar: PASSENGER_AVATAR,
  isVerified: true,
  emergencyContacts: [
    {
      id: 'emg_1',
      name: 'Sunita Sharma (Mother)',
      phone: '+91 98450 99881',
      relation: 'Mother',
      isPrimary: true
    },
    {
      id: 'emg_2',
      name: 'Ananya Verma (Sister)',
      phone: '+91 98765 43210',
      relation: 'Sister',
      isPrimary: false
    },
    {
      id: 'emg_3',
      name: 'Neha Kapoor (Flatmate)',
      phone: '+91 94480 55112',
      relation: 'Friend',
      isPrimary: false
    }
  ],
  savedLocations: [
    {
      id: 'saved_home',
      label: 'Home',
      address: 'Prestige Ozone, Whitefield Main Rd, Bengaluru',
      lat: 12.9698,
      lng: 77.7499
    },
    {
      id: 'saved_work',
      label: 'Office',
      address: 'RMZ Ecoworld, Outer Ring Road, Bellandur, Bengaluru',
      lat: 12.9237,
      lng: 77.6841
    },
    {
      id: 'saved_metro',
      label: 'Metro Station',
      address: 'Indiranagar Metro Station, 100ft Road, Bengaluru',
      lat: 12.9784,
      lng: 77.6389
    }
  ]
};

export const INITIAL_DRIVERS: DriverProfile[] = [
  {
    id: 'drv_kavitha_01',
    name: 'Kavitha Murthy',
    phone: '+91 97412 88291',
    email: 'kavitha.m@girlyrides.in',
    avatar: DRIVER_AVATAR_1,
    rating: 4.96,
    totalTrips: 1840,
    status: 'ACTIVE',
    isOnline: true,
    vehicle: {
      makeModel: 'Tata Nexon EV Max',
      plateNumber: 'KA 03 EV 4821',
      color: 'Teal & Pearl White',
      category: 'ev'
    },
    currentLocation: {
      lat: 12.9745,
      lng: 77.6342,
      heading: 45
    },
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
    totalTrips: 1210,
    status: 'ACTIVE',
    isOnline: true,
    vehicle: {
      makeModel: 'Maruti Suzuki WagonR Pink Auto/Cab',
      plateNumber: 'KA 01 AH 7291',
      color: 'Silky Silver',
      category: 'mini'
    },
    currentLocation: {
      lat: 12.9798,
      lng: 77.6415,
      heading: 120
    },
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
    totalTrips: 2650,
    status: 'ACTIVE',
    isOnline: true,
    vehicle: {
      makeModel: 'Bajaj RE Pink Electric Auto',
      plateNumber: 'KA 05 AB 1091',
      color: 'Magenta & Gold Safety Band',
      category: 'auto'
    },
    currentLocation: {
      lat: 12.9712,
      lng: 77.6321,
      heading: 90
    },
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
    totalTrips: 940,
    status: 'ACTIVE',
    isOnline: true,
    vehicle: {
      makeModel: 'Honda City Prime Comfort',
      plateNumber: 'KA 04 MM 5502',
      color: 'Pearl White',
      category: 'sedan'
    },
    currentLocation: {
      lat: 12.9812,
      lng: 77.6498,
      heading: 270
    },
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

export const VEHICLE_OPTIONS: VehicleOption[] = [
  {
    id: 'auto',
    name: 'Pink Auto',
    tagline: 'Quick, breezy & budget-friendly electric auto',
    capacity: 3,
    baseFare: 35,
    perKm: 15,
    etaMins: 3,
    availableDriversCount: 4,
    icon: '🛺'
  },
  {
    id: 'mini',
    name: 'GIRLY Mini',
    tagline: 'Comfy AC hatchback for everyday city runs',
    capacity: 4,
    baseFare: 65,
    perKm: 18,
    etaMins: 4,
    availableDriversCount: 6,
    icon: '🚗'
  },
  {
    id: 'ev',
    name: 'GIRLY Green EV',
    tagline: 'Zero-emission quiet luxury electric cab',
    capacity: 4,
    baseFare: 85,
    perKm: 21,
    etaMins: 5,
    availableDriversCount: 5,
    icon: '⚡'
  },
  {
    id: 'sedan',
    name: 'GIRLY Prime Sedan',
    tagline: 'Spacious premium sedan with verified senior partner',
    capacity: 4,
    baseFare: 110,
    perKm: 24,
    etaMins: 7,
    availableDriversCount: 3,
    icon: '🚘'
  }
];

export const POPULAR_LOCATIONS: LocationPoint[] = [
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
  }
];

export const SAFER_PICKUP_CATALOG: SaferPickupRecommendation[] = [
  {
    id: 'safe_metro_1',
    name: 'Indiranagar Metro Station (Gate 2)',
    address: 'CMH Road / 100ft Road Junction, Well-lit Entry Gate',
    lat: 12.9784,
    lng: 77.6389,
    distanceMeters: 140,
    walkMins: 2,
    reason: 'Bright LED lighting, 24/7 CISF security & high pedestrian movement.',
    safetySignals: ['CCTV Surveillance', '24/7 Security Booth', 'Transit Police Post', 'Well-Lit Main Road'],
    type: 'metro'
  },
  {
    id: 'safe_police_1',
    name: 'Bangalore City Police Assistance Kiosk',
    address: '12th Main & 100ft Rd Corner, 24x7 Pink Booth',
    lat: 12.9762,
    lng: 77.6402,
    distanceMeters: 220,
    walkMins: 3,
    reason: 'Staffed Pink Hoysala police booth with direct SOS line and emergency beacon.',
    safetySignals: ['Active Women Assistance Cell', 'Pink Hoysala Patrol', 'Emergency Beacon'],
    type: 'police_kiosk'
  },
  {
    id: 'safe_petrol_1',
    name: 'Indian Oil 24x7 Fuel Station & Convenience Store',
    address: 'Old Airport Road, Open & Staffed 24/7',
    lat: 12.9642,
    lng: 77.6310,
    distanceMeters: 310,
    walkMins: 4,
    reason: 'High activity, continuous vehicular flow, bright floodlights and open kiosk.',
    safetySignals: ['24/7 Staffed', 'Continuous CCTV', 'High Visibility Area'],
    type: 'petrol_pump'
  },
  {
    id: 'safe_mall_1',
    name: '1MG Lido Mall - Main Dropoff Concourse',
    address: 'Trinity Circle, MG Road Entry Gate',
    lat: 12.9734,
    lng: 77.6198,
    distanceMeters: 280,
    walkMins: 3,
    reason: 'Designated passenger waiting bay with private security and monitored taxi lane.',
    safetySignals: ['Dedicated Waiting Bay', 'Private Security', 'Wide Dual-Carriageway'],
    type: 'commercial_hub'
  }
];

export const INITIAL_RIDE_HISTORY: Ride[] = [
  {
    id: 'RIDE-GIRLY-8921',
    passengerId: 'pass_priya_01',
    passengerName: 'Priya Sharma',
    passengerPhone: '+91 98450 12345',
    driverId: 'drv_kavitha_01',
    driverName: 'Kavitha Murthy',
    driverPhone: '+91 97412 88291',
    driverAvatar: DRIVER_AVATAR_1,
    driverRating: 4.96,
    vehicleModel: 'Tata Nexon EV Max',
    vehicleNumber: 'KA 03 EV 4821',
    vehicleColor: 'Teal & White',
    vehicleCategory: 'ev',
    pickup: {
      name: 'Indiranagar Metro (Gate 2)',
      address: '100ft Road, Bengaluru',
      lat: 12.9784,
      lng: 77.6389
    },
    destination: {
      name: 'RMZ Ecoworld',
      address: 'Bellandur Outer Ring Road, Bengaluru',
      lat: 12.9237,
      lng: 77.6841
    },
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
    driverAvatar: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&q=80&w=400',
    driverRating: 4.98,
    vehicleModel: 'Bajaj RE Pink Electric Auto',
    vehicleNumber: 'KA 05 AB 1091',
    vehicleColor: 'Magenta & Gold',
    vehicleCategory: 'auto',
    pickup: {
      name: 'Koramangala 4th Block',
      address: '80ft Road, Bengaluru',
      lat: 12.9345,
      lng: 77.6265
    },
    destination: {
      name: 'HSR BDA Complex',
      address: 'Sector 6, HSR Layout, Bengaluru',
      lat: 12.9116,
      lng: 77.6389
    },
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
    paymentMethod: 'UPI',
    paymentStatus: 'PAID',
    rating: 5,
    feedback: 'Super fast and punctual driver! Loved the pink safety auto.'
  }
];

export const INITIAL_SAFETY_EVENTS: SafetyEvent[] = [
  {
    id: 'EVT-SOS-901',
    rideId: 'RIDE-GIRLY-8921',
    timestamp: '2 days ago, 11:20 PM',
    type: 'SAFETY_CHECKIN',
    severity: 'WARNING',
    status: 'RESOLVED',
    passengerName: 'Ananya Rao',
    passengerPhone: '+91 98721 00922',
    location: {
      lat: 12.9351,
      lng: 77.6241,
      address: 'Koramangala Inner Ring Road Flyover'
    },
    details: 'Vehicle stopped for 3.8 mins at traffic signal bottleneck. Automated safety check-in prompt answered: "I am safe - traffic jam".',
    actionTaken: 'Operator verified vehicle resumed normal GPS track within 1.5 mins.'
  }
];
