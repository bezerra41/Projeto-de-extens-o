import React, { useState } from 'react';
import { Client } from '../types';
import { api } from '../services/api';
import { X, Phone, Calendar, Sparkles, MessageCircle, DollarSign, Save, Check } from 'lucide-react';

interface ClientDetailModalProps {
  client: Client | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const ClientDetailModal: React.FC<ClientDetailModalProps> = ({
  client,
  isOpen,
  onClose,
  onUpdated,
}) => {
  if (!isOpen || !client) return null;

  const [notes, setNotes] = useState(client.notes || '');
  const [name, setName] = useState(client.name);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      await api.updateClient(client.id, { name, notes });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
      onUpdated();
    } catch (err) {
      alert('Erro ao salvar observações da cliente');
    } finally {
      setSaving(false);
    }
  };

  const cleanPhone = client.phone.replace(/\D/g, '');
  const waLink = `https://wa.me/${cleanPhone}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-cream-300 w-full max-w-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-cream-50 border-b border-cream-200 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-full bg-terracotta-100 border border-terracotta-300 flex items-center justify-center text-terracotta-700 font-serif font-bold text-xl">
              {client.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="font-serif text-xl font-bold text-terracotta-900 bg-transparent border-b border-transparent hover:border-cream-300 focus:border-terracotta-500 focus:outline-none"
              />
              <p className="text-xs text-warmGray-500 flex items-center gap-2">
                <span>{client.phone}</span>
                <a
                  href={waLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-medium"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Abrir no WhatsApp
                </a>
              </p>
            </div>
          </div>

          <button onClick={onClose} className="p-1.5 text-warmGray-400 hover:text-terracotta-700 rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-cream-50 rounded-xl border border-cream-200 text-center">
              <span className="text-[11px] text-warmGray-500 block uppercase tracking-wider">Total Gasto</span>
              <span className="text-lg font-bold text-terracotta-700">
                R$ {(client.totalSpent || 0).toFixed(2)}
              </span>
            </div>
            <div className="p-3 bg-cream-50 rounded-xl border border-cream-200 text-center">
              <span className="text-[11px] text-warmGray-500 block uppercase tracking-wider">Total de Visitas</span>
              <span className="text-lg font-bold text-terracotta-700">{client.totalVisits || 0}</span>
            </div>
            <div className="p-3 bg-cream-50 rounded-xl border border-cream-200 text-center">
              <span className="text-[11px] text-warmGray-500 block uppercase tracking-wider">Última Visita</span>
              <span className="text-sm font-semibold text-warmGray-700">
                {client.lastVisitDate ? client.lastVisitDate.split('-').reverse().join('/') : 'Nenhuma'}
              </span>
            </div>
          </div>

          {/* Preferences and Notes (Special Feature requested for manicure!) */}
          <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-terracotta-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-gold-500" />
                Preferências e Observações da Cliente
              </label>
              {savedSuccess && (
                <span className="text-xs text-emerald-600 flex items-center gap-1 font-medium">
                  <Check className="w-3.5 h-3.5" /> Salvo!
                </span>
              )}
            </div>
            <p className="text-[11px] text-warmGray-500">
              Anote preferências de formato (amendoada, quadrada, bailarina), cutículas sensíveis, alergias ou detalhes importantes:
            </p>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Prefere formato amendoado fino. Cutículas muito finas e sensíveis. Gosta de esmaltes nude clássicos."
              className="w-full text-xs p-3 bg-white rounded-lg border border-amber-200 focus:outline-none focus:border-terracotta-500 resize-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={saving}
                className="flex items-center space-x-1.5 px-4 py-1.5 text-xs font-semibold bg-terracotta-500 text-white rounded-lg hover:bg-terracotta-600 transition-colors shadow-sm disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Salvando...' : 'Salvar Preferências'}</span>
              </button>
            </div>
          </div>

          {/* Appointment History */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-terracotta-900 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-terracotta-500" />
              Histórico de Procedimentos
            </h4>

            {client.appointments && client.appointments.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {client.appointments.map((app) => (
                  <div
                    key={app.id}
                    className="p-3 bg-cream-50 rounded-xl border border-cream-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-terracotta-900">{app.service?.name || 'Procedimento'}</p>
                      <p className="text-warmGray-500 text-[11px]">
                        {app.date.split('-').reverse().join('/')} às {app.startTime} - {app.endTime}
                      </p>
                      {app.notes && <p className="text-warmGray-400 text-[10px] italic">"{app.notes}"</p>}
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-terracotta-700 block">R$ {app.priceCharged.toFixed(2)}</span>
                      <span
                        className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          app.status === 'COMPLETED'
                            ? 'bg-purple-100 text-purple-800'
                            : app.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.status === 'CANCELLED'
                            ? 'bg-gray-100 text-gray-600'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {app.status === 'COMPLETED'
                          ? 'Concluído'
                          : app.status === 'CONFIRMED'
                          ? 'Confirmado'
                          : app.status === 'CANCELLED'
                          ? 'Cancelado'
                          : 'Pendente'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-warmGray-500 italic py-3 text-center bg-cream-50 rounded-xl">
                Nenhum histórico registrado ainda para esta cliente.
              </p>
            )}
          </div>
        </div>

        <div className="p-4 bg-cream-50 border-t border-cream-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-warmGray-600 hover:bg-cream-100 rounded-xl"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
