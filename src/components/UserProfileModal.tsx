import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  User,
  Lock,
  Download,
  Trash2,
  CheckCircle2,
  X,
  Key,
  LogOut
} from 'lucide-react';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const {
    passenger,
    updatePassengerProfile,
    role,
    currentDriver,
    authUser,
    logoutUser,
    setIsAuthModalOpen,
    exportAccountData,
    deleteAccount
  } = useApp();

  const [activeTab, setActiveTab] = useState<'profile' | 'privacy' | 'security'>('profile');
  const activeEntity = role === 'driver' && currentDriver ? currentDriver : passenger;

  const [name, setName] = useState(activeEntity.name);
  const [phone, setPhone] = useState(activeEntity.phone);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [dataExportRequested, setDataExportRequested] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [geoPermState, setGeoPermState] = useState<string>('prompt');

  useEffect(() => {
    setName(activeEntity.name);
    setPhone(activeEntity.phone);
    setProfileError(null);
    setPrivacyError(null);
    setConfirmDeleteStep(false);
  }, [isOpen, role, activeEntity.name, activeEntity.phone]);

  useEffect(() => {
    if (!isOpen) return;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((res) => setGeoPermState(res.state))
        .catch(() => setGeoPermState('prompt'));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setIsSaving(true);
    try {
      await updatePassengerProfile({ name, phone });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (err: any) {
      setProfileError(err?.message || 'Unable to update profile right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportData = async () => {
    setPrivacyError(null);
    setIsExporting(true);
    try {
      const payload = await exportAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GIRLY-Data-Export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDataExportRequested(true);
    } catch (err: any) {
      setPrivacyError(err?.message || 'Sign in to export your personal account archive.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setPrivacyError(null);
    setIsDeletingAccount(true);
    try {
      await deleteAccount();
      setConfirmDeleteStep(false);
      onClose();
    } catch (err: any) {
      setPrivacyError(err?.message || 'Unable to delete account right now.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {role === 'driver' ? 'Driver Partner Profile' : role === 'admin' ? 'Operations Admin' : 'Passenger Account'}
              </h3>
              <p className="text-[11px] text-slate-400">Verified Women Mobility ID</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-2 shrink-0">
          <button
            onClick={() => setActiveTab('profile')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Profile Info
          </button>
          <button
            onClick={() => setActiveTab('privacy')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'privacy'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Privacy & Data
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'security'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Encryption Specs
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-rose-200 shrink-0">
                    <img
                      src={activeEntity.avatar}
                      alt="Profile"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900">{activeEntity.name}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <span className="text-[10px] bg-rose-100 text-rose-800 font-semibold px-2 py-0.5 rounded-full inline-block mt-1">
                      {authUser?.genderVerified ? 'Verified Female User' : 'Verification Pending'}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">e-KYC Eligible Account</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setIsAuthModalOpen(true);
                  }}
                  className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  Switch / Register
                </button>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Verified Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Email</label>
                <input
                  type="email"
                  value={activeEntity.email}
                  disabled
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>

              {profileError && (
                <div className="p-2 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium">
                  {profileError}
                </div>
              )}

              {savedSuccess && (
                <div className="p-2 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Profile saved to server!</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
                {authUser && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      logoutUser();
                    }}
                    className="py-2.5 px-3 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-800 block">Data Minimization Principle</span>
                <p className="text-slate-500 leading-relaxed">
                  GIRLY masks passenger phone numbers and hides full identity records from unassigned drivers.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-800 block">Live Device Permissions</span>
                <div className="flex items-center justify-between text-[11px]">
                  <span>Precise GPS Location</span>
                  <span
                    className={`font-semibold capitalize ${
                      geoPermState === 'granted'
                        ? 'text-emerald-600'
                        : geoPermState === 'denied'
                        ? 'text-red-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {geoPermState === 'granted' ? '✓ Granted' : geoPermState === 'denied' ? '✕ Denied' : 'Prompt on Request'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span>Emergency Siren Audio</span>
                  <span className="text-emerald-600 font-semibold">✓ Web Audio Ready</span>
                </div>
              </div>

              {privacyError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
                  {privacyError}
                </div>
              )}

              <div className="pt-2 flex flex-col gap-2">
                {dataExportRequested ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between animate-fadeIn">
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Data export downloaded for {activeEntity.email}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setDataExportRequested(false)}
                      className="text-[10px] text-emerald-700 underline font-semibold ml-2 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isExporting || !authUser}
                    onClick={handleExportData}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExporting ? 'Preparing Archive...' : 'Download Account Data Export (JSON)'}</span>
                  </button>
                )}

                {confirmDeleteStep ? (
                  <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 space-y-2 animate-fadeIn">
                    <p className="font-semibold">
                      Permanently delete your account & revoke all sessions? Active rides must be completed or cancelled first.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isDeletingAccount}
                        onClick={handleDeleteAccount}
                        className="flex-1 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-60"
                      >
                        {isDeletingAccount ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteStep(false)}
                        className="py-2 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!authUser}
                    onClick={() => setConfirmDeleteStep(true)}
                    className="py-2.5 px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Account & Personal Data</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  <span>Session & Transport Protection</span>
                </span>
                <p className="text-slate-500">
                  Authentication tokens use HMAC-SHA256 signatures held in memory only and verified server-side on every mutation.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-rose-600" />
                  <span>Credential & Role Enforcement</span>
                </span>
                <p className="text-slate-500">
                  Passwords are salted and hashed with scrypt on the server. Driver verification status and Trip PINs are validated server-side.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="p-3.5 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-400">
            GIRLY Platform • Compliant with DPDP Act & Indian Motor Vehicles Act
          </p>
        </div>
      </div>
    </div>
  );
};
