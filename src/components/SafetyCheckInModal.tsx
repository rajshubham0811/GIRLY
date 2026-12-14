import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, PhoneCall, Share2, Clock } from 'lucide-react';

interface SafetyCheckInModalProps {
  isOpen: boolean;
  reason: string;
  onSafe: () => void;
  onEmergency: () => void;
  onShare: () => void;
}

export const SafetyCheckInModal: React.FC<SafetyCheckInModalProps> = ({
  isOpen,
  reason,
  onSafe,
  onEmergency,
  onShare
}) => {
  const [secondsLeft, setSecondsLeft] = useState(60);
  const onEmergencyRef = useRef(onEmergency);
  const escalatedRef = useRef(false);

  useEffect(() => {
    onEmergencyRef.current = onEmergency;
  }, [onEmergency]);

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(60);
      escalatedRef.current = false;
      return;
    }
    setSecondsLeft(60);
    escalatedRef.current = false;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && secondsLeft === 0 && !escalatedRef.current) {
      escalatedRef.current = true;
      onEmergencyRef.current();
    }
  }, [isOpen, secondsLeft]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border-2 border-amber-400">
        <div className="bg-amber-500 text-slate-950 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-900 shrink-0">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold">GIRLY Safety Check-In</h3>
              <p className="text-xs text-amber-950 font-medium">Automatic Trip Telemetry Signal</p>
            </div>
          </div>
          <span className="font-mono text-xs font-black bg-slate-950 text-amber-300 px-2.5 py-1 rounded-xl flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {secondsLeft}s
          </span>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="space-y-1">
            <h4 className="text-xl font-bold text-slate-900">Are you okay?</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {reason || 'We noticed an unexpected route deviation or extended stop during your trip.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              onClick={onSafe}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>I'm Safe (Everything is fine)</span>
            </button>

            <button
              onClick={onShare}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Share My Live Location</span>
            </button>

            <button
              onClick={onEmergency}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs border border-rose-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
              <span>Contact Emergency Support</span>
            </button>
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-[10px] text-slate-500 font-medium">
            Auto-escalating to Emergency SOS in <strong>{secondsLeft}s</strong> if unanswered.
          </p>
        </div>
      </div>
    </div>
  );
};
