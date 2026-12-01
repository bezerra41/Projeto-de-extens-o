import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { WhatsAppStatus } from '../types';
import {
  Calendar,
  Users,
  Sparkles,
  MessageSquare,
  DollarSign,
  Settings,
  LogOut,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  Menu,
  X,
  Lock,
  Unlock,
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  lunchBlocked: boolean;
  onToggleLunch: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  lunchBlocked,
  onToggleLunch,
}) => {
  const { user, logout } = useAuth();
  const [waStatus, setWaStatus] = useState<WhatsAppStatus | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const fetchStatus = () => {
      api
        .getWhatsAppStatus()
        .then(setWaStatus)
        .catch(() => {});
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 8000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    { id: 'agenda', label: 'Agenda', icon: Calendar },
    { id: 'clientes', label: 'Clientes (CRM)', icon: Users },
    { id: 'servicos', label: 'Serviços & Preços', icon: Sparkles },
    { id: 'whatsapp', label: 'WhatsApp & Bot', icon: MessageSquare },
    { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-cream-300 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand & Identity */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => onSelectTab('agenda')}>
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-terracotta-500 to-terracotta-700 flex items-center justify-center text-white shadow-md border-2 border-gold-300">
              <span className="font-serif text-2xl font-bold tracking-tight">GO</span>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="font-serif text-2xl font-semibold text-terracotta-900 tracking-wide">
                  Gislene Oliveira
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-gold-600 bg-gold-100 rounded-full border border-gold-300">
                  Beauty Concept
                </span>
              </div>
              <p className="text-xs text-warmGray-500 font-medium">
                Especialista em alongamento e unhas naturais
              </p>
            </div>
          </div>

          {/* Quick Actions (Lunch Toggle + WhatsApp Status + Profile) */}
          <div className="hidden lg:flex items-center space-x-4">
            {/* Quick Toggle Almoço (12:00 - 13:00) */}
            <button
              onClick={onToggleLunch}
              title="Clique para alternar o bloqueio do almoço (12:00 às 13:00)"
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all shadow-sm border ${
                lunchBlocked
                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-terracotta-500" />
              <span>Almoço 12h:</span>
              <span className="font-bold flex items-center gap-1">
                {lunchBlocked ? (
                  <>
                    <Lock className="w-3 h-3 text-amber-700" /> Bloqueado
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3 text-emerald-700" /> Liberado
                  </>
                )}
              </span>
            </button>

            {/* WhatsApp Status Pill */}
            <div
              onClick={() => onSelectTab('whatsapp')}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-medium bg-cream-50 border border-cream-300 text-warmGray-600 hover:border-terracotta-400 cursor-pointer transition-all"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  waStatus?.status === 'CONNECTED'
                    ? 'bg-emerald-500 animate-pulse'
                    : waStatus?.status === 'CONNECTING' || waStatus?.status === 'QR_READY'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-red-400'
                }`}
              />
              <span className="text-[11px]">
                {waStatus?.status === 'CONNECTED'
                  ? 'WhatsApp Online'
                  : waStatus?.status === 'QR_READY'
                  ? 'Escanear QR'
                  : waStatus?.status === 'CONNECTING'
                  ? 'Conectando...'
                  : 'WhatsApp Offline'}
              </span>
            </div>

            {/* User Profile & Logout */}
            <div className="flex items-center pl-3 border-l border-cream-300 space-x-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-terracotta-900">{user?.name || 'Gislene'}</p>
                <p className="text-[10px] text-warmGray-500">{user?.role || 'Administradora'}</p>
              </div>
              <button
                onClick={logout}
                title="Sair do sistema"
                className="p-2 text-warmGray-400 hover:text-terracotta-600 hover:bg-cream-100 rounded-full transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile hamburger button */}
          <div className="flex items-center space-x-2 lg:hidden">
            <button
              onClick={onToggleLunch}
              className={`p-2 rounded-full border text-xs ${
                lunchBlocked ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
              }`}
              title="Toggle Almoço"
            >
              <UtensilsCrossed className="w-4 h-4" />
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-terracotta-700 hover:bg-cream-200 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav className="hidden lg:flex space-x-1 border-t border-cream-200 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-terracotta-500 text-white shadow-sm'
                    : 'text-warmGray-600 hover:text-terracotta-900 hover:bg-cream-200/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-gold-300' : 'text-warmGray-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-cream-300 bg-white px-4 pt-3 pb-6 space-y-2 shadow-lg">
          <div className="py-2 border-b border-cream-200 flex justify-between items-center text-xs text-warmGray-600">
            <span>Logada como: <strong>{user?.name}</strong></span>
            <button
              onClick={logout}
              className="flex items-center text-red-600 hover:underline gap-1 text-xs"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center space-x-2 px-3 py-2.5 rounded-lg text-sm font-medium text-left ${
                    isActive
                      ? 'bg-terracotta-500 text-white'
                      : 'bg-cream-50 text-terracotta-900 hover:bg-cream-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
