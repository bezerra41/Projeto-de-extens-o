export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Service {
  id: string;
  name: string;
  category: string;
  price: number;
  durationMinutes: number;
  description?: string | null;
  active: boolean;
  order: number;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  totalSpent?: number;
  totalVisits?: number;
  lastVisitDate?: string | null;
  lastServiceName?: string | null;
  appointments?: Appointment[];
}

export interface Appointment {
  id: string;
  clientId: string;
  client: Client;
  serviceId: string;
  service: Service;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  status: 'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED';
  notes?: string | null;
  priceCharged: number;
  source: 'WHATSAPP' | 'MANUAL';
  reminderSent: boolean;
  maintenanceReminderSent: boolean;
  createdAt: string;
}

export interface ClosedDay {
  id: string;
  date: string; // "YYYY-MM-DD"
  startTime: string;
  endTime: string;
  reason: string;
  createdAt: string;
}

export interface ScheduleBlock {
  id: string;
  date?: string | null;
  startTime: string;
  endTime: string;
  reason: string;
  isRecurring: boolean;
  dayOfWeek?: number | null;
}

export interface BusinessDayConfig {
  active: boolean;
  start: string;
  end: string;
}

export type BusinessHoursConfig = Record<number, BusinessDayConfig>;

export interface WhatsAppStatus {
  status: 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'CONNECTED';
  qrCode: string | null;
  botEnabled: boolean;
}

export interface PausedContact {
  phone: string;
  clientName: string;
  pausedUntil: string;
  lastInteraction: string;
}

export interface FinanceSummary {
  today: { total: number; realized: number; forecasted: number; count: number };
  week: { total: number; realized: number; forecasted: number; count: number };
  month: { total: number; realized: number; forecasted: number; count: number };
  categoryBreakdown: Array<{ category: string; total: number; count: number }>;
}
