import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Client } from '../types';
import { ClientDetailModal } from '../components/ClientDetailModal';
import {
  Users,
  Search,
  MessageCircle,
  Sparkles,
  Calendar,
  DollarSign,
  Plus,
  Edit3,
  Check,
  ChevronRight,
} from 'lucide-react';

export const ClientsPage: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientDetailModalOpen, setClientDetailModalOpen] = useState(false);
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState('');

  useEffect(() => {
    loadClients();
  }, [search]);

  const loadClients = async () => {
    setLoading(true);
    try {
      const data = await api.listClients(search);
      setClients(data);
    } catch (err) {
      console.error('Error loading clients:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAppointment({
        clientName: newName,
        clientPhone: newPhone,
      });
      // Or client directly
      setNewClientModalOpen(false);
      setNewName('');
      setNewPhone('');
      setNewNotes('');
      loadClients();
    } catch (err: any) {
      alert(err.message || 'Erro ao cadastrar cliente');
    }
  };

  const handleSaveNotesInline = async (clientId: string) => {
    try {
      await api.updateClient(clientId, { notes: tempNotes });
      setEditingNotesId(null);
      loadClients();
    } catch (err) {
      alert('Erro ao atualizar observações');
    }
  };

  const totalClients = clients.length;
  const totalRevenue = clients.reduce((sum, c) => sum + (c.totalSpent || 0), 0);
  const averageSpent = totalClients > 0 ? totalRevenue / totalClients : 0;

  return (
    <div className="space-y-6">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-terracotta-900">Gestão de Clientes (CRM)</h2>
          <p className="text-xs text-warmGray-500">
            Acompanhe o perfil, histórico de procedimentos e preferências de cada cliente
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 text-warmGray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nome, telefone ou unhas..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 text-xs bg-white rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 w-64 shadow-xs"
            />
          </div>

          <button
            onClick={() => setNewClientModalOpen(true)}
            className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl shadow-sm transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Cliente</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-cream-300 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-terracotta-100 flex items-center justify-center text-terracotta-700">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-warmGray-500 uppercase tracking-wider block">
              Total de Clientes
            </span>
            <span className="text-xl font-bold text-terracotta-900">{totalClients}</span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-cream-300 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gold-100 flex items-center justify-center text-gold-700">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-warmGray-500 uppercase tracking-wider block">
              Faturamento Acumulado
            </span>
            <span className="text-xl font-bold text-terracotta-900">R$ {totalRevenue.toFixed(2)}</span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-cream-300 shadow-xs flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-cream-200 flex items-center justify-center text-terracotta-700">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-warmGray-500 uppercase tracking-wider block">
              Ticket Médio por Cliente
            </span>
            <span className="text-xl font-bold text-terracotta-900">R$ {averageSpent.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Clients List / Cards */}
      <div className="bg-white rounded-2xl border border-cream-300 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-warmGray-400 text-sm">Carregando clientes...</div>
        ) : clients.length === 0 ? (
          <div className="py-16 text-center text-warmGray-500 text-sm">
            Nenhuma cliente encontrada com os termos informados.
          </div>
        ) : (
          <div className="divide-y divide-cream-200">
            {clients.map((client) => {
              const cleanPhone = client.phone.replace(/\D/g, '');
              const waLink = `https://wa.me/${cleanPhone}`;
              const isEditing = editingNotesId === client.id;

              return (
                <div
                  key={client.id}
                  className="p-5 hover:bg-cream-50/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  {/* Left: Avatar + Contact Info */}
                  <div className="flex items-start space-x-3 min-w-[260px]">
                    <div className="w-11 h-11 rounded-full bg-terracotta-100 border border-terracotta-300 flex items-center justify-center text-terracotta-800 font-serif font-bold text-lg flex-shrink-0">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="font-serif text-base font-bold text-terracotta-900">{client.name}</h4>
                      <div className="flex items-center space-x-2 text-xs text-warmGray-500 mt-0.5">
                        <span>{client.phone}</span>
                        <span>•</span>
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-medium"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-3 text-[11px] text-warmGray-500 mt-1.5 font-medium">
                        <span className="text-terracotta-700 font-semibold">
                          Total: R$ {(client.totalSpent || 0).toFixed(2)}
                        </span>
                        <span>{client.totalVisits || 0} visitas</span>
                        {client.lastVisitDate && (
                          <span>Última: {client.lastVisitDate.split('-').reverse().join('/')}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle: Preferences & Notes (Important for manicure!) */}
                  <div className="flex-1 max-w-lg bg-cream-50/70 p-2.5 rounded-xl border border-cream-200 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-terracotta-800 flex items-center gap-1 text-[11px]">
                        <Sparkles className="w-3 h-3 text-gold-500" /> Preferências & Observações:
                      </span>
                      {!isEditing && (
                        <button
                          onClick={() => {
                            setEditingNotesId(client.id);
                            setTempNotes(client.notes || '');
                          }}
                          className="text-[10px] text-terracotta-600 hover:underline flex items-center gap-1"
                        >
                          <Edit3 className="w-2.5 h-2.5" /> Editar
                        </button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="space-y-1.5">
                        <textarea
                          rows={2}
                          value={tempNotes}
                          onChange={(e) => setTempNotes(e.target.value)}
                          placeholder="Ex: prefere formato amendoado, cutícula fina..."
                          className="w-full text-xs p-2 bg-white rounded border border-terracotta-400 focus:outline-none resize-none"
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => setEditingNotesId(null)}
                            className="px-2 py-0.5 text-[10px] rounded text-warmGray-500 hover:bg-cream-200"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => handleSaveNotesInline(client.id)}
                            className="px-2.5 py-0.5 text-[10px] rounded bg-terracotta-500 text-white font-medium hover:bg-terracotta-600 flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Salvar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-warmGray-600 text-xs italic">
                        {client.notes || 'Nenhuma observação cadastrada (ex: formato amendoado, alergias...)'}
                      </p>
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center justify-end">
                    <button
                      onClick={async () => {
                        const fullClient = await api.getClient(client.id);
                        setSelectedClient(fullClient);
                        setClientDetailModalOpen(true);
                      }}
                      className="flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-cream-300 bg-white text-terracotta-800 hover:bg-cream-100 text-xs font-semibold shadow-2xs transition-all"
                    >
                      <span>Ver Histórico</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Client Detail Modal */}
      <ClientDetailModal
        client={selectedClient}
        isOpen={clientDetailModalOpen}
        onClose={() => setClientDetailModalOpen(false)}
        onUpdated={loadClients}
      />
    </div>
  );
};
