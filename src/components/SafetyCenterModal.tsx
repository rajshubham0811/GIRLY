import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  PhoneCall,
  Volume2,
  VolumeX,
  Share2,
  AlertOctagon,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Info
} from 'lucide-react';
import { generateEmergencySosMessage } from '../services/safetyService';

interface SafetyCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SafetyCenterModal: React.FC<SafetyCenterModalProps> = ({ isOpen, onClose }) => {
  const {
    passenger,
    updateEmergencyContacts,
    activeRide,
    isSirenActive,
    toggleSiren,
    triggerSos,
    testMode
  } = useApp();

  const [activeTab, setActiveTab] = useState<'sos' | 'contacts' | 'features'>('sos');
  const [copiedAlert, setCopiedAlert] = useState<boolean>(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRelation, setNewContactRelation] = useState('Sister');
  const [showAddContact, setShowAddContact] = useState(false);

  const [clipboardError, setClipboardError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleTriggerSOS = () => {
    triggerSos('User activated instant SOS from Safety Center.');
  };

  const handleCopyEmergencyBroadcast = async () => {
    setClipboardError(null);
    const msg = generateEmergencySosMessage(
      passenger.name,
      activeRide,
      activeRide ? activeRide.pickup.name : 'Bengaluru Central'
    );
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedAlert(true);
      setTimeout(() => setCopiedAlert(false), 3000);
    } catch {
      setClipboardError('Clipboard access blocked. Please tap Share Live Trip or dial 112 directly.');
    }
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;

    const newContact = {
      id: `emg_${Date.now()}`,
      name: newContactName.trim(),
      phone: newContactPhone.trim(),
      relation: newContactRelation,
      isPrimary: passenger.emergencyContacts.length === 0
    };

    updateEmergencyContacts([...passenger.emergencyContacts, newContact]);
    setNewContactName('');
    setNewContactPhone('');
    setShowAddContact(false);
  };

  const handleDeleteContact = (id: string) => {
    updateEmergencyContacts(passenger.emergencyContacts.filter((c) => c.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Top Header */}
        <div className="bg-rose-600 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">GIRLY 24x7 Safety Center</h2>
              <p className="text-xs text-rose-100">Zero tolerance for compromise on women's safety</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-2 shrink-0">
          <button
            onClick={() => setActiveTab('sos')}
            className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'sos'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Emergency SOS
          </button>
          <button
            onClick={() => setActiveTab('contacts')}
            className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'contacts'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Trusted Contacts ({passenger.emergencyContacts.length})
          </button>
          <button
            onClick={() => setActiveTab('features')}
            className={`pb-2.5 px-4 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'features'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Safety Architecture
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'sos' && (
            <div className="space-y-4">
              {/* Massive SOS Trigger Button */}
              <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-center">
                <button
                  onClick={handleTriggerSOS}
                  className="w-24 h-24 mx-auto rounded-full bg-gradient-to-tr from-rose-600 to-red-500 hover:from-rose-700 hover:to-red-600 text-white font-bold text-lg shadow-xl shadow-rose-600/30 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all group"
                >
                  <AlertOctagon className="w-8 h-8 group-hover:scale-110 transition-transform" />
                  <span className="tracking-wider">SOS</span>
                </button>
                <p className="text-xs font-semibold text-rose-950 mt-3">
                  Tap to trigger Emergency Protocol
                </p>
                <p className="text-[11px] text-rose-700 mt-0.5">
                  Alerts GIRLY 24/7 Operations Desk and prepares emergency message for your contacts
                </p>

                {/* Audible Siren Toggle */}
                <div className="mt-3 pt-3 border-t border-rose-200/60 flex items-center justify-center gap-3">
                  <button
                    onClick={toggleSiren}
                    className={`py-2 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                      isSirenActive
                        ? 'bg-red-600 text-white shadow-lg animate-pulse'
                        : 'bg-white text-rose-700 border border-rose-300 hover:bg-rose-100/50'
                    }`}
                  >
                    {isSirenActive ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{isSirenActive ? 'Stop Audible Alarm' : 'Sound Emergency Siren'}</span>
                  </button>
                </div>
              </div>

              {/* National Indian Helpline Hotlines */}
              <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Emergency Helplines (India)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href="tel:112"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-left transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">112</p>
                      <p className="text-[11px] text-slate-500">National Emergency Services</p>
                    </div>
                    <PhoneCall className="w-4 h-4 text-emerald-600" />
                  </a>

                  <a
                    href="tel:1091"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-left transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">1091</p>
                      <p className="text-[11px] text-slate-500">Women Police Helpline</p>
                    </div>
                    <PhoneCall className="w-4 h-4 text-rose-600" />
                  </a>

                  <a
                    href="tel:181"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-left transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">181</p>
                      <p className="text-[11px] text-slate-500">Women in Distress Hotline</p>
                    </div>
                    <PhoneCall className="w-4 h-4 text-indigo-600" />
                  </a>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-left">
                    <div>
                      <p className="text-sm font-bold text-slate-900">1800-419-GIRL</p>
                      <p className="text-[11px] text-slate-500">GIRLY Safety Control Desk</p>
                    </div>
                    <Shield className="w-4 h-4 text-rose-500" />
                  </div>
                </div>
              </div>

              {/* Fast Emergency Broadcast Action */}
              <div className="p-3.5 bg-slate-900 text-slate-100 rounded-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-rose-400" />
                    <span className="text-xs font-bold text-white">Emergency Broadcast Text</span>
                  </div>
                  <button
                    onClick={handleCopyEmergencyBroadcast}
                    className="text-xs px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium transition-colors"
                  >
                    {copiedAlert ? 'Copied to Clipboard!' : 'Copy Alert'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                  Generates ready-to-send SMS/WhatsApp containing current ride ID, vehicle plate, verified female driver name, and live GPS URL.
                </p>
                {clipboardError && (
                  <p className="text-[11px] text-amber-300 mt-1.5 font-medium">{clipboardError}</p>
                )}
              </div>

              {testMode && (
                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 flex items-start gap-2 text-[11px] text-amber-800">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>TEST MODE ACTIVE:</strong> Emergency triggers register live audit events in the GIRLY Operations Console without dialing law enforcement automatically.
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'contacts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  These contacts receive your live trip link and emergency alerts.
                </p>
                <button
                  onClick={() => setShowAddContact(!showAddContact)}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Contact</span>
                </button>
              </div>

              {showAddContact && (
                <form
                  onSubmit={handleAddContact}
                  className="p-3.5 bg-rose-50/60 rounded-2xl border border-rose-200 space-y-2.5"
                >
                  <p className="text-xs font-bold text-rose-950">Add Trusted Person</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Full Name (e.g., Mom)"
                      value={newContactName}
                      onChange={(e) => setNewContactName(e.target.value)}
                      className="text-xs p-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      required
                    />
                    <input
                      type="tel"
                      placeholder="Phone (+91 ...)"
                      value={newContactPhone}
                      onChange={(e) => setNewContactPhone(e.target.value)}
                      className="text-xs p-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      required
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={newContactRelation}
                      onChange={(e) => setNewContactRelation(e.target.value)}
                      className="text-xs p-2 rounded-xl bg-white border border-slate-200 text-slate-700"
                    >
                      <option value="Mother">Mother</option>
                      <option value="Father">Father</option>
                      <option value="Sister">Sister</option>
                      <option value="Brother">Brother</option>
                      <option value="Friend">Friend / Flatmate</option>
                      <option value="Partner">Partner</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddContact(false)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="text-xs px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {passenger.emergencyContacts.length === 0 ? (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    No trusted contacts added yet. Add at least one family member or friend to enable live SOS sharing.
                  </div>
                ) : (
                  passenger.emergencyContacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{contact.name}</span>
                          {contact.isPrimary && (
                            <span className="text-[10px] bg-rose-100 text-rose-800 font-semibold px-2 py-0.5 rounded-md">
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {contact.phone} · {contact.relation}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDeleteContact(contact.id)}
                          className="p-1.5 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                          title="Remove Contact"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'features' && (
            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-rose-600 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>100% Female Matching Guarantee</span>
                </div>
                <p className="text-slate-500">
                  Every driver-partner undergoes physical identity checks, driving background verification, and government ID validation. Males are strictly not onboarded.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-sky-600 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Safer Pickup Guidance</span>
                </div>
                <p className="text-slate-500">
                  Our system evaluates pickup coordinates against pedestrian flow and CCTV hubs, offering options to walk to busier metro or police assistance zones.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-emerald-600 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Trip PIN Protection</span>
                </div>
                <p className="text-slate-500">
                  Drivers cannot commence a trip without entering the passenger's 4-digit PIN, eliminating wrong vehicle boardings.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>GIRLY Safety Shield v2.4 (Encrypted in transit)</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
