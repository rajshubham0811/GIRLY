import React from 'react';
import { SaferPickupRecommendation, LocationPoint } from '../types';
import { ShieldAlert, ArrowRight, Check, MapPin, Footprints, Info } from 'lucide-react';
import { SAFER_PICKUP_IMG } from '../data/mockData';

interface SaferPickupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPickup: LocationPoint;
  recommendations: SaferPickupRecommendation[];
  selectedRecommendation: SaferPickupRecommendation | null;
  onSelectRecommendation: (rec: SaferPickupRecommendation) => void;
  onConfirmMove: (rec: SaferPickupRecommendation) => void;
  onContinueCurrent: () => void;
}

export const SaferPickupModal: React.FC<SaferPickupModalProps> = ({
  isOpen,
  onClose,
  currentPickup,
  recommendations,
  selectedRecommendation,
  onSelectRecommendation,
  onConfirmMove,
  onContinueCurrent
}) => {
  if (!isOpen) return null;

  const activeRec = selectedRecommendation || recommendations[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
        {/* Banner with generated photo */}
        <div className="relative h-36 bg-slate-900 overflow-hidden">
          <img
            src={SAFER_PICKUP_IMG}
            alt="Well lit transit hub"
            className="w-full h-full object-cover opacity-60"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
          
          <div className="absolute bottom-3 left-4 right-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                GIRLY Smart Safety Signal
              </p>
              <h2 className="text-base font-bold text-white leading-tight">
                For your safety, we recommend moving to a busier pickup location.
              </h2>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[68vh] overflow-y-auto">
          {/* Current Pickup alert notice */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-start gap-3">
            <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div className="text-xs">
              <span className="text-slate-500">Requested pickup:</span>{' '}
              <span className="font-semibold text-slate-800">{currentPickup.name}</span>
              <p className="text-slate-500 mt-0.5">
                This area may have lower pedestrian density or reduced visibility after dark.
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Nearby Busier / Recommended Pickup Areas
              </h3>
              <span className="text-[11px] text-slate-400">Within short walk</span>
            </div>

            <div className="space-y-2.5">
              {recommendations.slice(0, 3).map((rec) => {
                const isSelected = activeRec?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => onSelectRecommendation(rec)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {rec.name}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md font-medium">
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{rec.address}</p>

                        {/* Walking metrics */}
                        <div className="flex items-center gap-3 mt-2 text-xs text-slate-600">
                          <div className="flex items-center gap-1 font-medium text-sky-700">
                            <Footprints className="w-3.5 h-3.5" />
                            <span>{rec.walkMins} min walk ({rec.distanceMeters}m)</span>
                          </div>
                        </div>

                        {/* Reason & Signals */}
                        <div className="mt-2 text-[11px] bg-white/80 p-2 rounded-xl border border-slate-100 text-slate-600">
                          <span className="font-semibold text-slate-800">Why recommended: </span>
                          {rec.reason}
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {rec.safetySignals.map((signal, sIdx) => (
                              <span
                                key={sIdx}
                                className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
                              >
                                ✓ {signal}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Safety Disclaimer note per prompt rules */}
          <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <p>
              Recommendations indicate higher activity corridors, commercial lighting, or transit presence. GIRLY does not claim any location is unconditionally safe.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={() => {
              if (activeRec) onConfirmMove(activeRec);
            }}
            className="flex-1 py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-md shadow-sky-600/15 flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
          >
            <span>Move to Recommended Location</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={onContinueCurrent}
            className="py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium transition-colors"
          >
            Continue with Current Pickup
          </button>
        </div>
      </div>
    </div>
  );
};
