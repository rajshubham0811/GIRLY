import React, { useState } from 'react';
import { Ride } from '../types';
import { calculateFare } from '../services/locationService';
import {
  Star,
  CheckCircle,
  QrCode,
  CreditCard,
  ShieldCheck,
  Download,
  AlertTriangle,
  Wallet,
  Banknote
} from 'lucide-react';

interface TripReceiptModalProps {
  isOpen: boolean;
  ride: Ride | null;
  onPay: (rideId: string, method: 'UPI' | 'CARD' | 'CASH' | 'WALLET', simulateFailure?: boolean) => Promise<void>;
  onRate: (rideId: string, rating: number, feedback: string) => Promise<void>;
  onClose: () => void;
}

export const TripReceiptModal: React.FC<TripReceiptModalProps> = ({
  isOpen,
  ride,
  onPay,
  onRate,
  onClose
}) => {
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'CASH' | 'WALLET'>('UPI');
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Polite female driver', 'Safe & smooth ride']);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [invoiceDownloaded, setInvoiceDownloaded] = useState<boolean>(false);

  // Guard placed strictly AFTER all React hooks
  if (!isOpen || !ride) return null;

  const availableTags = [
    'Polite female driver',
    'Safe & smooth ride',
    'Clean & fresh cab',
    'Verified Trip PIN smoothly',
    'Followed safer pickup point',
    'Felt 100% secure'
  ];

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleProcessPayment = async (simulateFailure = false) => {
    setIsProcessingPayment(true);
    setPaymentError(null);
    try {
      await onPay(ride.id, paymentMethod, simulateFailure);
    } catch (err: any) {
      setPaymentError(err?.message || 'Payment settlement failed. Please retry or switch method.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleSubmitRatingAndClose = async () => {
    const combinedFeedback = [...selectedTags, feedbackText.trim()].filter(Boolean).join(' · ');
    await onRate(ride.id, selectedRating, combinedFeedback);
    onClose();
  };

  const fareBreakdown = calculateFare(ride.vehicleCategory, ride.distanceKm);

  const handleDownloadInvoice = () => {
    const receiptText = [
      '============================================',
      'GIRLY WOMEN-ONLY MOBILITY — TAX INVOICE',
      '============================================',
      `Ride ID:        ${ride.id}`,
      `Date/Time:      ${ride.completedAt || ride.createdAt}`,
      `Passenger:      ${ride.passengerName}`,
      `Driver Partner: ${ride.driverName || 'Verified Partner'} (${ride.vehicleNumber || ''})`,
      `Pickup:         ${ride.pickup.name}`,
      `Destination:    ${ride.destination.name}`,
      `Distance:       ${ride.distanceKm} km (~${ride.durationMins} mins)`,
      '--------------------------------------------',
      `Base Fare:      INR ${fareBreakdown.baseFare}`,
      `Distance Fare:  INR ${fareBreakdown.distanceFare}`,
      `Safety Fund:    INR ${fareBreakdown.safetyFund}`,
      `GST (5%):       INR ${fareBreakdown.gst}`,
      `TOTAL FARE:     INR ${ride.fare}`,
      `Payment:        ${ride.paymentMethod} (${ride.paymentStatus})`,
      '============================================',
      '24/7 Women Safety Helpline: 1800-419-GIRL'
    ].join('\n');

    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIRLY-Invoice-${ride.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setInvoiceDownloaded(true);
    setTimeout(() => setInvoiceDownloaded(false), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-emerald-600 text-white p-4 text-center shrink-0">
          <div className="w-12 h-12 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-2">
            <CheckCircle className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-lg font-bold">Ride Completed Safely</h2>
          <p className="text-xs text-emerald-100">
            Thank you for riding with GIRLY • {ride.completedAt || 'Just now'}
          </p>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Fare Summary & Invoice Card */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Payable Fare
              </span>
              <span className="text-2xl font-black text-slate-900 tabular-nums font-mono">
                ₹{ride.fare}
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Base Fare ({ride.vehicleCategory.toUpperCase()})</span>
                <span className="tabular-nums">₹{fareBreakdown.baseFare}</span>
              </div>
              <div className="flex justify-between">
                <span>Distance Fare ({ride.distanceKm} km)</span>
                <span className="tabular-nums">₹{fareBreakdown.distanceFare}</span>
              </div>
              <div className="flex justify-between text-rose-600 font-medium">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>24x7 Women Safety & SOS Fund</span>
                </span>
                <span className="tabular-nums">₹{fareBreakdown.safetyFund}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Goods & Service Tax (GST 5%)</span>
                <span className="tabular-nums">₹{fareBreakdown.gst}</span>
              </div>
            </div>
          </div>

          {/* Payment Section */}
          {ride.paymentStatus !== 'PAID' ? (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Payment Method
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('UPI')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    paymentMethod === 'UPI'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="w-4 h-4 text-emerald-600" />
                  <span>UPI / QR / GPay</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('CARD')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    paymentMethod === 'CARD'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  <span>Card / NetBanking</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('WALLET')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    paymentMethod === 'WALLET'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Wallet className="w-4 h-4 text-rose-600" />
                  <span>GIRLY Wallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    paymentMethod === 'CASH'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-emerald-700" />
                  <span>Cash to Driver</span>
                </button>
              </div>

              {paymentError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{paymentError}</span>
                </div>
              )}

              {paymentMethod === 'UPI' && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
                  <p className="text-[11px] text-slate-500">
                    Fast instant UPI settlement via Google Pay / PhonePe / Paytm:
                  </p>
                  <div className="w-24 h-24 mx-auto bg-white p-2 rounded-xl border border-slate-200 shadow-inner flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full text-slate-800">
                      <rect width="100" height="100" fill="#ffffff" />
                      <rect x="10" y="10" width="25" height="25" fill="#0f172a" />
                      <rect x="15" y="15" width="15" height="15" fill="#ffffff" />
                      <rect x="65" y="10" width="25" height="25" fill="#0f172a" />
                      <rect x="70" y="15" width="15" height="15" fill="#ffffff" />
                      <rect x="10" y="65" width="25" height="25" fill="#0f172a" />
                      <rect x="15" y="70" width="15" height="15" fill="#ffffff" />
                      <rect x="45" y="45" width="15" height="15" fill="#ec4899" />
                      <rect x="40" y="15" width="10" height="20" fill="#0f172a" />
                      <rect x="15" y="45" width="20" height="10" fill="#0f172a" />
                      <rect x="45" y="70" width="20" height="15" fill="#0f172a" />
                      <rect x="70" y="45" width="15" height="20" fill="#0f172a" />
                    </svg>
                  </div>
                  <p className="font-mono text-xs font-semibold text-slate-700">
                    girlyrides.safety@icici
                  </p>
                </div>
              )}

              <button
                onClick={() => handleProcessPayment(false)}
                disabled={isProcessingPayment}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isProcessingPayment ? (
                  <span>Processing ₹{ride.fare} Settlement...</span>
                ) : (
                  <span>{paymentError ? `Retry ₹${ride.fare} via ${paymentMethod}` : `Pay ₹${ride.fare} via ${paymentMethod}`}</span>
                )}
              </button>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Payment of ₹{ride.fare} successfully completed via {ride.paymentMethod}.</span>
            </div>
          )}

          {/* Rating Section */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="text-center">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Rate Driver Partner {ride.driverName}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Feedback helps protect our community of verified female drivers
              </p>

              <div className="flex items-center justify-center gap-2 mt-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setSelectedRating(star)}
                    className="p-1 hover:scale-110 transition-transform cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= selectedRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 justify-center">
              {availableTags.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-rose-50 text-rose-700 border-rose-300 font-medium'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Add personal note (e.g. prompt arrival, pleasant journey)..."
              rows={2}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleDownloadInvoice}
            className="text-xs text-slate-700 hover:text-slate-900 flex items-center gap-1.5 font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{invoiceDownloaded ? 'Invoice Downloaded!' : 'Download Invoice'}</span>
          </button>

          <button
            type="button"
            onClick={handleSubmitRatingAndClose}
            className="py-2.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            Complete & Close
          </button>
        </div>
      </div>
    </div>
  );
};
