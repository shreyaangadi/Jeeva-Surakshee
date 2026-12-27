import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Mountain,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'monitoring', label: 'Live Monitoring' },
  { id: 'routes', label: 'Route Planner' },
  { id: 'analysis', label: 'Risk Analysis' },
  { id: 'reports', label: 'Community Reports' },
  { id: 'alerts', label: 'Alert Center' },
  { id: 'about', label: 'About' },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  onOpenReportModal,
  onOpenAuthModal,
  user,
  onLogout,
  alertCount = 0,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleNav = (id) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B3D2E] text-white shadow-lg border-b border-emerald-900/60">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left Logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left shrink-0 focus:outline-none group"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-800/80 border border-emerald-500/40 flex items-center justify-center shadow-inner group-hover:bg-emerald-700 transition">
            <Mountain className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="font-bold text-base sm:text-lg leading-tight tracking-tight text-white">
              Jeeva Surakshee
            </div>
            <div className="text-[11px] text-emerald-200/80 hidden sm:block leading-tight">
              Hill Road Landslide Early Warning
            </div>
          </div>
        </button>

        {/* Center Nav Links */}
        <nav className="hidden xl:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative px-3 py-2 text-sm font-medium rounded-lg transition ${
                  isActive
                    ? 'text-white bg-white/10'
                    : 'text-emerald-100/80 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-3 right-3 -bottom-[11px] h-[3px] rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1.5 bg-[#DC2626] hover:bg-red-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg shadow-md transition"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Report Danger</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('alerts')}
            aria-label="Open Alert Center"
            className="relative p-2 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 transition"
          >
            <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {alertCount > 99 ? '99+' : alertCount}
              </span>
            )}
          </button>

          {/* Profile / Auth */}
          <div className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 rounded-full pl-1.5 pr-3 py-1 text-sm transition"
              >
                <span className="w-7 h-7 rounded-full bg-emerald-500 text-white font-bold text-xs flex items-center justify-center">
                  {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="hidden md:inline max-w-[110px] truncate font-medium">
                  {user.full_name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-emerald-200" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition"
              >
                <UserIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {profileOpen && user && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white text-slate-800 shadow-2xl border border-slate-200 p-3 z-50">
                <div className="flex items-start gap-2.5 pb-2.5 border-b border-slate-100">
                  <div className="w-9 h-9 rounded-full bg-[#0B3D2E] text-white font-bold flex items-center justify-center shrink-0">
                    {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    <p className="text-[11px] text-emerald-700 font-medium mt-0.5 truncate">
                      {user.area}, {user.district}
                    </p>
                  </div>
                </div>
                <div className="pt-2 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 px-2 py-1 text-xs text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>JWT Authenticated Citizen</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenAuthModal();
                    }}
                    className="flex items-center gap-2 w-full px-2 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg transition"
                  >
                    <UserIcon className="w-3.5 h-3.5" />
                    <span>My Account &amp; Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex items-center gap-2 w-full px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="xl:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Tablet / Mobile Navigation */}
      {mobileOpen && (
        <div className="xl:hidden bg-[#072A1F] border-t border-emerald-800/70 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-emerald-100/80 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
