import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { WhatsAppStatus, PausedContact } from '../types';
import {
  QrCode,
  Wifi,
  WifiOff,
  Power,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Clock,
  UserCheck,
  BellRing,
  CheckCircle,
  AlertTriangle,
  Play,
  RotateCcw,
} from 'lucide-react';

export const WhatsAppPage: React.FC = () => {
  const [waStatus, setWaStatus] = useState<WhatsAppStatus | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [pausedContacts, setPausedContacts] = useState<PausedContact[]>([]);
  const [reminderResult, setReminderResult] = useState<any | null>(null);

  // Simulator state
  const [simPhone, setSimPhone] = useState('5511999998888');
  const [simInput, setSimInput] = useState('');
  const [simChat, setSimChat] = useState<Array<{ sender: 'user' | 'bot'; text: string; time: string }>>([
    {
      sender: 'bot',
      text: 'Olá! Seja muito bem-vinda ao *Gislene Oliveira — Beauty Concept* 💅✨\n_Especialista em alongamento de unhas e naturalidade._\n\nComo posso te ajudar hoje?\n1 - Agendar horário\n2 - Ver / Cancelar meu agendamento\n3 - Ver catálogo de serviços e valores\n4 - Falar diretamente com a Gislene',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [simStep, setSimStep] = useState('IDLE');

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [status, paused] = await Promise.all([
        api.getWhatsAppStatus(),
        api.listPausedContacts(),
      ]);
      setWaStatus(status);
      setPausedContacts(paused);
    } catch (err) {
      console.error('Error fetching WhatsApp data:', err);
    }
  };

  const handleConnect = async () => {
    setLoadingAction(true);
    try {
      await api.connectWhatsApp();
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Erro ao conectar');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleDisconnect = async () => {
    setLoadingAction(true);
    try {
      await api.disconnectWhatsApp();
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Erro ao desconectar');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleLogout = async () => {
    if (confirm('Deseja realmente desvincular este WhatsApp? Será necessário ler o QR Code novamente.')) {
      setLoadingAction(true);
      try {
        await api.logoutWhatsApp();
        await loadData();
      } catch (err: any) {
        alert(err.message || 'Erro ao desvincular sessão');
      } finally {
        setLoadingAction(false);
      }
    }
  };

  const handleToggleBot = async () => {
    if (!waStatus) return;
    try {
      await api.toggleBot(!waStatus.botEnabled);
      await loadData();
    } catch (err) {
      alert('Erro ao alterar status do robô');
    }
  };

  const handleUnpause = async (phone: string) => {
    try {
      await api.unpauseContact(phone);
      await loadData();
    } catch (err) {
      alert('Erro ao retomar robô para o contato');
    }
  };

  const handleTriggerReminders = async () => {
    setLoadingAction(true);
    try {
      const res = await api.triggerReminders();
      setReminderResult(res);
      setTimeout(() => setReminderResult(null), 6000);
    } catch (err: any) {
      alert(err.message || 'Erro ao disparar lembretes');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleSendSimMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simInput.trim()) return;

    const userText = simInput.trim();
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setSimChat((prev) => [...prev, { sender: 'user', text: userText, time: nowTime }]);
    setSimInput('');

    try {
      const res = await api.simulateMessage(simPhone, userText);
      setSimStep(res.currentStep);
      if (res.botReply) {
        setSimChat((prev) => [
          ...prev,
          {
            sender: 'bot',
            text: res.botReply,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      setSimChat((prev) => [
        ...prev,
        { sender: 'bot', text: '❌ Erro ao processar mensagem no robô.', time: nowTime },
      ]);
    }
  };

  const handleResetSimulator = async () => {
    try {
      await api.simulateMessage(simPhone, 'menu');
      setSimChat([
        {
          sender: 'bot',
          text: 'Olá! Seja muito bem-vinda ao *Gislene Oliveira — Beauty Concept* 💅✨\n\nComo posso te ajudar hoje?\n1 - Agendar horário\n2 - Ver / Cancelar meu agendamento\n3 - Ver catálogo de serviços e valores\n4 - Falar diretamente com a Gislene',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setSimStep('IDLE');
    } catch (err) {
      console.error(err);
    }
  };

  const isConnected = waStatus?.status === 'CONNECTED';
  const isQrReady = waStatus?.status === 'QR_READY';
  const isConnecting = waStatus?.status === 'CONNECTING';

  return (
    <div className="space-y-6">
      {/* Top Banner & Bot Global Switch */}
      <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-terracotta-900">
            Conexão WhatsApp & Atendimento Automático
          </h2>
          <p className="text-xs text-warmGray-500">
            Gerencie o robô de agendamentos no número da manicure e acompanhe clientes em tempo real
          </p>
        </div>

        {/* Global Bot Pause/Active Switch */}
        <div className="flex items-center space-x-3 bg-cream-50 px-4 py-2 rounded-xl border border-cream-300 self-start md:self-auto">
          <div>
            <span className="text-xs font-bold text-terracotta-900 block">Atendimento Automático</span>
            <span className="text-[11px] text-warmGray-500">
              {waStatus?.botEnabled ? 'Respondendo novos clientes' : 'Pausado para atendimento manual'}
            </span>
          </div>

          <button
            onClick={handleToggleBot}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              waStatus?.botEnabled ? 'bg-emerald-500' : 'bg-gray-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                waStatus?.botEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 cols): QR Code, Session Control, Reminders */}
        <div className="lg:col-span-5 space-y-6">
          {/* WhatsApp Connection Card */}
          <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-cream-200">
              <div className="flex items-center space-x-2">
                <Smartphone className="w-5 h-5 text-terracotta-500" />
                <h3 className="font-serif text-lg font-bold text-terracotta-900">Status do WhatsApp</h3>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                  isConnected
                    ? 'bg-emerald-100 text-emerald-800'
                    : isQrReady || isConnecting
                    ? 'bg-amber-100 text-amber-800 animate-pulse'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {isConnected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5" /> Conectado (Online)
                  </>
                ) : isQrReady ? (
                  <>
                    <QrCode className="w-3.5 h-3.5" /> Escanear QR Code
                  </>
                ) : isConnecting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Conectando...
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" /> Desconectado
                  </>
                )}
              </span>
            </div>

            {/* QR Code Display Box */}
            <div className="flex flex-col items-center justify-center p-6 bg-cream-50 rounded-2xl border border-cream-200 min-h-[260px] text-center">
              {isConnected ? (
                <div className="space-y-3">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 border-2 border-emerald-400 flex items-center justify-center text-emerald-600 mx-auto">
                    <CheckCircle className="w-9 h-9" />
                  </div>
                  <div>
                    <h4 className="font-serif text-lg font-bold text-terracotta-900">
                      WhatsApp Conectado com Sucesso!
                    </h4>
                    <p className="text-xs text-warmGray-500 max-w-xs mt-1">
                      O Baileys está ativo e ouvindo mensagens. Seus clientes podem agendar horários automaticamente a qualquer momento.
                    </p>
                  </div>
                </div>
              ) : isQrReady && waStatus?.qrCode ? (
                <div className="space-y-3">
                  <div className="p-2 bg-white rounded-xl shadow-md border border-cream-300 inline-block">
                    <img
                      src={waStatus.qrCode}
                      alt="WhatsApp QR Code"
                      className="w-52 h-52 object-contain rounded-lg"
                    />
                  </div>
                  <p className="text-xs text-warmGray-600 font-medium">
                    Abra o WhatsApp no celular &gt; Aparelhos conectados &gt; Conectar um aparelho
                  </p>
                </div>
              ) : isConnecting ? (
                <div className="space-y-3">
                  <RefreshCw className="w-10 h-10 text-terracotta-500 animate-spin mx-auto" />
                  <p className="text-xs text-warmGray-600">Iniciando Baileys e gerando QR Code seguro...</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-full bg-cream-200 flex items-center justify-center text-warmGray-500 mx-auto">
                    <QrCode className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-terracotta-900">WhatsApp Desconectado</p>
                    <p className="text-xs text-warmGray-500 max-w-xs mt-0.5">
                      Clique no botão abaixo para gerar o QR Code e conectar o número do estúdio.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Control Buttons */}
            <div className="flex flex-wrap gap-2 pt-1">
              {!isConnected ? (
                <button
                  onClick={handleConnect}
                  disabled={loadingAction}
                  className="flex-1 flex items-center justify-center space-x-2 py-2.5 px-4 bg-terracotta-500 hover:bg-terracotta-600 text-white rounded-xl text-xs font-semibold shadow-md transition-all disabled:opacity-50"
                >
                  <Power className="w-4 h-4" />
                  <span>{loadingAction ? 'Aguarde...' : 'Conectar / Gerar QR'}</span>
                </button>
              ) : (
                <button
                  onClick={handleDisconnect}
                  disabled={loadingAction}
                  className="flex-1 flex items-center justify-center space-x-2 py-2.5 px-4 bg-warmGray-200 hover:bg-warmGray-300 text-warmGray-800 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                >
                  <WifiOff className="w-4 h-4" />
                  <span>Desconectar</span>
                </button>
              )}

              <button
                onClick={handleLogout}
                disabled={loadingAction}
                className="py-2.5 px-3 border border-cream-300 text-warmGray-600 hover:text-red-600 hover:bg-red-50 rounded-xl text-xs font-medium transition-colors"
                title="Limpar sessão"
              >
                Resetar Sessão
              </button>
            </div>
          </div>

          {/* Automatic Reminders (24h & 15-day maintenance) */}
          <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 pb-2 border-b border-cream-200">
              <BellRing className="w-4 h-4 text-terracotta-500" />
              <h3 className="font-serif text-base font-bold text-terracotta-900">
                Lembretes Automáticos (Cron Jobs)
              </h3>
            </div>
            <p className="text-xs text-warmGray-500 leading-relaxed">
              O sistema executa diariamente às <strong>08:30</strong> o disparo de confirmação de presença (24h antes) e aviso de manutenção preventiva de Alongamento e Banho de Gel (15 dias após o atendimento).
            </p>

            {reminderResult && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> Lembretes disparados com sucesso:
                </p>
                <p>• {reminderResult.reminders24hSent} lembretes de 24h enviados.</p>
                <p>• {reminderResult.maintenanceRemindersSent} avisos de manutenção de 15 dias enviados.</p>
              </div>
            )}

            <button
              onClick={handleTriggerReminders}
              disabled={loadingAction}
              className="w-full flex items-center justify-center space-x-2 py-2 px-3 bg-cream-100 hover:bg-cream-200 text-terracotta-900 rounded-xl text-xs font-semibold border border-cream-300 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-terracotta-600" />
              <span>Executar Disparo de Lembretes Agora (Teste)</span>
            </button>
          </div>

          {/* Paused Contacts (Option 4 - Falar com a Gislene) */}
          <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-cream-200">
              <div className="flex items-center space-x-2">
                <UserCheck className="w-4 h-4 text-terracotta-500" />
                <h3 className="font-serif text-base font-bold text-terracotta-900">
                  Conversas Pausadas (Atendimento Manual)
                </h3>
              </div>
              <span className="text-xs font-bold text-terracotta-700 bg-cream-100 px-2 py-0.5 rounded-full">
                {pausedContacts.length}
              </span>
            </div>

            {pausedContacts.length === 0 ? (
              <p className="text-xs text-warmGray-400 italic py-2">
                Nenhum cliente solicitou pausa no momento. O robô está atendendo normalmente.
              </p>
            ) : (
              <div className="space-y-2">
                {pausedContacts.map((contact) => (
                  <div
                    key={contact.phone}
                    className="p-3 bg-cream-50 rounded-xl border border-cream-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-terracotta-900">{contact.clientName}</p>
                      <p className="text-warmGray-500 font-mono text-[11px]">{contact.phone}</p>
                      <p className="text-warmGray-400 text-[10px] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-gold-500" />
                        Pausa até: {new Date(contact.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>

                    <button
                      onClick={() => handleUnpause(contact.phone)}
                      className="px-2.5 py-1 bg-terracotta-500 hover:bg-terracotta-600 text-white rounded-lg text-[11px] font-semibold transition-colors shadow-2xs"
                    >
                      Retomar Robô
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 cols): WhatsApp Web Chat Simulator */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-cream-300 shadow-sm overflow-hidden flex flex-col h-[700px]">
            {/* Simulator Header */}
            <div className="p-4 bg-[#075E54] text-white flex items-center justify-between shadow-xs">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-serif text-lg font-bold">
                  GO
                </div>
                <div>
                  <h4 className="font-bold text-sm leading-tight">Gislene Oliveira — Beauty Concept</h4>
                  <p className="text-[11px] text-white/80 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                    Online • Resposta instantânea (Simulador)
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded font-mono uppercase">
                  Passo: {simStep}
                </span>
                <button
                  onClick={handleResetSimulator}
                  title="Reiniciar conversa do zero"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-white"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Test Phone Bar */}
            <div className="px-4 py-2 bg-cream-100 border-b border-cream-200 flex items-center justify-between text-xs text-warmGray-600">
              <span className="font-medium">Telefone da Cliente de Teste:</span>
              <input
                type="text"
                value={simPhone}
                onChange={(e) => setSimPhone(e.target.value)}
                className="text-xs px-2 py-1 bg-white rounded border border-cream-300 font-mono focus:outline-none focus:border-terracotta-500"
              />
            </div>

            {/* Simulator Chat Body */}
            <div
              className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#E5DDD5]/50"
              style={{
                backgroundImage: `radial-gradient(#C5A059 0.5px, transparent 0.5px)`,
                backgroundSize: '16px 16px',
              }}
            >
              {simChat.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs shadow-xs relative leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-[#DCF8C6] text-gray-900 rounded-tr-none'
                        : 'bg-white text-gray-900 rounded-tl-none border border-cream-200'
                    }`}
                  >
                    {msg.text}
                    <span className="block text-[10px] text-gray-400 text-right mt-1 font-mono">
                      {msg.time}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Chat Quick Reply Chips */}
            <div className="px-4 py-2 bg-cream-50 border-t border-cream-200 flex items-center space-x-2 overflow-x-auto">
              <span className="text-[10px] text-warmGray-400 uppercase font-semibold">Atalhos:</span>
              {['1', '2', '3', '4', '0', 'menu'].map((chip) => (
                <button
                  key={chip}
                  onClick={() => setSimInput(chip)}
                  className="px-2.5 py-1 text-xs bg-white rounded-lg border border-cream-300 text-terracotta-800 font-bold hover:bg-cream-100 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Chat Input Bar */}
            <form onSubmit={handleSendSimMessage} className="p-3 bg-white border-t border-cream-200 flex items-center space-x-2">
              <input
                type="text"
                placeholder="Digite uma mensagem (ex: 1 para agendar, 0 para voltar)..."
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                className="flex-1 text-xs px-4 py-2.5 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-terracotta-500 text-white hover:bg-terracotta-600 shadow-sm transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
