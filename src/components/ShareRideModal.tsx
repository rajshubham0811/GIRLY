import React, { useState } from 'react';
import { Ride, EmergencyContact } from '../types';
import { Share2, Copy, Check, MessageSquare, X } from 'lucide-react';
import { generateShareRideMessage } from '../services/safetyService';

interface ShareRideModalProps {
  isOpen: boolean;
  onClose: () => void;
  ride: Ride | null;
  passengerName: string;
  emergencyContacts: EmergencyContact[];
}

export const ShareRideModal: React.FC<ShareRideModalProps> = ({
  isOpen,
  onClose,
  ride,
  passengerName,
  emergencyContacts
}) => {
  const [copied, setCopied] = useState(false);
  const [sentContactIds, setSentContactIds] = useState<string[]>([]);

  if (!isOpen || !ride) return null;

  const shareText = generateShareRideMessage(passengerName, ride);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleSendToContact = (contactId: string) => {
    setSentContactIds((prev) => (prev.includes(contactId) ? prev : [...prev, contactId]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Share My Ride</h3>
              <p className="text-[11px] text-slate-400">Live GPS tracking for family & friends</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">{ride.driverName}</span>
                <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-medium">
                  Verified Partner
                </span>
              </div>
              <span className="font-mono text-slate-700 font-bold">{ride.vehicleNumber}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-slate-600 text-[11px]">
              <div>
                <span className="text-slate-400">Vehicle:</span> {ride.vehicleModel}
              </div>
              <div>
                <span className="text-slate-400">Trip PIN:</span>{' '}
                <span className="font-mono font-bold text-rose-600">{ride.tripPin}</span>
              </div>
            </div>

            <div className="pt-1 text-[11px] text-slate-500 truncate">
              📍 {ride.pickup.name} → 🏁 {ride.destination.name}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all text-center"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </a>

            <button
              onClick={handleCopyLink}
              className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied Details!' : 'Copy Ride Details'}</span>
            </button>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Send via SMS to Trusted Contacts
            </h4>
            {emergencyContacts.length === 0 ? (
              <p className="text-xs text-slate-400">No emergency contacts added yet. Add contacts in Safety Center.</p>
            ) : (
              <div className="space-y-1.5">
                {emergencyContacts.map((contact) => {
                  const isSent = sentContactIds.includes(contact.id);
                  const smsHref = `sms:${encodeURIComponent(contact.phone)}?body=${encodeURIComponent(shareText)}`;
                  return (
                    <div
                      key={contact.id}
                      className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{contact.name}</p>
                        <p className="text-[10px] text-slate-400">{contact.phone} · {contact.relation}</p>
                      </div>
                      <a
                        href={smsHref}
                        onClick={() => handleSendToContact(contact.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          isSent
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {isSent ? '✓ SMS Opened' : 'Send via SMS'}
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-400">
            Real-time telemetry protected with TLS 1.3 encryption.
          </p>
        </div>
      </div>
    </div>
  );
};
