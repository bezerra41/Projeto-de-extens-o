import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Appointment, Client, Service } from '../types';
import { X, Calendar, Clock, DollarSign, User, FileText, AlertCircle, Check } from 'lucide-react';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialDate?: string;
  initialTime?: string;
  appointmentToEdit?: Appointment | null;
}

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  initialDate,
  initialTime,
  appointmentToEdit,
}) => {
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [priceCharged, setPriceCharged] = useState<number>(0);
  const [status, setStatus] = useState<'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED'>('CONFIRMED');
  const [notes, setNotes] = useState('');
  const [isNewClient, setIsNewClient] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, appointmentToEdit, initialDate, initialTime]);

  const loadInitialData = async () => {
    try {
      const [clientsData, servicesData] = await Promise.all([
        api.listClients(),
        api.listServices(undefined, true),
      ]);
      setClients(clientsData);
      setServices(servicesData);

      if (appointmentToEdit) {
        setSelectedClientId(appointmentToEdit.clientId);
        setSelectedServiceId(appointmentToEdit.serviceId);
        setDate(appointmentToEdit.date);
        setStartTime(appointmentToEdit.startTime);
        setEndTime(appointmentToEdit.endTime);
        setPriceCharged(appointmentToEdit.priceCharged);
        setStatus(appointmentToEdit.status);
        setNotes(appointmentToEdit.notes || '');
        setIsNewClient(false);
      } else {
        const todayStr = initialDate || new Date().toISOString().slice(0, 10);
        setDate(todayStr);
        setStartTime(initialTime || '09:00');
        setSelectedClientId('');
        setNewClientName('');
        setNewClientPhone('');
        setIsNewClient(false);
        setNotes('');
        setStatus('CONFIRMED');

        if (servicesData.length > 0) {
          const firstService = servicesData[0];
          setSelectedServiceId(firstService.id);
          setPriceCharged(firstService.price);
          calculateEndTime(initialTime || '09:00', firstService.durationMinutes);
        }
      }
    } catch (err: any) {
      setError('Erro ao carregar dados do formulário');
    }
  };

  const calculateEndTime = (start: string, durationMin: number) => {
    const [h, m] = start.split(':').map(Number);
    const totalMin = h * 60 + m + durationMin;
    const endH = Math.floor(totalMin / 60);
    const endM = totalMin % 60;
    const formatted = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    setEndTime(formatted);
  };

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const s = services.find((serv) => serv.id === serviceId);
    if (s) {
      setPriceCharged(s.price);
      calculateEndTime(startTime, s.durationMinutes);
    }
  };

  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
    const s = services.find((serv) => serv.id === selectedServiceId);
    if (s) {
      calculateEndTime(newStartTime, s.durationMinutes);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (appointmentToEdit) {
        await api.updateAppointment(appointmentToEdit.id, {
          serviceId: selectedServiceId,
          date,
          startTime,
          endTime,
          priceCharged: Number(priceCharged),
          status,
          notes,
        });
      } else {
        await api.createAppointment({
          clientId: isNewClient ? undefined : selectedClientId,
          clientName: isNewClient ? newClientName : undefined,
          clientPhone: isNewClient ? newClientPhone : undefined,
          serviceId: selectedServiceId,
          date,
          startTime,
          endTime,
          priceCharged: Number(priceCharged),
          status,
          notes,
          source: 'MANUAL',
        });
      }

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar agendamento');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-cream-300 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-cream-50 border-b border-cream-200">
          <div>
            <h3 className="font-serif text-xl font-bold text-terracotta-900">
              {appointmentToEdit ? 'Editar Agendamento' : 'Novo Agendamento Manual'}
            </h3>
            <p className="text-xs text-warmGray-500">
              {appointmentToEdit ? 'Altere os dados do procedimento' : 'Marque um horário para uma cliente'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-warmGray-400 hover:text-terracotta-700 hover:bg-cream-200/50 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Client Selection */}
          {!appointmentToEdit && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-terracotta-900 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-terracotta-500" />
                  Cliente
                </label>
                <button
                  type="button"
                  onClick={() => setIsNewClient(!isNewClient)}
                  className="text-xs text-terracotta-600 hover:underline font-medium"
                >
                  {isNewClient ? 'Selecionar cliente existente' : '+ Cadastrar nova cliente'}
                </button>
              </div>

              {isNewClient ? (
                <div className="grid grid-cols-2 gap-2 p-3 bg-cream-50 rounded-xl border border-cream-300">
                  <div>
                    <label className="text-[11px] text-warmGray-500 block mb-1">Nome Completo</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Ana Luiza"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white rounded-lg border border-cream-300 focus:outline-none focus:border-terracotta-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-warmGray-500 block mb-1">WhatsApp</label>
                    <input
                      type="text"
                      required
                      placeholder="11999999999"
                      value={newClientPhone}
                      onChange={(e) => setNewClientPhone(e.target.value)}
                      className="w-full text-xs px-3 py-2 bg-white rounded-lg border border-cream-300 focus:outline-none focus:border-terracotta-500"
                    />
                  </div>
                </div>
              ) : (
                <select
                  required
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 text-terracotta-900 font-medium"
                >
                  <option value="">Selecione uma cliente...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Service Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-terracotta-900 uppercase tracking-wider">
              Procedimento / Serviço
            </label>
            <select
              required
              value={selectedServiceId}
              onChange={(e) => handleServiceChange(e.target.value)}
              className="w-full text-xs px-3 py-2.5 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 text-terracotta-900 font-medium"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — R$ {s.price.toFixed(2)} ({s.durationMinutes} min)
                </option>
              ))}
            </select>
          </div>

          {/* Date and Time Fields */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-terracotta-900 flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-terracotta-500" /> Data
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-terracotta-900 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" /> Início
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-terracotta-900 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" /> Término
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              />
            </div>
          </div>

          {/* Price and Status */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-terracotta-900 flex items-center gap-1 mb-1">
                <DollarSign className="w-3.5 h-3.5 text-gold-500" /> Valor Cobrado (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={priceCharged}
                onChange={(e) => setPriceCharged(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              >
                <option value="CONFIRMED">Confirmado</option>
                <option value="PENDING">Pendente</option>
                <option value="COMPLETED">Concluído</option>
                <option value="CANCELLED">Cancelado</option>
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-terracotta-900 flex items-center gap-1 mb-1">
              <FileText className="w-3.5 h-3.5 text-terracotta-500" /> Observações do Atendimento
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Alongamento amendoado, cutícula sensível, cliente pontual..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end space-x-3 border-t border-cream-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-warmGray-600 hover:bg-cream-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-1.5 px-5 py-2 rounded-xl text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 shadow-md transition-all disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{loading ? 'Salvando...' : 'Salvar Agendamento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
