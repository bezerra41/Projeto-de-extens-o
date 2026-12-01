import React, { useState } from 'react';
import { api } from '../services/api';
import { X, Lock, Calendar, Clock, AlertCircle } from 'lucide-react';

interface BlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialDate?: string;
}

export const BlockModal: React.FC<BlockModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  initialDate,
}) => {
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [reason, setReason] = useState('Almoço / Intervalo');
  const [isRecurring, setIsRecurring] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.createBlock({
        date: isRecurring ? undefined : date,
        startTime,
        endTime,
        reason,
        isRecurring,
        dayOfWeek: isRecurring ? new Date(date).getDay() : undefined,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Erro ao criar bloqueio de horário');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-cream-300 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-cream-50 border-b border-cream-200">
          <div className="flex items-center space-x-2">
            <Lock className="w-5 h-5 text-terracotta-500" />
            <h3 className="font-serif text-lg font-bold text-terracotta-900">Bloquear Horário na Agenda</h3>
          </div>
          <button onClick={onClose} className="p-1 text-warmGray-400 hover:text-terracotta-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-terracotta-500" /> Data do Bloqueio
            </label>
            <input
              type="date"
              required
              disabled={isRecurring}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" /> Horário Início
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" /> Horário Fim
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

          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Motivo do Bloqueio</label>
            <input
              type="text"
              required
              placeholder="Ex: Almoço, Compromisso Médico, Curso, Folga..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="recurring"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="rounded text-terracotta-500 focus:ring-terracotta-500"
            />
            <label htmlFor="recurring" className="text-xs text-warmGray-600">
              Repetir semanalmente neste mesmo dia
            </label>
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-cream-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-warmGray-600 hover:bg-cream-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl shadow-md disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Confirmar Bloqueio'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
