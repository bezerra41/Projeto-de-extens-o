import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { BusinessHoursConfig, ClosedDay } from '../types';
import {
  Clock,
  Save,
  Check,
  UtensilsCrossed,
  Store,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  AlertCircle,
  HelpCircle,
  X,
} from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

export const SettingsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Business Hours
  const [businessHours, setBusinessHours] = useState<BusinessHoursConfig>({
    1: { active: true, start: '08:00', end: '19:00' },
    2: { active: true, start: '08:00', end: '19:00' },
    3: { active: true, start: '08:00', end: '19:00' },
    4: { active: true, start: '08:00', end: '19:00' },
    5: { active: true, start: '08:00', end: '19:00' },
    6: { active: true, start: '08:00', end: '19:00' },
    0: { active: false, start: '09:00', end: '14:00' },
  });

  // Studio & Lunch Settings
  const [studioName, setStudioName] = useState('Gislene Oliveira — Beauty Concept');
  const [studioPhone, setStudioPhone] = useState('(11) 98765-4321');
  const [lunchBlockDefault, setLunchBlockDefault] = useState(true);
  const [lunchStart, setLunchStart] = useState('12:00');
  const [lunchEnd, setLunchEnd] = useState('13:00');
  const [botPauseHours, setBotPauseHours] = useState('4');

  // Closed Days Calendar State
  const [closedDays, setClosedDays] = useState<ClosedDay[]>([]);
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [closedDayModalOpen, setClosedDayModalOpen] = useState(false);
  const [selectedDateToClose, setSelectedDateToClose] = useState<string>('');
  const [closeReason, setCloseReason] = useState<string>('Aniversário da minha filha');
  const [actionLoading, setActionLoading] = useState(false);

  const daysMap = [
    { key: 1, name: 'Segunda-feira' },
    { key: 2, name: 'Terça-feira' },
    { key: 3, name: 'Quarta-feira' },
    { key: 4, name: 'Quinta-feira' },
    { key: 5, name: 'Sexta-feira' },
    { key: 6, name: 'Sábado' },
    { key: 0, name: 'Domingo' },
  ];

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const [data, closed] = await Promise.all([
        api.getSettings(),
        api.getClosedDays(),
      ]);

      if (data.business_hours) setBusinessHours(data.business_hours);
      if (data.studio_name) setStudioName(data.studio_name);
      if (data.studio_phone) setStudioPhone(data.studio_phone);
      if (data.lunch_block_enabled !== undefined) {
        setLunchBlockDefault(data.lunch_block_enabled === 'true');
      }
      if (data.lunch_start) setLunchStart(data.lunch_start);
      if (data.lunch_end) setLunchEnd(data.lunch_end);
      if (data.bot_pause_hours) setBotPauseHours(data.bot_pause_hours);

      setClosedDays(closed);
    } catch (err) {
      console.error('Error loading settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDayChange = (dayKey: number, field: string, value: any) => {
    setBusinessHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      await Promise.all([
        api.updateSetting('business_hours', businessHours, 'Horários de atendimento por dia'),
        api.updateSetting('studio_name', studioName, 'Nome do estúdio'),
        api.updateSetting('studio_phone', studioPhone, 'WhatsApp do estúdio'),
        api.updateSetting('lunch_block_enabled', lunchBlockDefault ? 'true' : 'false', 'Bloqueio padrão de almoço'),
        api.updateSetting('lunch_start', lunchStart, 'Horário inicial de almoço'),
        api.updateSetting('lunch_end', lunchEnd, 'Horário final de almoço'),
        api.updateSetting('bot_pause_hours', botPauseHours, 'Horas de pausa do robô ao falar com manicure'),
      ]);

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  // Calendar navigation
  const handlePrevMonth = () => setCalendarMonth((prev) => subMonths(prev, 1));
  const handleNextMonth = () => setCalendarMonth((prev) => addMonths(prev, 1));
  const handleTodayMonth = () => setCalendarMonth(new Date());

  // Click on a day tile
  const handleDayClick = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const existing = closedDays.find((c) => c.date === dateStr);

    if (existing) {
      // Reopen day
      handleReopenDay(dateStr);
    } else {
      // Open modal to mark as closed with custom reason
      setSelectedDateToClose(dateStr);
      setCloseReason('Folga / Dia Fechado');
      setClosedDayModalOpen(true);
    }
  };

  const handleConfirmCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDateToClose) return;

    setActionLoading(true);
    try {
      await api.toggleClosedDay(selectedDateToClose, closeReason);
      const updated = await api.getClosedDays();
      setClosedDays(updated);
      setClosedDayModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'Erro ao fechar data');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReopenDay = async (dateStr: string) => {
    if (confirm(`Deseja reabrir o estúdio no dia ${dateStr.split('-').reverse().join('/')}?`)) {
      setActionLoading(true);
      try {
        await api.deleteClosedDay(dateStr);
        const updated = await api.getClosedDays();
        setClosedDays(updated);
      } catch (err: any) {
        alert(err.message || 'Erro ao reabrir data');
      } finally {
        setActionLoading(false);
      }
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-warmGray-400 text-sm">Carregando configurações...</div>;
  }

  // Days matrix for the calendar month
  const monthStart = startOfMonth(calendarMonth);
  const monthEnd = endOfMonth(calendarMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 }); // Sunday
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const calendarDays = eachDayOfInterval({ start: calStart, end: calEnd });

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-terracotta-900">Configurações Gerais & Horários</h2>
          <p className="text-xs text-warmGray-500">
            Ajuste horários de atendimento, calendário de folgas/dias fechados e parâmetros do WhatsApp
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl shadow-md transition-all self-start sm:self-auto disabled:opacity-50"
        >
          {savedSuccess ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Salvando...' : savedSuccess ? 'Salvo com Sucesso!' : 'Salvar Alterações'}</span>
        </button>
      </div>

      {/* 1. CALENDÁRIO DE DIAS FECHADOS & FOLGAS (NOVA FUNCIONALIDADE) */}
      <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-cream-200 gap-3">
          <div className="flex items-center space-x-2">
            <CalendarIcon className="w-5 h-5 text-terracotta-500" />
            <div>
              <h3 className="font-serif text-lg font-bold text-terracotta-900">
                Calendário de Dias Fechados & Feriados
              </h3>
              <p className="text-xs text-warmGray-500">
                Clique em qualquer dia que <strong>não irá abrir</strong> (ex: aniversário da filha, cursos, feriados). O dia receberá uma <strong>bolinha vermelha</strong> e nenhum horário será oferecido nem no painel nem no WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleTodayMonth}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-800"
            >
              Mês Atual
            </button>
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-serif text-sm font-bold text-terracotta-900 min-w-[120px] text-center capitalize">
                {format(calendarMonth, 'MMMM yyyy', { locale: ptBR })}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center space-x-4 text-xs text-warmGray-600 bg-cream-50 p-2.5 rounded-xl border border-cream-200">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-red-500 ring-2 ring-red-200 inline-block animate-pulse" />
            <strong className="text-red-700">Bolinha Vermelha:</strong> Dia Marcado como Fechado (Clique para reabrir)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Dia Aberto / Normal (Clique para fechar)
          </span>
        </div>

        {/* Interactive Month Grid */}
        <div className="border border-cream-200 rounded-2xl overflow-hidden">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 bg-cream-100/70 border-b border-cream-200 text-center py-2 text-xs font-bold text-terracotta-900">
            <span>Dom</span>
            <span>Seg</span>
            <span>Ter</span>
            <span>Qua</span>
            <span>Qui</span>
            <span>Sex</span>
            <span>Sáb</span>
          </div>

          {/* Days */}
          <div className="grid grid-cols-7 divide-x divide-y divide-cream-200 bg-white">
            {calendarDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const isCurrentMonth = isSameMonth(day, calendarMonth);
              const closedInfo = closedDays.find((c) => c.date === dateStr);
              const isClosed = Boolean(closedInfo);
              const isDayToday = isToday(day);

              return (
                <div
                  key={dateStr}
                  onClick={() => handleDayClick(day)}
                  className={`min-h-[85px] p-2 transition-all cursor-pointer relative flex flex-col justify-between select-none ${
                    !isCurrentMonth
                      ? 'bg-cream-50/40 text-warmGray-300 opacity-60'
                      : isClosed
                      ? 'bg-red-50/90 text-red-950 hover:bg-red-100/90'
                      : 'hover:bg-cream-100/60 text-terracotta-900'
                  }`}
                  title={
                    isClosed
                      ? `Fechado: ${closedInfo?.reason || 'Folga'}. Clique para reabrir este dia.`
                      : `Aberto. Clique para marcar como fechado.`
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        isDayToday
                          ? 'bg-terracotta-500 text-white shadow-xs'
                          : isClosed
                          ? 'text-red-900'
                          : ''
                      }`}
                    >
                      {format(day, 'd')}
                    </span>

                    {/* RED DOT (Bolinha Vermelha solicitada pelo usuário!) */}
                    {isClosed && (
                      <div className="flex items-center space-x-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-600 ring-4 ring-red-200 animate-pulse" />
                      </div>
                    )}
                  </div>

                  {isClosed && (
                    <div className="mt-1">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-200/80 text-red-900 border border-red-300 truncate max-w-full">
                        {closedInfo?.reason || 'Fechado'}
                      </span>
                    </div>
                  )}

                  {!isClosed && isCurrentMonth && (
                    <span className="text-[10px] text-warmGray-400 opacity-0 group-hover:opacity-100 hover:text-terracotta-600">
                      + Fechar
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Closed Days List Summary */}
        <div className="pt-2">
          <h4 className="text-xs font-bold text-terracotta-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            Dias Específicos Fechados Cadastrados ({closedDays.length})
          </h4>

          {closedDays.length === 0 ? (
            <p className="text-xs text-warmGray-500 italic py-2 bg-cream-50 px-3 rounded-xl border border-cream-200">
              Nenhum dia fechado específico cadastrado no momento. Clique em qualquer data no calendário acima para marcar folgas ou feriados.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {closedDays.map((c) => {
                const parts = c.date.split('-');
                const formatted = `${parts[2]}/${parts[1]}/${parts[0]}`;

                return (
                  <div
                    key={c.id}
                    className="p-3 bg-red-50/80 border border-red-200 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" />
                      <div>
                        <span className="font-bold text-red-950 block">{formatted}</span>
                        <span className="text-[11px] text-red-800/80 truncate block max-w-[170px]">
                          {c.reason}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleReopenDay(c.date)}
                      className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      title="Reabrir este dia"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. LUNCH & INTERVAL SETTINGS (CORREÇÃO DA SINCRONIZAÇÃO) */}
      <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-cream-200">
          <div className="flex items-center space-x-2">
            <UtensilsCrossed className="w-5 h-5 text-terracotta-500" />
            <div>
              <h3 className="font-serif text-lg font-bold text-terracotta-900">
                Horário de Almoço (12:00 às 13:00)
              </h3>
              <p className="text-xs text-warmGray-500">
                Configure se o almoço deve ficar bloqueado por padrão ou livre para encaixes
              </p>
            </div>
          </div>

          {/* Default lunch toggle */}
          <div className="flex items-center space-x-2 bg-cream-50 px-3.5 py-1.5 rounded-xl border border-cream-300">
            <span className="text-xs font-semibold text-terracotta-900">Bloquear Almoço por Padrão:</span>
            <button
              type="button"
              onClick={() => setLunchBlockDefault(!lunchBlockDefault)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                lunchBlockDefault ? 'bg-amber-600' : 'bg-gray-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  lunchBlockDefault ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-xs font-bold text-terracotta-700">
              {lunchBlockDefault ? 'Sim (Bloqueado)' : 'Não (Livre)'}
            </span>
          </div>
        </div>

        <p className="text-xs text-warmGray-500 leading-relaxed">
          O botão rápido de <strong>"Almoço 12h: Bloqueado / Liberado"</strong> presente no topo do painel e na agenda do dia conversa em tempo real com esta configuração e permite alternar o almoço de qualquer dia específico com 1 clique.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md pt-1">
          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Início do Almoço</label>
            <input
              type="time"
              value={lunchStart}
              onChange={(e) => setLunchStart(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Fim do Almoço</label>
            <input
              type="time"
              value={lunchEnd}
              onChange={(e) => setLunchEnd(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>
        </div>
      </div>

      {/* 3. BUSINESS HOURS SETTINGS */}
      <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 pb-3 border-b border-cream-200">
          <Clock className="w-5 h-5 text-terracotta-500" />
          <h3 className="font-serif text-lg font-bold text-terracotta-900">
            Horário de Atendimento por Dia da Semana
          </h3>
        </div>
        <p className="text-xs text-warmGray-500">
          Defina em quais dias da semana o estúdio opera regularmente e o horário de expediente (padrão 08:00 às 19:00).
        </p>

        <div className="divide-y divide-cream-200">
          {daysMap.map((d) => {
            const config = businessHours[d.key] || { active: true, start: '08:00', end: '19:00' };

            return (
              <div key={d.key} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3 w-44">
                  <input
                    type="checkbox"
                    id={`day-${d.key}`}
                    checked={config.active}
                    onChange={(e) => handleDayChange(d.key, 'active', e.target.checked)}
                    className="rounded text-terracotta-500 focus:ring-terracotta-500"
                  />
                  <label
                    htmlFor={`day-${d.key}`}
                    className={`text-xs font-semibold ${
                      config.active ? 'text-terracotta-900' : 'text-warmGray-400 line-through'
                    }`}
                  >
                    {d.name}
                  </label>
                </div>

                <div className="flex items-center space-x-3">
                  <span className="text-xs text-warmGray-500">Das</span>
                  <input
                    type="time"
                    disabled={!config.active}
                    value={config.start}
                    onChange={(e) => handleDayChange(d.key, 'start', e.target.value)}
                    className="text-xs px-2.5 py-1.5 bg-cream-50 rounded-lg border border-cream-300 focus:outline-none focus:border-terracotta-500 disabled:opacity-40"
                  />
                  <span className="text-xs text-warmGray-500">às</span>
                  <input
                    type="time"
                    disabled={!config.active}
                    value={config.end}
                    onChange={(e) => handleDayChange(d.key, 'end', e.target.value)}
                    className="text-xs px-2.5 py-1.5 bg-cream-50 rounded-lg border border-cream-300 focus:outline-none focus:border-terracotta-500 disabled:opacity-40"
                  />
                  {!config.active && (
                    <span className="text-[11px] text-warmGray-400 font-medium pl-2">Fechado</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. STUDIO & BOT SETTINGS */}
      <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 pb-3 border-b border-cream-200">
          <Store className="w-5 h-5 text-terracotta-500" />
          <h3 className="font-serif text-lg font-bold text-terracotta-900">
            Dados do Estúdio & Parâmetros do WhatsApp
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Nome do Estúdio</label>
            <input
              type="text"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">WhatsApp de Contato</label>
            <input
              type="text"
              value={studioPhone}
              onChange={(e) => setStudioPhone(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">
              Pausa do Robô ao Falar com a Gislene (horas)
            </label>
            <input
              type="number"
              min="1"
              max="48"
              value={botPauseHours}
              onChange={(e) => setBotPauseHours(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
            <span className="text-[11px] text-warmGray-400 mt-1 block">
              Ao selecionar opção 4 no WhatsApp, o robô silencia por esse período para a manicure conversar pessoalmente.
            </span>
          </div>
        </div>
      </div>

      {/* Modal to specify reason when marking day as closed */}
      {closedDayModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-cream-300 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-red-50 border-b border-red-200 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-red-500 ring-4 ring-red-200 animate-pulse" />
                <h3 className="font-serif text-lg font-bold text-red-950">Marcar Dia como Fechado</h3>
              </div>
              <button
                type="button"
                onClick={() => setClosedDayModalOpen(false)}
                className="p-1 text-warmGray-400 hover:text-red-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <span className="text-xs text-warmGray-500 block mb-1">Data Selecionada:</span>
                <span className="font-serif text-lg font-bold text-terracotta-900">
                  {selectedDateToClose.split('-').reverse().join('/')}
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-terracotta-900 mb-1 block">
                  Motivo do Fechamento / Folga:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Aniversário da minha filha, Feriado, Curso, Viagem..."
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
                />
              </div>

              <div className="flex items-center space-x-2 text-[11px] text-warmGray-500">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  O robô do WhatsApp não oferecerá esta data aos clientes e o dia ficará marcado com uma bolinha vermelha no painel.
                </span>
              </div>

              <div className="pt-3 flex justify-end space-x-2 border-t border-cream-200">
                <button
                  type="button"
                  onClick={() => setClosedDayModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-warmGray-600 hover:bg-cream-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCloseDay}
                  disabled={actionLoading}
                  className="px-5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-md disabled:opacity-50 flex items-center space-x-1"
                >
                  <span className="w-2 h-2 rounded-full bg-white" />
                  <span>{actionLoading ? 'Gravando...' : 'Confirmar Fechamento'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
