const API_BASE = '/api';

function getHeaders(): HeadersInit {
  const token = localStorage.getItem('gislene_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function request<T = any>(
  endpoint: string,
  options: RequestInit = {},
  defaultErrorMsg = 'Erro na requisição'
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    ...getHeaders(),
    ...(options.headers || {}),
  };

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (netErr: any) {
    throw new Error(
      `Não foi possível conectar ao servidor backend (porta 3001). Certifique-se de que o backend está iniciado com "npm run dev" na pasta /backend.`
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || data.message || defaultErrorMsg);
    }
    return data as T;
  }

  // Non-JSON response (e.g. HTML 404, 502 error or Vite proxy fallback)
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(
        `Rota ${options.method || 'GET'} ${endpoint} não encontrada no backend (404). Reinicie o backend na pasta /backend para carregar as novas rotas.`
      );
    }
    if (res.status === 502 || res.status === 504) {
      throw new Error(
        `Servidor backend indisponível (${res.status}). Verifique se o backend está rodando na porta 3001.`
      );
    }
    throw new Error(`${defaultErrorMsg} (HTTP ${res.status})`);
  }

  if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
    throw new Error(
      `O servidor retornou uma página HTML em vez de JSON para ${endpoint}. O backend (porta 3001) pode estar desligado ou precisando ser reiniciado com "npm run dev".`
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export const api = {
  // Auth
  async login(email: string, password: string) {
    return request(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      },
      'Erro ao realizar login'
    );
  },

  async me() {
    return request('/auth/me', { method: 'GET' }, 'Erro ao validar sessão');
  },

  // Appointments
  async listAppointments(params: { date?: string; startDate?: string; endDate?: string; status?: string }) {
    const query = new URLSearchParams(params as any).toString();
    return request(`/appointments?${query}`, { method: 'GET' }, 'Erro ao carregar agendamentos');
  },

  async createAppointment(appointmentData: any) {
    return request(
      '/appointments',
      {
        method: 'POST',
        body: JSON.stringify(appointmentData),
      },
      'Erro ao criar agendamento'
    );
  },

  async updateAppointment(id: string, updateData: any) {
    return request(
      `/appointments/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(updateData),
      },
      'Erro ao atualizar agendamento'
    );
  },

  async cancelAppointment(id: string) {
    return request(`/appointments/${id}`, { method: 'DELETE' }, 'Erro ao cancelar agendamento');
  },

  // Lunch Block Quick Toggle
  async getLunchStatus(date?: string) {
    const query = date ? `?date=${date}` : '';
    return request(`/appointments/lunch-status${query}`, { method: 'GET' }, 'Erro ao consultar status do almoço');
  },

  async toggleLunchBlock(options: { date?: string; enabled: boolean }) {
    return request(
      '/appointments/toggle-lunch',
      {
        method: 'POST',
        body: JSON.stringify(options),
      },
      'Erro ao alterar almoço'
    );
  },

  // Schedule Blocks
  async listBlocks(date?: string) {
    const query = date ? `?date=${date}` : '';
    return request(`/appointments/blocks${query}`, { method: 'GET' }, 'Erro ao listar bloqueios');
  },

  async createBlock(blockData: any) {
    return request(
      '/appointments/blocks',
      {
        method: 'POST',
        body: JSON.stringify(blockData),
      },
      'Erro ao criar bloqueio'
    );
  },

  async deleteBlock(id: string) {
    return request(`/appointments/blocks/${id}`, { method: 'DELETE' }, 'Erro ao remover bloqueio');
  },

  // Availability
  async checkAvailability(date: string, serviceId?: string, duration?: number) {
    const params = new URLSearchParams({ date });
    if (serviceId) params.append('serviceId', serviceId);
    if (duration) params.append('duration', String(duration));
    return request(`/appointments/availability?${params}`, { method: 'GET' }, 'Erro ao consultar horários');
  },

  // Clients
  async listClients(search?: string) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return request(`/clients${query}`, { method: 'GET' }, 'Erro ao carregar clientes');
  },

  async getClient(id: string) {
    return request(`/clients/${id}`, { method: 'GET' }, 'Erro ao buscar cliente');
  },

  async updateClient(id: string, clientData: any) {
    return request(
      `/clients/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(clientData),
      },
      'Erro ao atualizar cliente'
    );
  },

  // Services
  async listServices(category?: string, activeOnly?: boolean) {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (activeOnly) params.append('activeOnly', 'true');
    return request(`/services?${params}`, { method: 'GET' }, 'Erro ao carregar serviços');
  },

  async listCategories() {
    return request('/services/categories', { method: 'GET' }, 'Erro ao carregar categorias');
  },

  async createService(serviceData: any) {
    return request(
      '/services',
      {
        method: 'POST',
        body: JSON.stringify(serviceData),
      },
      'Erro ao criar serviço'
    );
  },

  async updateService(id: string, serviceData: any) {
    return request(
      `/services/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(serviceData),
      },
      'Erro ao atualizar serviço'
    );
  },

  // Settings
  async getSettings() {
    return request('/settings', { method: 'GET' }, 'Erro ao carregar configurações');
  },

  async updateSetting(key: string, value: any, description?: string) {
    return request(
      '/settings',
      {
        method: 'PUT',
        body: JSON.stringify({ key, value, description }),
      },
      'Erro ao salvar configuração'
    );
  },

  async toggleBot(enabled: boolean) {
    return request(
      '/settings/toggle-bot',
      {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      },
      'Erro ao alterar bot'
    );
  },

  // Closed Days (specific dates studio won't open)
  async getClosedDays() {
    try {
      return await request('/settings/closed-days', { method: 'GET' }, 'Erro ao carregar dias fechados');
    } catch (err: any) {
      if (err.message && err.message.includes('404')) {
        // Resilient fallback to /appointments/blocks
        try {
          const blocks = await request<any[]>('/appointments/blocks', { method: 'GET' });
          return blocks.filter((b) => b.startTime === '00:00' && b.endTime === '23:59');
        } catch {
          return [];
        }
      }
      throw err;
    }
  },

  async toggleClosedDay(date: string, reason?: string) {
    try {
      return await request(
        '/settings/closed-days/toggle',
        {
          method: 'POST',
          body: JSON.stringify({ date, reason }),
        },
        'Erro ao alterar dia fechado'
      );
    } catch (err: any) {
      // Resilient fallback: if route was not loaded in an un-restarted backend, use /appointments/blocks
      if (err.message && err.message.includes('404')) {
        const blocks = await request<any[]>(`/appointments/blocks?date=${date}`);
        const existing = blocks.find((b) => b.startTime === '00:00' && b.endTime === '23:59');
        if (existing) {
          await request(`/appointments/blocks/${existing.id}`, { method: 'DELETE' });
          return { date, closed: false, message: `Dia ${date} reaberto com sucesso.` };
        } else {
          const created = await request('/appointments/blocks', {
            method: 'POST',
            body: JSON.stringify({
              date,
              startTime: '00:00',
              endTime: '23:59',
              reason: reason || 'Dia Fechado / Folga',
              isRecurring: false,
            }),
          });
          return { date, closed: true, block: created, message: `Dia ${date} marcado como fechado.` };
        }
      }
      throw err;
    }
  },

  async updateClosedDay(date: string, reason: string) {
    return request(
      '/settings/closed-days',
      {
        method: 'PUT',
        body: JSON.stringify({ date, reason }),
      },
      'Erro ao atualizar motivo'
    );
  },

  async deleteClosedDay(date: string) {
    try {
      return await request(
        `/settings/closed-days/${date}`,
        {
          method: 'DELETE',
        },
        'Erro ao reabrir dia'
      );
    } catch (err: any) {
      if (err.message && err.message.includes('404')) {
        const blocks = await request<any[]>(`/appointments/blocks?date=${date}`);
        const existing = blocks.find((b) => b.startTime === '00:00' && b.endTime === '23:59');
        if (existing) {
          return await request(`/appointments/blocks/${existing.id}`, { method: 'DELETE' });
        }
      }
      throw err;
    }
  },

  // WhatsApp
  async getWhatsAppStatus() {
    return request('/whatsapp/status', { method: 'GET' }, 'Erro ao obter status WhatsApp');
  },

  async connectWhatsApp() {
    return request('/whatsapp/connect', { method: 'POST' }, 'Erro ao conectar WhatsApp');
  },

  async disconnectWhatsApp() {
    return request('/whatsapp/disconnect', { method: 'POST' }, 'Erro ao desconectar WhatsApp');
  },

  async logoutWhatsApp() {
    return request('/whatsapp/logout', { method: 'POST' }, 'Erro ao resetar sessão WhatsApp');
  },

  async simulateMessage(phone: string, message: string) {
    return request(
      '/whatsapp/simulate',
      {
        method: 'POST',
        body: JSON.stringify({ phone, message }),
      },
      'Erro no simulador'
    );
  },

  async listPausedContacts() {
    return request('/whatsapp/paused', { method: 'GET' }, 'Erro ao listar contatos pausados');
  },

  async unpauseContact(phone: string) {
    return request(`/whatsapp/unpause/${phone}`, { method: 'POST' }, 'Erro ao retomar contato');
  },

  async triggerReminders() {
    return request('/whatsapp/trigger-reminders', { method: 'POST' }, 'Erro ao disparar lembretes');
  },

  // Finance
  async getFinanceSummary() {
    return request('/finance/summary', { method: 'GET' }, 'Erro ao obter resumo financeiro');
  },
};
