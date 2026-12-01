import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { FinanceSummary } from '../types';
import {
  DollarSign,
  TrendingUp,
  Calendar,
  Sparkles,
  PieChart,
  ArrowUpRight,
  Clock,
  CheckCircle,
} from 'lucide-react';

export const FinancePage: React.FC = () => {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFinance();
  }, []);

  const loadFinance = async () => {
    setLoading(true);
    try {
      const data = await api.getFinanceSummary();
      setSummary(data);
    } catch (err) {
      console.error('Error loading finance summary:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-warmGray-400 text-sm">Carregando métricas financeiras...</div>;
  }

  const today = summary?.today || { total: 0, realized: 0, forecasted: 0, count: 0 };
  const week = summary?.week || { total: 0, realized: 0, forecasted: 0, count: 0 };
  const month = summary?.month || { total: 0, realized: 0, forecasted: 0, count: 0 };
  const categories = summary?.categoryBreakdown || [];

  const maxCategoryTotal = Math.max(...categories.map((c) => c.total), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="font-serif text-2xl font-bold text-terracotta-900">Resumo Financeiro & Faturamento</h2>
        <p className="text-xs text-warmGray-500">
          Projeções e receitas consolidadas calculadas com base nos agendamentos confirmados e concluídos
        </p>
      </div>

      {/* Main KPI Cards: Today, This Week, This Month */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Today */}
        <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-cream-200">
            <span className="text-xs font-semibold text-warmGray-500 uppercase tracking-wider">Hoje</span>
            <span className="p-1.5 rounded-lg bg-cream-100 text-terracotta-700">
              <Calendar className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <span className="text-2xl font-serif font-bold text-terracotta-900 block">
              R$ {today.total.toFixed(2)}
            </span>
            <span className="text-[11px] text-warmGray-500 font-medium">
              {today.count} atendimento{today.count === 1 ? '' : 's'} agendado{today.count === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-cream-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] text-warmGray-400 block">Realizado (Concluído)</span>
              <span className="font-semibold text-purple-700">R$ {today.realized.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-[10px] text-warmGray-400 block">Previsto (Confirmado)</span>
              <span className="font-semibold text-emerald-700">R$ {today.forecasted.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* This Week */}
        <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-cream-200">
            <span className="text-xs font-semibold text-warmGray-500 uppercase tracking-wider">Esta Semana</span>
            <span className="p-1.5 rounded-lg bg-gold-100 text-gold-700">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <span className="text-2xl font-serif font-bold text-terracotta-900 block">
              R$ {week.total.toFixed(2)}
            </span>
            <span className="text-[11px] text-warmGray-500 font-medium">
              {week.count} atendimentos na semana
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-cream-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] text-warmGray-400 block">Realizado (Concluído)</span>
              <span className="font-semibold text-purple-700">R$ {week.realized.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-[10px] text-warmGray-400 block">Previsto (Confirmado)</span>
              <span className="font-semibold text-emerald-700">R$ {week.forecasted.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* This Month */}
        <div className="bg-white p-5 rounded-2xl border border-cream-300 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-cream-200">
            <span className="text-xs font-semibold text-warmGray-500 uppercase tracking-wider">Este Mês</span>
            <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
              <DollarSign className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <span className="text-2xl font-serif font-bold text-terracotta-900 block">
              R$ {month.total.toFixed(2)}
            </span>
            <span className="text-[11px] text-warmGray-500 font-medium">
              {month.count} atendimentos no mês
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-cream-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] text-warmGray-400 block">Realizado (Concluído)</span>
              <span className="font-semibold text-purple-700">R$ {month.realized.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-[10px] text-warmGray-400 block">Previsto (Confirmado)</span>
              <span className="font-semibold text-emerald-700">R$ {month.forecasted.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="bg-white p-6 rounded-2xl border border-cream-300 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-cream-200">
          <div className="flex items-center space-x-2">
            <PieChart className="w-5 h-5 text-terracotta-500" />
            <h3 className="font-serif text-lg font-bold text-terracotta-900">
              Faturamento por Categoria de Procedimento (Mês Atual)
            </h3>
          </div>
          <span className="text-xs font-semibold text-warmGray-500">
            Total: R$ {month.total.toFixed(2)}
          </span>
        </div>

        {categories.length === 0 ? (
          <p className="text-xs text-warmGray-400 italic py-6 text-center">
            Nenhum agendamento com valor consolidado para este mês ainda.
          </p>
        ) : (
          <div className="space-y-4">
            {categories.map((item) => {
              const percent = month.total > 0 ? (item.total / month.total) * 100 : 0;

              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-terracotta-900">{item.category}</span>
                    <span className="font-bold text-warmGray-800">
                      R$ {item.total.toFixed(2)}{' '}
                      <span className="text-warmGray-400 font-normal">
                        ({percent.toFixed(1)}% • {item.count} atendimentos)
                      </span>
                    </span>
                  </div>

                  <div className="w-full h-2.5 bg-cream-100 rounded-full overflow-hidden border border-cream-200">
                    <div
                      className="h-full bg-gradient-to-r from-terracotta-500 to-gold-500 rounded-full transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
