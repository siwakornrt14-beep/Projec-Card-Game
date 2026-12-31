import React, { useState } from 'react';
import { Lock, LogIn, User, UserPlus } from 'lucide-react';
import { apiLogin, apiRegister, AuthUser } from '../utils/api';
import { playSound } from '../utils/sound';

interface AuthScreenProps {
  onSuccess: (user: AuthUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && password !== confirmPassword) {
      setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      return;
    }

    setLoading(true);
    playSound('menu-click');
    try {
      const res =
        mode === 'login'
          ? await apiLogin(username, password)
          : await apiRegister(username, password);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="ui-menu-bg" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md ui-pixel-panel shadow-2xl space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-display font-bold text-amber-300">Grimoire Duel</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            เข้าสู่ระบบบัญชีเพื่อจัดเก็บเด็คของคุณ
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              playSound('menu-click');
              setMode('login');
              setError(null);
            }}
            className={`py-1 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'login'
                ? 'ui-pixel-btn-active'
                : 'ui-pixel-btn'
            }`}
          >
            <LogIn className="w-4 h-4" />
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('menu-click');
              setMode('register');
              setError(null);
            }}
            className={`py-1 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'register'
                ? 'ui-pixel-btn-active'
                : 'ui-pixel-btn'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            สมัครสมาชิก
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/90 border border-rose-500/60 text-rose-200 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">ชื่อผู้ใช้ (Username)</label>
            <div className="ui-pixel-input flex items-center gap-2">
              <User className="w-4 h-4 text-slate-200 shrink-0" />
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้ 2-24 ตัวอักษร"
                className="w-full bg-transparent text-white placeholder:text-slate-300/70 text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">รหัสผ่าน (Password)</label>
            <div className="ui-pixel-input flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-200 shrink-0" />
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="อย่างน้อย 4 ตัวอักษร"
                className="w-full bg-transparent text-white placeholder:text-slate-300/70 text-sm focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">ยืนยันรหัสผ่าน</label>
              <div className="ui-pixel-input flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-200 shrink-0" />
                <input
                  type="password"
                  required
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  className="w-full bg-transparent text-white placeholder:text-slate-300/70 text-sm focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full ui-pixel-btn py-1.5 font-bold text-sm cursor-pointer hover:brightness-95 active:scale-[0.99] transition disabled:opacity-50"
          >
            {loading
              ? 'กำลังดำเนินการ...'
              : mode === 'login'
                ? 'เข้าสู่ระบบ'
                : 'สร้างบัญชีและเข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  );
};
