import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Service } from '../types';
import { ServiceModal } from '../components/ServiceModal';
import {
  Sparkles,
  Plus,
  Clock,
  DollarSign,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Filter,
} from 'lucide-react';

export const ServicesPage: React.FC = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [serviceToEdit, setServiceToEdit] = useState<Service | null>(null);

  useEffect(() => {
    loadServices();
  }, [selectedCategory]);

  const loadServices = async () => {
    setLoading(true);
    try {
      const [allServices, cats] = await Promise.all([
        api.listServices(selectedCategory === 'all' ? undefined : selectedCategory),
        api.listCategories(),
      ]);
      setServices(allServices);
      setCategories(cats);
    } catch (err) {
      console.error('Error loading services:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (service: Service) => {
    try {
      await api.updateService(service.id, { active: !service.active });
      loadServices();
    } catch (err) {
      alert('Erro ao alterar status do serviço');
    }
  };

  const handleDelete = async (serviceId: string) => {
    if (confirm('Deseja desativar este procedimento do catálogo?')) {
      try {
        await api.updateService(serviceId, { active: false });
        loadServices();
      } catch (err) {
        alert('Erro ao desativar procedimento');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-terracotta-900">Catálogo de Serviços & Preços</h2>
          <p className="text-xs text-warmGray-500">
            Configure valores, tempos de atendimento individualizados e procedimentos oferecidos pelo estúdio
          </p>
        </div>

        <button
          onClick={() => {
            setServiceToEdit(null);
            setServiceModalOpen(true);
          }}
          className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl shadow-sm transition-all whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Procedimento</span>
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
            selectedCategory === 'all'
              ? 'bg-terracotta-500 text-white border-terracotta-600 shadow-xs'
              : 'bg-white text-warmGray-600 border-cream-300 hover:bg-cream-100'
          }`}
        >
          Todas as Categorias
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
              selectedCategory === cat
                ? 'bg-terracotta-500 text-white border-terracotta-600 shadow-xs'
                : 'bg-white text-warmGray-600 border-cream-300 hover:bg-cream-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      {loading ? (
        <div className="py-16 text-center text-warmGray-400 text-sm">Carregando serviços...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((service) => {
            const durH = Math.floor(service.durationMinutes / 60);
            const durM = service.durationMinutes % 60;
            const durationFormatted =
              durH > 0
                ? durM > 0
                  ? `${durH}h ${durM}min`
                  : `${durH}h (padrão)`
                : `${durM} min`;

            return (
              <div
                key={service.id}
                className={`p-5 rounded-2xl border transition-all bg-white flex flex-col justify-between shadow-xs hover:shadow-md ${
                  service.active ? 'border-cream-300' : 'border-gray-200 opacity-60 bg-gray-50'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gold-600 bg-gold-100 px-2 py-0.5 rounded-full border border-gold-300">
                      {service.category}
                    </span>
                    <button
                      onClick={() => handleToggleActive(service)}
                      title={service.active ? 'Desativar serviço' : 'Ativar serviço'}
                      className="text-xs"
                    >
                      {service.active ? (
                        <span className="flex items-center gap-1 text-emerald-600 text-[11px] font-medium">
                          <CheckCircle className="w-3.5 h-3.5" /> Ativo
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-warmGray-400 text-[11px] font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Inativo
                        </span>
                      )}
                    </button>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-terracotta-900 mt-2">{service.name}</h3>
                  <p className="text-xs text-warmGray-500 mt-1 line-clamp-2">
                    {service.description || 'Esmaltação, cutilagem e decoração impecável.'}
                  </p>
                </div>

                <div className="pt-4 mt-3 border-t border-cream-200 flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-1 text-xs text-warmGray-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                      <span>{durationFormatted}</span>
                    </div>
                    <div className="font-bold text-base text-terracotta-900 mt-0.5">
                      R$ {service.price.toFixed(2)}
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => {
                        setServiceToEdit(service);
                        setServiceModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg border border-cream-300 hover:bg-cream-100 text-terracotta-800 transition-colors"
                      title="Editar preço e duração"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(service.id)}
                      className="p-1.5 rounded-lg border border-cream-300 hover:bg-red-50 text-warmGray-400 hover:text-red-600 transition-colors"
                      title="Desativar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Service Modal */}
      <ServiceModal
        isOpen={serviceModalOpen}
        serviceToEdit={serviceToEdit}
        onClose={() => setServiceModalOpen(false)}
        onSaved={loadServices}
      />
    </div>
  );
};
