import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Appointment, ScheduleBlock, ClosedDay } from '../types';
import { AppointmentModal } from '../components/AppointmentModal';
import { BlockModal } from '../components/BlockModal';
import {
  format,
  addDays,
  subDays,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameDay,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Lock,
  Unlock,
  UtensilsCrossed,
  Sparkles,
  CheckCircle2,
  XCircle,
  Check,
  Edit2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

interface AgendaPageProps {
  lunchBlockedGlobal: boolean;
  onToggleLunchGlobal: () => void;
  onLunchChanged?: () => void;
}

export const AgendaPage: React.FC<AgendaPageProps> = ({
  lunchBlockedGlobal,
  onToggleLunchGlobal,
  onLunchChanged,
}) => {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [closedDays, setClosedDays] = useState<ClosedDay[]>([]);
  const [isDateLunchBlocked, setIsDateLunchBlocked] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  // Modals
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [appointmentToEdit, setAppointmentToEdit] = useState<Appointment | null>(null);
  const [newAppointmentSlot, setNewAppointmentSlot] = useState<{ date: string; time: string } | null>(null);

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    loadAgendaData();
  }, [selectedDate, viewMode, lunchBlockedGlobal]);

  const loadAgendaData = async () => {
    setLoading(true);
    try {
      const [closedList, lunchStatusData] = await Promise.all([
        api.getClosedDays(),
        api.getLunchStatus(selectedDateStr),
      ]);
      setClosedDays(closedList);
      setIsDateLunchBlocked(lunchStatusData.isBlocked);

      if (viewMode === 'day') {
        const [apps, blks] = await Promise.all([
          api.listAppointments({ date: selectedDateStr }),
          api.listBlocks(selectedDateStr),
        ]);
        setAppointments(apps);
        setBlocks(blks);
      } else {
        const start = format(startOfWeek(selectedDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const end = format(endOfWeek(selectedDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const [apps, blks] = await Promise.all([
          api.listAppointments({ startDate: start, endDate: end }),
          api.listBlocks(),
        ]);
        setAppointments(apps);
        setBlocks(blks);
      }
    } catch (error) {
      console.error('Error loading agenda:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrev = () => {
    setSelectedDate((prev) => (viewMode === 'day' ? subDays(prev, 1) : subDays(prev, 7)));
  };

  const handleNext = () => {
    setSelectedDate((prev) => (viewMode === 'day' ? addDays(prev, 1) : addDays(prev, 7)));
  };

  const handleToday = () => {
    setSelectedDate(new Date());
  };

  const handleStatusChange = async (appointmentId: string, newStatus: string) => {
    try {
      await api.updateAppointment(appointmentId, { status: newStatus });
      loadAgendaData();
    } catch (err: any) {
      alert(err.message || 'Erro ao atualizar status');
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (confirm('Deseja realmente cancelar este agendamento?')) {
      try {
        await api.cancelAppointment(appointmentId);
        loadAgendaData();
      } catch (err: any) {
        alert('Erro ao cancelar agendamento');
      }
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    if (confirm('Remover este bloqueio de horário?')) {
      try {
        await api.deleteBlock(blockId);
        loadAgendaData();
      } catch (err) {
        alert('Erro ao remover bloqueio');
      }
    }
  };

  // Toggle lunch specifically for the currently viewed date
  const handleToggleLunchForCurrentDate = async () => {
    try {
      const nextState = !isDateLunchBlocked;
      await api.toggleLunchBlock({
        date: selectedDateStr,
        enabled: nextState,
      });
      setIsDateLunchBlocked(nextState);
      if (onLunchChanged) onLunchChanged();
      loadAgendaData();
    } catch (err) {
      alert('Erro ao alternar almoço');
    }
  };

  // Reopen this day if marked as closed
  const handleReopenThisDate = async () => {
    try {
      await api.deleteClosedDay(selectedDateStr);
      loadAgendaData();
    } catch (err) {
      alert('Erro ao reabrir estúdio');
    }
  };

  // Check if current date is closed
  const currentClosedDay = closedDays.find((c) => c.date === selectedDateStr);

  // Timeline hours from 08:00 to 19:00
  const hours = [
    '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
    '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30', '19:00',
  ];

  // Days in week view (Monday to Saturday/Sunday)
  const weekDays = eachDayOfInterval({
    start: startOfWeek(selectedDate, { weekStartsOn: 1 }),
    end: endOfWeek(selectedDate, { weekStartsOn: 1 }),
  });

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-cream-300 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Date Navigation */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <button
            onClick={handleToday}
            className="px-3.5 py-1.5 rounded-xl border border-cream-300 bg-cream-50 text-terracotta-900 text-xs font-semibold hover:bg-cream-100 transition-colors"
          >
            Hoje
          </button>
          <div className="flex items-center space-x-1">
            <button
              onClick={handlePrev}
              className="p-1.5 rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-900 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-900 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <CalendarIcon className="w-4 h-4 text-terracotta-500" />
            <span className="font-serif text-lg font-bold text-terracotta-900 capitalize">
              {format(selectedDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </span>
            {currentClosedDay && (
              <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold border border-red-300">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> Fechado
              </span>
            )}
          </div>
        </div>

        {/* View Mode Toggle & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Day / Week Switch */}
          <div className="flex bg-cream-100 p-1 rounded-xl border border-cream-300">
            <button
              onClick={() => setViewMode('day')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'day' ? 'bg-white text-terracotta-900 shadow-sm' : 'text-warmGray-600 hover:text-terracotta-900'
              }`}
            >
              Dia
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'week' ? 'bg-white text-terracotta-900 shadow-sm' : 'text-warmGray-600 hover:text-terracotta-900'
              }`}
            >
              Semana
            </button>
          </div>

          {/* Quick Toggle Almoço for the Day (Sincronizado) */}
          <button
            onClick={handleToggleLunchForCurrentDate}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              isDateLunchBlocked
                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
            }`}
            title="Clique para alternar o almoço (12:00 às 13:00) deste dia"
          >
            <UtensilsCrossed className="w-3.5 h-3.5 text-terracotta-500" />
            <span>Almoço 12h:</span>
            <span className="font-bold flex items-center gap-1">
              {isDateLunchBlocked ? (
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

          {/* Block Time */}
          <button
            onClick={() => setBlockModalOpen(true)}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-cream-300 bg-cream-50 text-warmGray-700 hover:bg-cream-100 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-terracotta-500" />
            <span>Bloquear Horário</span>
          </button>

          {/* New Appointment Manual */}
          <button
            onClick={() => {
              setAppointmentToEdit(null);
              setNewAppointmentSlot(null);
              setAppointmentModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Agendamento</span>
          </button>
        </div>
      </div>

      {/* CLOSED DAY ALERT BANNER (If current date is marked closed with red dot) */}
      {currentClosedDay && (
        <div className="p-4 bg-red-50 border-2 border-red-300 rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center space-x-3">
            <span className="w-4 h-4 rounded-full bg-red-600 ring-4 ring-red-200 animate-pulse flex-shrink-0" />
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm text-red-950 uppercase tracking-wide">
                  Dia Fechado / Folga Cadastrada
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-red-200 text-red-900 font-semibold">
                  {currentClosedDay.reason}
                </span>
              </div>
              <p className="text-xs text-red-800 mt-0.5">
                O estúdio não abrirá nesta data. O robô do WhatsApp está bloqueado para oferecer horários deste dia aos clientes.
              </p>
            </div>
          </div>

          <button
            onClick={handleReopenThisDate}
            className="px-4 py-2 bg-white hover:bg-red-100 text-red-800 border border-red-300 rounded-xl text-xs font-bold transition-all shadow-2xs self-start sm:self-auto"
          >
            Reabrir Estúdio Neste Dia
          </button>
        </div>
      )}

      {/* Main Timeline View */}
      {viewMode === 'day' ? (
        /* DAY VIEW TIMELINE */
        <div className="bg-white rounded-2xl border border-cream-300 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-cream-200 pb-3">
            <div className="flex items-center space-x-2">
              <h2 className="font-serif text-lg font-bold text-terracotta-900">
                Linha do Tempo — {format(selectedDate, "dd/MM/yyyy (EEEE)", { locale: ptBR })}
              </h2>
              {currentClosedDay && (
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" title="Dia Fechado" />
              )}
            </div>

            <div className="flex items-center space-x-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Confirmado
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pendente
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> Concluído
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-gray-400" /> Cancelado
              </span>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-warmGray-400 text-sm">Carregando horários...</div>
          ) : (
            <div className="divide-y divide-cream-200">
              {hours.map((hour) => {
                const isLunchHour = hour === '12:00' || hour === '12:30';

                // Find appointments starting on this hour
                const matchingApps = appointments.filter((a) => {
                  return a.startTime === hour && a.status !== 'CANCELLED';
                });

                // Find custom blocks (exclude full-day blocks)
                const matchingBlocks = blocks.filter((b) => {
                  return b.startTime === hour && !(b.startTime === '00:00' && b.endTime === '23:59');
                });

                return (
                  <div
                    key={hour}
                    className={`py-2 px-2 flex items-start gap-4 transition-colors hover:bg-cream-50/50 ${
                      isLunchHour && isDateLunchBlocked ? 'bg-amber-50/30' : ''
                    }`}
                  >
                    {/* Time Label */}
                    <div className="w-16 font-mono text-xs font-semibold text-terracotta-800 pt-1 flex-shrink-0">
                      {hour}
                    </div>

                    {/* Content slot */}
                    <div className="flex-1 min-h-[44px] flex flex-wrap gap-2 items-center">
                      {/* Active Appointments */}
                      {matchingApps.map((app) => (
                        <div
                          key={app.id}
                          className={`flex-1 min-w-[260px] p-3 rounded-xl border shadow-xs transition-all ${
                            app.status === 'COMPLETED'
                              ? 'bg-purple-50 border-purple-200 text-purple-900'
                              : app.status === 'CONFIRMED'
                              ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                              : 'bg-amber-50 border-amber-200 text-amber-950'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">{app.client?.name || 'Cliente'}</span>
                                <span className="text-[11px] text-warmGray-500 font-mono">
                                  ({app.startTime} - {app.endTime})
                                </span>
                              </div>
                              <p className="text-xs font-medium text-terracotta-700 flex items-center gap-1 mt-0.5">
                                <Sparkles className="w-3 h-3 text-gold-500" />
                                {app.service?.name}
                              </p>
                              {app.notes && (
                                <p className="text-[11px] text-warmGray-600 italic mt-1 bg-white/60 px-2 py-0.5 rounded">
                                  "{app.notes}"
                                </p>
                              )}
                            </div>

                            <div className="text-right flex flex-col items-end">
                              <span className="font-bold text-xs">R$ {app.priceCharged.toFixed(2)}</span>
                              <div className="flex items-center space-x-1 mt-1">
                                {app.status !== 'COMPLETED' && (
                                  <button
                                    onClick={() => handleStatusChange(app.id, 'COMPLETED')}
                                    title="Marcar como Concluído"
                                    className="p-1 rounded bg-purple-100 text-purple-700 hover:bg-purple-200"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {app.status === 'PENDING' && (
                                  <button
                                    onClick={() => handleStatusChange(app.id, 'CONFIRMED')}
                                    title="Confirmar Agendamento"
                                    className="p-1 rounded bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setAppointmentToEdit(app);
                                    setAppointmentModalOpen(true);
                                  }}
                                  title="Editar"
                                  className="p-1 rounded bg-cream-200 text-terracotta-700 hover:bg-cream-300"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleCancelAppointment(app.id)}
                                  title="Cancelar"
                                  className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Schedule Blocks */}
                      {matchingBlocks.map((blk) => (
                        <div
                          key={blk.id}
                          className="flex-1 min-w-[240px] p-2.5 rounded-xl bg-warmGray-100 border border-warmGray-300 text-warmGray-700 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center space-x-2">
                            <Lock className="w-4 h-4 text-warmGray-500" />
                            <div>
                              <span className="font-semibold block">{blk.reason}</span>
                              <span className="text-[11px] font-mono text-warmGray-500">
                                {blk.startTime} às {blk.endTime}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteBlock(blk.id)}
                            className="p-1 text-warmGray-400 hover:text-red-600"
                            title="Remover bloqueio"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {/* Lunch block indicator */}
                      {isLunchHour && isDateLunchBlocked && matchingApps.length === 0 && matchingBlocks.length === 0 && (
                        <div className="flex items-center justify-between w-full px-3 py-1.5 rounded-lg bg-amber-100/70 border border-amber-300/80 text-amber-900 text-xs">
                          <div className="flex items-center space-x-2">
                            <UtensilsCrossed className="w-3.5 h-3.5 text-amber-700" />
                            <span className="font-medium">Intervalo de Almoço (12:00 às 13:00 Bloqueado)</span>
                          </div>
                          <button
                            onClick={handleToggleLunchForCurrentDate}
                            className="text-[11px] text-amber-800 underline font-semibold hover:text-amber-950"
                          >
                            Liberar para encaixe neste dia
                          </button>
                        </div>
                      )}

                      {/* Free slot action */}
                      {matchingApps.length === 0 && matchingBlocks.length === 0 && (!isLunchHour || !isDateLunchBlocked) && !currentClosedDay && (
                        <button
                          onClick={() => {
                            setAppointmentToEdit(null);
                            setNewAppointmentSlot({ date: selectedDateStr, time: hour });
                            setAppointmentModalOpen(true);
                          }}
                          className="opacity-0 hover:opacity-100 focus:opacity-100 text-[11px] text-terracotta-600 hover:bg-terracotta-50 px-2 py-1 rounded transition-opacity flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Agendar neste horário
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* WEEK VIEW (WITH CLOSED DAYS & RED DOTS) */
        <div className="bg-white rounded-2xl border border-cream-300 shadow-sm p-4 overflow-x-auto">
          <div className="grid grid-cols-7 gap-2 min-w-[900px]">
            {weekDays.map((day) => {
              const dayStr = format(day, 'yyyy-MM-dd');
              const isTodayDay = isSameDay(day, new Date());
              const isSelected = isSameDay(day, selectedDate);
              const dayApps = appointments.filter((a) => a.date === dayStr && a.status !== 'CANCELLED');
              const closedInfo = closedDays.find((c) => c.date === dayStr);
              const isClosed = Boolean(closedInfo);

              return (
                <div
                  key={dayStr}
                  onClick={() => {
                    setSelectedDate(day);
                    setViewMode('day');
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer min-h-[420px] flex flex-col ${
                    isClosed
                      ? 'border-red-300 bg-red-50/70'
                      : isSelected
                      ? 'border-terracotta-500 bg-cream-50'
                      : isTodayDay
                      ? 'border-gold-400 bg-gold-50/30'
                      : 'border-cream-200 bg-white hover:border-cream-300'
                  }`}
                >
                  <div className="text-center pb-2 border-b border-cream-200 mb-2 relative">
                    {/* RED DOT FOR CLOSED DAY */}
                    {isClosed && (
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-red-200 animate-pulse absolute top-0 right-0" title="Dia Fechado" />
                    )}

                    <p className="text-[11px] font-semibold text-warmGray-500 uppercase">
                      {format(day, 'EEE', { locale: ptBR })}
                    </p>
                    <p className={`text-base font-bold ${isClosed ? 'text-red-900' : isTodayDay ? 'text-terracotta-600' : 'text-terracotta-900'}`}>
                      {format(day, 'dd/MM')}
                    </p>

                    {isClosed ? (
                      <span className="inline-block mt-0.5 text-[10px] font-bold text-red-800 bg-red-200 px-1.5 py-0.5 rounded">
                        FECHADO
                      </span>
                    ) : (
                      <span className="text-[10px] text-warmGray-400">{dayApps.length} atendimentos</span>
                    )}
                  </div>

                  {isClosed ? (
                    <div className="flex-1 flex flex-col justify-center items-center text-center p-2 text-red-900 space-y-1">
                      <span className="w-3 h-3 rounded-full bg-red-500" />
                      <p className="text-xs font-bold leading-tight">{closedInfo?.reason || 'Dia Fechado'}</p>
                      <p className="text-[10px] text-red-700/80">Estúdio fechado nesta data</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5 flex-1 overflow-y-auto">
                      {dayApps.map((app) => (
                        <div
                          key={app.id}
                          className={`p-1.5 rounded-lg text-[11px] border leading-tight ${
                            app.status === 'COMPLETED'
                              ? 'bg-purple-50 border-purple-200 text-purple-900'
                              : app.status === 'CONFIRMED'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          <p className="font-bold">{app.startTime} - {app.client?.name}</p>
                          <p className="text-[10px] truncate opacity-90">{app.service?.name}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals */}
      <AppointmentModal
        isOpen={appointmentModalOpen}
        onClose={() => setAppointmentModalOpen(false)}
        onSaved={loadAgendaData}
        initialDate={newAppointmentSlot?.date || selectedDateStr}
        initialTime={newAppointmentSlot?.time || '09:00'}
        appointmentToEdit={appointmentToEdit}
      />

      <BlockModal
        isOpen={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        onSaved={loadAgendaData}
        initialDate={selectedDateStr}
      />
    </div>
  );
};
