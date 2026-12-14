import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  Lock,
  Mail,
  User,
  Phone,
  Car,
  CheckCircle2,
  AlertTriangle,
  X,
  Sparkles,
  KeyRound
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    loginUser,
    registerUser,
    sendOtp,
    verifyOtp,
    resetPasswordWithOtp,
    loginDemoRole,
    testMode,
    authUser,
    logoutUser
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [accountRole, setAccountRole] = useState<'passenger' | 'driver'>('passenger');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [genderEligibleConfirmed, setGenderEligibleConfirmed] = useState(false);

  // OTP Verification State
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpPreviewHint, setOtpPreviewHint] = useState<string | null>(null);
  const [otpVerifiedToken, setOtpVerifiedToken] = useState<string | null>(null);
  const [isOtpBusy, setIsOtpBusy] = useState(false);

  // Driver onboarding fields
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleCategory, setVehicleCategory] = useState<'auto' | 'mini' | 'sedan' | 'ev'>('mini');
  const [dlNumber, setDlNumber] = useState('');
  const [rcNumber, setRcNumber] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetOtpState = () => {
    setOtpChallengeId(null);
    setOtpInput('');
    setOtpPreviewHint(null);
    setOtpVerifiedToken(null);
  };

  const handleSendOtp = async (purpose: 'register' | 'reset') => {
    setError(null);
    setInfoMsg(null);
    setIsOtpBusy(true);
    try {
      const res = await sendOtp(phone, purpose);
      setOtpChallengeId(res.challengeId);
      setOtpVerifiedToken(null);
      if (res.previewOtp) {
        setOtpPreviewHint(`Preview Sandbox OTP for ${res.maskedPhone}: ${res.previewOtp}`);
      } else {
        setInfoMsg(`6-digit OTP sent via SMS to ${res.maskedPhone}.`);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to send OTP.');
    } finally {
      setIsOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpChallengeId || !otpInput.trim()) return;
    setError(null);
    setIsOtpBusy(true);
    try {
      const res = await verifyOtp(otpChallengeId, otpInput.trim());
      setOtpVerifiedToken(res.otpVerificationToken);
      setOtpPreviewHint(null);
      setInfoMsg('Mobile number verified via OTP.');
    } catch (err: any) {
      setError(err?.message || 'Invalid OTP code.');
    } finally {
      setIsOtpBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await loginUser(email, password);
        onClose();
      } else if (mode === 'reset') {
        if (!otpVerifiedToken) {
          setError('Please send and verify your mobile OTP before resetting your password.');
          setIsSubmitting(false);
          return;
        }
        await resetPasswordWithOtp(phone, newPassword, otpVerifiedToken);
        resetOtpState();
        setMode('login');
        setInfoMsg('Password updated. Sign in with your new password.');
      } else {
        await registerUser({
          name,
          email,
          phone,
          password,
          role: accountRole,
          genderEligibleConfirmed,
          otpVerificationToken: otpVerifiedToken || undefined,
          vehicleModel: accountRole === 'driver' ? vehicleModel : undefined,
          vehiclePlate: accountRole === 'driver' ? vehiclePlate : undefined,
          vehicleCategory: accountRole === 'driver' ? vehicleCategory : undefined,
          dlNumber: accountRole === 'driver' ? dlNumber : undefined,
          rcNumber: accountRole === 'driver' ? rcNumber : undefined
        });
        resetOtpState();
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-600 flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold">GIRLY Verified Access</h3>
              <p className="text-[11px] text-slate-400">Women-Only Mobility Authentication</p>
            </div>
          </div>
          {authUser && (
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {authUser && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-emerald-950">Signed in as {authUser.name}</p>
                <p className="text-[11px] text-emerald-700 capitalize">
                  Role: {authUser.role} · {authUser.phoneVerified ? 'OTP Verified' : 'Verified'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => logoutUser()}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMsg(null);
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'login' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfoMsg(null);
                resetOtpState();
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'register' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setInfoMsg(null);
                resetOtpState();
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'reset' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              Reset PIN/Pass
            </button>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {otpPreviewHint && (
            <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-[11px] font-mono text-amber-950">
              {otpPreviewHint}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountRole('passenger')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                      accountRole === 'passenger'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Female Passenger
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountRole('driver')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                      accountRole === 'driver'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Female Driver Partner
                  </button>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Ananya Rao"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      required
                    />
                  </div>
                </div>
              </>
            )}

            {(mode === 'register' || mode === 'reset') && (
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-500 uppercase block">
                  Indian Mobile Number (+91) & OTP
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (otpVerifiedToken) resetOtpState();
                      }}
                      placeholder="98450 00000"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      required
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendOtp(mode === 'reset' ? 'reset' : 'register')}
                    disabled={isOtpBusy || phone.trim().length < 10}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {otpVerifiedToken ? '✓ Verified' : otpChallengeId ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </div>

                {otpChallengeId && !otpVerifiedToken && (
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="w-full pl-9 pr-3 py-2 text-xs font-mono tracking-widest rounded-xl border border-rose-300 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={isOtpBusy || otpInput.trim().length !== 6}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      Verify OTP
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  {mode === 'login' ? 'Email or Registered Phone' : 'Email'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={mode === 'login' ? 'text' : 'email'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                {mode === 'reset' ? 'New Password (min 6 chars)' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  value={mode === 'reset' ? newPassword : password}
                  onChange={(e) => (mode === 'reset' ? setNewPassword(e.target.value) : setPassword(e.target.value))}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  minLength={6}
                  required
                />
              </div>
            </div>

            {mode === 'register' && accountRole === 'driver' && (
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-rose-600" />
                  <span>Vehicle & License Details (Reviewed by Ops)</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Vehicle Model (e.g. WagonR)"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    className="text-xs p-2 rounded-xl border border-slate-200 bg-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Plate (e.g. KA 01 AB 1234)"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="text-xs p-2 rounded-xl border border-slate-200 bg-white"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="DL No. (KA0320180049211)"
                    value={dlNumber}
                    onChange={(e) => setDlNumber(e.target.value)}
                    className="text-xs p-2 rounded-xl border border-slate-200 bg-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="RC No. (KA03EV4821)"
                    value={rcNumber}
                    onChange={(e) => setRcNumber(e.target.value)}
                    className="text-xs p-2 rounded-xl border border-slate-200 bg-white"
                    required
                  />
                </div>
                <select
                  value={vehicleCategory}
                  onChange={(e) => setVehicleCategory(e.target.value as any)}
                  className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="auto">Pink Auto</option>
                  <option value="mini">GIRLY Mini</option>
                  <option value="ev">GIRLY Green EV</option>
                  <option value="sedan">GIRLY Prime Sedan</option>
                </select>
              </div>
            )}

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 p-3 bg-rose-50/70 border border-rose-200 rounded-xl text-xs text-rose-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genderEligibleConfirmed}
                  onChange={(e) => setGenderEligibleConfirmed(e.target.checked)}
                  className="mt-0.5 accent-rose-600"
                  required
                />
                <span>
                  I confirm I identify as a woman and consent to GIRLY&apos;s women-only safety policy, DPDP data privacy terms, and verification checks.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to GIRLY'
                : mode === 'reset'
                ? 'Reset Password via Verified OTP'
                : accountRole === 'driver'
                ? 'Register Driver Account'
                : 'Create Verified Passenger Account'}
            </button>
          </form>

          {testMode && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Quick Preview Sessions (Test Mode)</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await loginDemoRole('passenger');
                    onClose();
                  }}
                  className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Demo Passenger (Priya)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await loginDemoRole('driver');
                    onClose();
                  }}
                  className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Demo Driver (Kavitha)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
