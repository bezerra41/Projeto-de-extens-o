import React, { useState, useEffect } from 'react';
import { Service } from '../types';
import { api } from '../services/api';
import { X, Sparkles, Clock, DollarSign, Tag, Check } from 'lucide-react';

interface ServiceModalProps {
  isOpen: boolean;
  serviceToEdit: Service | null;
  onClose: () => void;
  onSaved: () => void;
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  isOpen,
  serviceToEdit,
  onClose,
  onSaved,
}) => {
  if (!isOpen) return null;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Manicure e Pedicure');
  const [price, setPrice] = useState<number>(70);
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<string[]>([
    'Manicure e Pedicure',
    'Esmaltação em Gel',
    'Banho de Gel',
    'Alongamento Molde Russo / Molde F1',
    'Alongamento em Fibra de Vidro',
  ]);

  useEffect(() => {
    api.listCategories().then((cats) => {
      if (cats && cats.length > 0) setCategories(cats);
    });

    if (serviceToEdit) {
      setName(serviceToEdit.name);
      setCategory(serviceToEdit.category);
      setPrice(serviceToEdit.price);
      setDurationMinutes(serviceToEdit.durationMinutes);
      setDescription(serviceToEdit.description || '');
      setActive(serviceToEdit.active);
    } else {
      setName('');
      setCategory('Manicure e Pedicure');
      setPrice(70);
      setDurationMinutes(90);
      setDescription('');
      setActive(true);
    }
  }, [serviceToEdit, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (serviceToEdit) {
        await api.updateService(serviceToEdit.id, {
          name,
          category,
          price: Number(price),
          durationMinutes: Number(durationMinutes),
          description,
          active,
        });
      } else {
        await api.createService({
          name,
          category,
          price: Number(price),
          durationMinutes: Number(durationMinutes),
          description,
          active,
        });
      }

      onSaved();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar procedimento');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-cream-300 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-cream-50 border-b border-cream-200">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-terracotta-500" />
            <h3 className="font-serif text-lg font-bold text-terracotta-900">
              {serviceToEdit ? 'Editar Serviço' : 'Novo Serviço'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 text-warmGray-400 hover:text-terracotta-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Nome do Procedimento</label>
            <input
              type="text"
              required
              placeholder="Ex: Aplicação Molde Russo (Curtas)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5 text-terracotta-500" /> Categoria
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-gold-500" /> Preço (R$)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-terracotta-900 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-terracotta-500" /> Duração (minutos)
              </label>
              <input
                type="number"
                step="5"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 font-bold"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-terracotta-900 mb-1 block">Descrição / Detalhes</label>
            <textarea
              rows={2}
              placeholder="Ex: Inclui esmaltação, cutilagem e decoração impecável."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 resize-none"
            />
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="active"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded text-terracotta-500 focus:ring-terracotta-500"
            />
            <label htmlFor="active" className="text-xs text-warmGray-600 font-medium">
              Serviço ativo para agendamento automático no WhatsApp e Painel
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
              className="flex items-center space-x-1 px-5 py-2 text-xs font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl shadow-md disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{loading ? 'Salvando...' : 'Salvar Procedimento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
