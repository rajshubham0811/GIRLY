import React, { useState, useEffect, useRef } from 'react';
import { LocationPoint, SaferPickupRecommendation, DriverProfile, Ride } from '../types';
import { Shield, Navigation, AlertTriangle, CheckCircle2, MapPin, ZoomIn, ZoomOut, Compass } from 'lucide-react';

interface MapCanvasProps {
  pickup: LocationPoint | null;
  destination: LocationPoint | null;
  saferRecommendations?: SaferPickupRecommendation[];
  selectedSaferPickup?: SaferPickupRecommendation | null;
  onSelectSaferPickup?: (rec: SaferPickupRecommendation) => void;
  activeRide: Ride | null;
  drivers: DriverProfile[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
  showAnomalyPrompt?: boolean;
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  pickup,
  destination,
  saferRecommendations = [],
  selectedSaferPickup,
  onSelectSaferPickup,
  activeRide,
  drivers,
  onMapClick,
  heightClass = 'h-[360px] md:h-[440px]',
  showAnomalyPrompt = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [carProgress, setCarProgress] = useState<number>(0.15); // 0 to 1 along trip
  const [hoveredDriverId, setHoveredDriverId] = useState<string | null>(null);

  // Animate car along route when in progress or en-route
  useEffect(() => {
    if (!activeRide) {
      setCarProgress(0.15);
      return;
    }

    if (activeRide.status === 'DRIVER_EN_ROUTE') {
      const interval = setInterval(() => {
        setCarProgress((prev) => (prev < 0.45 ? prev + 0.04 : 0.45));
      }, 1000);
      return () => clearInterval(interval);
    }

    if (activeRide.status === 'DRIVER_ARRIVED') {
      setCarProgress(0.5);
    }

    if (activeRide.status === 'RIDE_IN_PROGRESS' || activeRide.status === 'SAFETY_ESCALATION') {
      const interval = setInterval(() => {
        setCarProgress((prev) => {
          if (prev >= 0.96) {
            return 0.96;
          }
          return prev + 0.03;
        });
      }, 1200);
      return () => clearInterval(interval);
    }
  }, [activeRide?.status]);

  // Center coordinate reference: Bangalore central corridor (12.975, 77.635)
  const centerLat = pickup?.lat || 12.9756;
  const centerLng = pickup?.lng || 77.6350;

  // Convert lat/lng to percentage in SVG viewBox [0..1000, 0..700]
  const projectToMap = (lat: number, lng: number) => {
    const latSpan = 0.08;
    const lngSpan = 0.10;
    const x = ((lng - (centerLng - lngSpan / 2)) / lngSpan) * 1000;
    const y = (((centerLat + latSpan / 2) - lat) / latSpan) * 700;
    return {
      x: Math.max(40, Math.min(960, x)),
      y: Math.max(40, Math.min(660, y))
    };
  };

  const pickupCoord = pickup ? projectToMap(pickup.lat, pickup.lng) : { x: 420, y: 360 };
  const destCoord = destination ? projectToMap(destination.lat, destination.lng) : { x: 780, y: 220 };

  // Calculate vehicle interpolated coordinate using live GPS telemetry coordinates if active
  const currentVehiclePos = activeRide?.currentCarPos
    ? projectToMap(activeRide.currentCarPos.lat, activeRide.currentCarPos.lng)
    : {
        x: pickupCoord.x + (destCoord.x - pickupCoord.x) * carProgress,
        y: pickupCoord.y + (destCoord.y - pickupCoord.y) * carProgress
      };

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${heightClass} bg-slate-900 rounded-2xl overflow-hidden select-none border border-slate-800 shadow-inner`}
    >
      {/* Map vector layer */}
      <svg
        ref={svgRef}
        className="w-full h-full object-cover transition-transform duration-300"
        viewBox="0 0 1000 700"
        style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
        onClick={(e) => {
          if (!onMapClick || !svgRef.current) return;
          const svg = svgRef.current;
          const ctm = svg.getScreenCTM();
          if (ctm) {
            const pt = svg.createSVGPoint();
            pt.x = e.clientX;
            pt.y = e.clientY;
            const svgPt = pt.matrixTransform(ctm.inverse());
            const clickedLng = centerLng - 0.10 / 2 + (svgPt.x / 1000) * 0.10;
            const clickedLat = centerLat + 0.08 / 2 - (svgPt.y / 700) * 0.08;
            onMapClick({ lat: clickedLat, lng: clickedLng });
            return;
          }
          if (!containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          const clickX = (e.clientX - rect.left) / rect.width;
          const clickY = (e.clientY - rect.top) / rect.height;
          const clickedLat = centerLat + (0.5 - clickY) * 0.08;
          const clickedLng = centerLng + (clickX - 0.5) * 0.10;
          onMapClick({ lat: clickedLat, lng: clickedLng });
        }}
      >
        <defs>
          <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>

          <radialGradient id="driverRadarGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#f43f5e" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="discoverySweepGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>

          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>

          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
          </pattern>
        </defs>

        {/* Base dark city map styling */}
        <rect width="1000" height="700" fill="#0f172a" />
        <rect width="1000" height="700" fill="url(#grid)" />

        {/* Parks & green water zones */}
        <path
          d="M 50 180 Q 180 120 280 200 T 420 180 L 400 320 Q 240 380 80 280 Z"
          fill="#064e3b"
          opacity="0.25"
        />
        <path
          d="M 680 420 Q 820 400 920 510 L 890 620 Q 750 630 640 540 Z"
          fill="#064e3b"
          opacity="0.2"
        />
        <path
          d="M 820 100 Q 900 130 960 210 L 920 280 Q 820 220 790 140 Z"
          fill="#0c4a6e"
          opacity="0.3"
        />

        {/* City Road Network */}
        {/* Ring road & Expressways */}
        <path
          d="M 30 500 Q 300 480 600 520 T 980 470"
          stroke="#334155"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M 120 40 Q 240 250 360 440 T 520 680"
          stroke="#334155"
          strokeWidth="12"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M 720 30 Q 640 280 680 460 T 800 680"
          stroke="#334155"
          strokeWidth="12"
          fill="none"
          strokeLinecap="round"
        />

        {/* Secondary arterial streets */}
        <path d="M 0 240 L 1000 280" stroke="#1e293b" strokeWidth="6" fill="none" />
        <path d="M 0 380 L 1000 360" stroke="#1e293b" strokeWidth="6" fill="none" />
        <path d="M 400 0 L 450 700" stroke="#1e293b" strokeWidth="6" fill="none" />
        <path d="M 220 0 L 260 700" stroke="#1e293b" strokeWidth="5" fill="none" />
        <path d="M 850 0 L 820 700" stroke="#1e293b" strokeWidth="5" fill="none" />

        {/* Metro Viaduct Corridor with distinct dashed line */}
        <path
          d="M 60 290 Q 420 310 920 260"
          stroke="#475569"
          strokeWidth="4"
          strokeDasharray="8 6"
          fill="none"
        />

        {/* Active Ride Route line */}
        {destination && (
          <>
            {/* Route glow halo */}
            <path
              d={`M ${pickupCoord.x} ${pickupCoord.y} Q ${(pickupCoord.x + destCoord.x) / 2 + 30} ${(pickupCoord.y + destCoord.y) / 2 - 40} ${destCoord.x} ${destCoord.y}`}
              stroke="#fb7185"
              strokeWidth="8"
              strokeOpacity="0.4"
              fill="none"
              strokeLinecap="round"
            />
            {/* Core gradient route */}
            <path
              d={`M ${pickupCoord.x} ${pickupCoord.y} Q ${(pickupCoord.x + destCoord.x) / 2 + 30} ${(pickupCoord.y + destCoord.y) / 2 - 40} ${destCoord.x} ${destCoord.y}`}
              stroke="url(#routeGradient)"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Ambient Live Driver Discovery Radar centered on Pickup */}
        {pickup && (!activeRide || activeRide.status === 'SEARCHING_DRIVER') && (
          <g transform={`translate(${pickupCoord.x}, ${pickupCoord.y})`} className="pointer-events-none">
            <circle r="95" fill="none" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.16" strokeDasharray="4 6" />
            <circle r="180" fill="none" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.12" strokeDasharray="4 6" />
            <circle r="265" fill="none" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.09" strokeDasharray="5 7" />

            {/* Smooth concentric radar discovery ripple */}
            <circle
              r="260"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.5"
              className="animate-discovery-wave"
            />
            <circle
              r="260"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.25"
              className="animate-discovery-wave"
              style={{ animationDelay: '1.9s' }}
            />

            {/* Subtle rotating sweep beam */}
            <g className="animate-radar-sweep">
              <path
                d="M 0 0 L 260 0 A 260 260 0 0 1 183.8 183.8 Z"
                fill="url(#discoverySweepGradient)"
              />
              <line x1="0" y1="0" x2="260" y2="0" stroke="#fb7185" strokeOpacity="0.28" strokeWidth="1.2" />
            </g>
          </g>
        )}

        {/* Nearby Verified Female Driver Markers with Smooth Pulsing Radar Beacons */}
        {drivers.map((drv, idx) => {
          if (!drv.isOnline || drv.status !== 'ACTIVE') return null;
          const pos = projectToMap(drv.currentLocation.lat, drv.currentLocation.lng);
          const isAssigned = activeRide?.driverId === drv.id;

          // If assigned and in active ride, hide this static marker because the animated vehicle is shown
          if (isAssigned && activeRide && ['DRIVER_EN_ROUTE', 'RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status)) {
            return null;
          }

          const isHovered = hoveredDriverId === drv.id;
          const baseDelay = (idx % 5) * 0.48;

          return (
            <g
              key={drv.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredDriverId(drv.id)}
              onMouseLeave={() => setHoveredDriverId((prev) => (prev === drv.id ? null : prev))}
              onClick={(e) => {
                e.stopPropagation();
                setHoveredDriverId((prev) => (prev === drv.id ? null : drv.id));
              }}
            >
              {/* Soft radial glow */}
              <circle r="24" fill="url(#driverRadarGlow)" className="pointer-events-none" />

              {/* Dual staggered radar pulse rings */}
              <circle
                r="12"
                fill="none"
                stroke="#fb7185"
                strokeWidth="1.75"
                className="animate-driver-radar pointer-events-none"
                style={{ animationDelay: `${baseDelay}s` }}
              />
              <circle
                r="12"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.25"
                className="animate-driver-radar pointer-events-none"
                style={{ animationDelay: `${baseDelay + 1.4}s` }}
              />

              {/* Verified Female Driver Core Badge */}
              <circle
                r={isHovered ? '13' : '11'}
                fill="#0f172a"
                stroke={isHovered ? '#fda4af' : '#f43f5e'}
                strokeWidth={isHovered ? '2.5' : '2'}
              />
              <text
                x="0"
                y="3.8"
                textAnchor="middle"
                fontSize="10.5"
                fill="#ffffff"
                fontWeight="bold"
                className="pointer-events-none"
              >
                {drv.vehicle.category === 'auto' ? '🛺' : '🚗'}
              </text>

              {/* Verified active indicator */}
              <circle
                cx="8.5"
                cy="-8.5"
                r="3.5"
                fill="#10b981"
                stroke="#0f172a"
                strokeWidth="1.2"
                className="pointer-events-none"
              />

              {/* Inspect tooltip on hover or tap */}
              {isHovered && (
                <g transform="translate(0, -24)" className="pointer-events-none">
                  <rect
                    x="-76"
                    y="-20"
                    width="152"
                    height="22"
                    rx="6"
                    fill="#0f172a"
                    fillOpacity="0.95"
                    stroke="#fb7185"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="-6"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#f8fafc"
                    fontWeight="600"
                  >
                    {`${drv.name.split(' ')[0]} · ${drv.vehicle.category.toUpperCase()} · ${drv.rating.toFixed(1)}★`}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Safer Pickup Recommended Spots (Special Girly Safety Badges) */}
        {saferRecommendations.map((rec) => {
          const recPos = projectToMap(rec.lat, rec.lng);
          const isSelected = selectedSaferPickup?.id === rec.id;

          return (
            <g
              key={rec.id}
              transform={`translate(${recPos.x}, ${recPos.y})`}
              className="cursor-pointer group"
              onClick={() => onSelectSaferPickup?.(rec)}
            >
              {/* Highlight beacon */}
              <circle
                r={isSelected ? '22' : '16'}
                fill="#38bdf8"
                fillOpacity={isSelected ? '0.35' : '0.15'}
                className={isSelected ? 'animate-radar' : ''}
              />
              <circle
                r="12"
                fill={isSelected ? '#0284c7' : '#0369a1'}
                stroke="#bae6fd"
                strokeWidth={isSelected ? '2.5' : '1.5'}
              />
              {/* Shield Icon */}
              <text x="0" y="4" textAnchor="middle" fontSize="11" fill="#ffffff">
                🛡️
              </text>

              {/* Tooltip Label */}
              <g transform="translate(0, -22)">
                <rect
                  x="-75"
                  y="-18"
                  width="150"
                  height="22"
                  rx="6"
                  fill="#0f172a"
                  fillOpacity="0.92"
                  stroke={isSelected ? '#38bdf8' : '#334155'}
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="-4"
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#e2e8f0"
                  fontWeight="600"
                >
                  {rec.name.length > 20 ? rec.name.slice(0, 19) + '…' : rec.name}
                </text>
              </g>
            </g>
          );
        })}

        {/* Pickup Pin */}
        {pickup && (
          <g transform={`translate(${pickupCoord.x}, ${pickupCoord.y})`}>
            {/* Pulse wave */}
            <circle r="22" fill="#f43f5e" fillOpacity="0.25" className="animate-ping" />
            <circle r="14" fill="#e11d48" stroke="#ffffff" strokeWidth="2.5" />
            <circle r="5" fill="#ffffff" />
            {/* Label */}
            <g transform="translate(0, -24)">
              <rect
                x="-65"
                y="-18"
                width="130"
                height="22"
                rx="6"
                fill="#e11d48"
                stroke="#fda4af"
                strokeWidth="1"
              />
              <text x="0" y="-4" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="bold">
                PICKUP POINT
              </text>
            </g>
          </g>
        )}

        {/* Destination Pin */}
        {destination && (
          <g transform={`translate(${destCoord.x}, ${destCoord.y})`}>
            <circle r="18" fill="#10b981" fillOpacity="0.25" />
            <circle r="13" fill="#059669" stroke="#ffffff" strokeWidth="2.5" />
            <circle r="4" fill="#ffffff" />
            {/* Label */}
            <g transform="translate(0, -24)">
              <rect
                x="-65"
                y="-18"
                width="130"
                height="22"
                rx="6"
                fill="#059669"
                stroke="#6ee7b7"
                strokeWidth="1"
              />
              <text x="0" y="-4" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="bold">
                DESTINATION
              </text>
            </g>
          </g>
        )}

        {/* Active Animated Driver Car when assigned / moving */}
        {activeRide && ['DRIVER_EN_ROUTE', 'DRIVER_ARRIVED', 'RIDE_IN_PROGRESS', 'SAFETY_ESCALATION'].includes(activeRide.status) && (
          <g
            transform={`translate(${currentVehiclePos.x}, ${currentVehiclePos.y})`}
            className="transition-all duration-700 ease-out"
          >
            {/* Halo */}
            <circle
              r="20"
              fill={activeRide.status === 'SAFETY_ESCALATION' ? '#ef4444' : '#ec4899'}
              fillOpacity="0.3"
              className="animate-pulse"
            />
            {/* Vehicle Base */}
            <rect
              x="-16"
              y="-12"
              width="32"
              height="24"
              rx="6"
              fill={activeRide.status === 'SAFETY_ESCALATION' ? '#b91c1c' : '#be185d'}
              stroke={activeRide.status === 'SAFETY_ESCALATION' ? '#fca5a5' : '#fbcfe8'}
              strokeWidth="2"
            />
            <text x="0" y="4" textAnchor="middle" fontSize="13">
              {activeRide.vehicleCategory === 'auto' ? '🛺' : '🚘'}
            </text>
            {/* Driver Tag */}
            <g transform="translate(0, 24)">
              <rect
                x="-60"
                y="0"
                width="120"
                height="18"
                rx="5"
                fill="#0f172a"
                fillOpacity="0.95"
                stroke={activeRide.status === 'SAFETY_ESCALATION' ? '#ef4444' : '#ec4899'}
                strokeWidth="1"
              />
              <text
                x="0"
                y="12"
                textAnchor="middle"
                fontSize="9"
                fill={activeRide.status === 'SAFETY_ESCALATION' ? '#fca5a5' : '#fbcfe8'}
                fontWeight="bold"
              >
                {activeRide.status === 'SAFETY_ESCALATION'
                  ? '⚠️ ESCALATION'
                  : `${activeRide.driverName?.split(' ')[0]} (Verified)`}
              </text>
            </g>
          </g>
        )}
      </svg>

      {/* Floating Map Controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-1.5 z-10">
        <button
          onClick={() => setZoomLevel((z) => Math.min(z + 0.2, 1.8))}
          className="w-8 h-8 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition-colors shadow-sm"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoomLevel((z) => Math.max(z - 0.2, 0.8))}
          className="w-8 h-8 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition-colors shadow-sm"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoomLevel(1)}
          className="w-8 h-8 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition-colors shadow-sm"
          title="Reset View"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-[11px] text-slate-300 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
          <span>Verified Female Drivers</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block"></span>
          <span>Safer/Busier Pickup Zones</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
          <span>Destination</span>
        </div>
      </div>
    </div>
  );
};
