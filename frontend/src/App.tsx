import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { AgendaPage } from './pages/AgendaPage';
import { ClientsPage } from './pages/ClientsPage';
import { ServicesPage } from './pages/ServicesPage';
import { WhatsAppPage } from './pages/WhatsAppPage';
import { FinancePage } from './pages/FinancePage';
import { SettingsPage } from './pages/SettingsPage';
import { api } from './services/api';

const MainLayout: React.FC = () => {
  const { user, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState<string>('agenda');
  const [lunchBlockedGlobal, setLunchBlockedGlobal] = useState<boolean>(true);

  useEffect(() => {
    if (user) {
      api.getSettings().then((settings) => {
        if (settings.lunch_block_enabled !== undefined) {
          setLunchBlockedGlobal(settings.lunch_block_enabled === 'true');
        }
      }).catch(() => {});
    }
  }, [user]);

  const refreshLunchState = async () => {
    try {
      const status = await api.getLunchStatus();
      setLunchBlockedGlobal(status.isBlocked);
    } catch (e) {}
  };

  const handleToggleLunchGlobal = async () => {
    try {
      const nextState = !lunchBlockedGlobal;
      await api.toggleLunchBlock({ enabled: nextState });
      setLunchBlockedGlobal(nextState);
    } catch (err) {
      alert('Erro ao alterar bloqueio padrão de almoço');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream-100 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-full border-3 border-terracotta-500 border-t-transparent animate-spin mx-auto" />
          <p className="font-serif text-lg font-bold text-terracotta-900">Gislene Oliveira — Beauty Concept</p>
          <p className="text-xs text-warmGray-500">Carregando painel...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col selection:bg-gold-200">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        lunchBlocked={lunchBlockedGlobal}
        onToggleLunch={handleToggleLunchGlobal}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentTab === 'agenda' && (
          <AgendaPage
            lunchBlockedGlobal={lunchBlockedGlobal}
            onToggleLunchGlobal={handleToggleLunchGlobal}
            onLunchChanged={refreshLunchState}
          />
        )}
        {currentTab === 'clientes' && <ClientsPage />}
        {currentTab === 'servicos' && <ServicesPage />}
        {currentTab === 'whatsapp' && <WhatsAppPage />}
        {currentTab === 'financeiro' && <FinancePage />}
        {currentTab === 'configuracoes' && <SettingsPage />}
      </main>

      <footer className="border-t border-cream-200 bg-white/50 py-4 text-center text-xs text-warmGray-500">
        <p>
          <strong>Gislene Oliveira — Beauty Concept</strong> • Especialista em alongamento e unhas naturais • Sistema de CRM & Agendamento WhatsApp
        </p>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  );
};

export default App;
