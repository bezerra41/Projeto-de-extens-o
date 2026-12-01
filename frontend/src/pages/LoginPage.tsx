import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Sparkles, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('gislene@beautyconcept.com');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const data = await api.login(email, password);
      login(data.token, data.user);
    } catch (err: any) {
      setError(err.message || 'Erro ao realizar login');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setEmail('gislene@beautyconcept.com');
    setPassword('admin123');
  };

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Decorative background blurs */}
      <div className="absolute top-0 -left-20 w-80 h-80 rounded-full bg-gold-200/40 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -right-20 w-96 h-96 rounded-full bg-terracotta-200/30 blur-3xl pointer-events-none" />

      {/* Main Login Card */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-cream-300 p-8 sm:p-10 relative z-10 animate-in fade-in zoom-in-95 duration-300">
        {/* Brand Header */}
        <div className="text-center space-y-2 mb-8">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-terracotta-500 to-terracotta-700 flex items-center justify-center text-white mx-auto shadow-md border-2 border-gold-300">
            <span className="font-serif text-3xl font-bold tracking-tight">GO</span>
          </div>

          <div className="pt-2">
            <span className="px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-gold-600 bg-gold-100 rounded-full border border-gold-300 inline-block mb-1.5">
              Beauty Concept
            </span>
            <h2 className="font-serif text-3xl font-bold text-terracotta-900 tracking-wide">
              Gislene Oliveira
            </h2>
            <p className="text-xs text-warmGray-500 font-medium">
              Painel Administrativo & Agendamento WhatsApp
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-terracotta-900 uppercase tracking-wider block mb-1.5">
              E-mail de Acesso
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-warmGray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full text-xs pl-10 pr-4 py-3 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-terracotta-900 uppercase tracking-wider block mb-1.5">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-warmGray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs pl-10 pr-4 py-3 bg-cream-50 rounded-xl border border-cream-300 focus:outline-none focus:border-terracotta-500 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 flex items-center justify-center space-x-2 py-3 px-4 bg-terracotta-500 hover:bg-terracotta-600 text-white rounded-xl text-sm font-semibold shadow-md transition-all disabled:opacity-50"
          >
            <span>{loading ? 'Entrando...' : 'Entrar no Sistema'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Demo Fill Helper */}
        <div className="mt-8 pt-5 border-t border-cream-200 text-center">
          <p className="text-xs text-warmGray-500 mb-2">Acesso Rápido para Demonstração:</p>
          <button
            type="button"
            onClick={handleFillDemo}
            className="text-xs text-terracotta-600 hover:text-terracotta-800 font-semibold underline decoration-gold-400 underline-offset-4"
          >
            Preencher: gislene@beautyconcept.com / admin123
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 text-center text-xs text-warmGray-400 font-medium">
        &copy; {new Date().getFullYear()} Gislene Oliveira — Beauty Concept. Todos os direitos reservados.
      </footer>
    </div>
  );
};
