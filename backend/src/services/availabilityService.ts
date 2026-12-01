import { prisma } from '../config/prisma.js';
import { addDays, format, parse, isBefore } from 'date-fns';

export interface BusinessDayConfig {
  active: boolean;
  start: string; // "08:00"
  end: string;   // "19:00"
}

export type BusinessHoursConfig = Record<number, BusinessDayConfig>;

// Helper: convert "HH:mm" to minutes from 00:00
export function timeToMinutes(timeStr: string): number {
  const [hours, mins] = timeStr.split(':').map(Number);
  return hours * 60 + mins;
}

// Helper: convert minutes from 00:00 to "HH:mm"
export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export class AvailabilityService {
  /**
   * Retrieves business hours configuration from settings
   */
  static async getBusinessHours(): Promise<BusinessHoursConfig> {
    const setting = await prisma.setting.findUnique({
      where: { key: 'business_hours' },
    });

    if (setting && setting.value) {
      try {
        return JSON.parse(setting.value);
      } catch (e) {
        console.error('Error parsing business_hours setting:', e);
      }
    }

    // Default configuration (Seg-Sáb 08:00 - 19:00, Dom Fechado)
    return {
      1: { active: true, start: '08:00', end: '19:00' },
      2: { active: true, start: '08:00', end: '19:00' },
      3: { active: true, start: '08:00', end: '19:00' },
      4: { active: true, start: '08:00', end: '19:00' },
      5: { active: true, start: '08:00', end: '19:00' },
      6: { active: true, start: '08:00', end: '19:00' },
      0: { active: false, start: '09:00', end: '14:00' },
    };
  }

  /**
   * Check if a specific date is marked as Closed (e.g. holiday, personal day off)
   */
  static async isDateClosed(dateStr: string): Promise<{ closed: boolean; reason?: string }> {
    const block = await prisma.scheduleBlock.findFirst({
      where: {
        date: dateStr,
        startTime: '00:00',
        endTime: '23:59',
      },
    });

    if (block) {
      return { closed: true, reason: block.reason || 'Dia Fechado / Folga' };
    }

    return { closed: false };
  }

  /**
   * Checks if lunch break is blocked for a specific date
   * Supports:
   * 1. Explicit daily override in 'lunch_date_overrides'
   * 2. Global setting fallback 'lunch_block_enabled'
   */
  static async isLunchBlockedForDate(dateStr: string): Promise<boolean> {
    // 1. Check explicit date overrides
    const overridesSetting = await prisma.setting.findUnique({
      where: { key: 'lunch_date_overrides' },
    });

    if (overridesSetting && overridesSetting.value) {
      try {
        const overrides = JSON.parse(overridesSetting.value);
        if (dateStr in overrides) {
          return Boolean(overrides[dateStr]);
        }
      } catch (e) {
        console.error('Error parsing lunch_date_overrides:', e);
      }
    }

    // 2. Fallback to general setting
    const lunchSetting = await prisma.setting.findUnique({
      where: { key: 'lunch_block_enabled' },
    });
    return lunchSetting ? lunchSetting.value === 'true' : true;
  }

  /**
   * Calculates available start times for a given date and service duration (in minutes)
   */
  static async getAvailableSlots(dateStr: string, durationMinutes: number = 90): Promise<string[]> {
    // Check if the whole date is closed
    const closedCheck = await this.isDateClosed(dateStr);
    if (closedCheck.closed) {
      return [];
    }

    const targetDate = parse(dateStr, 'yyyy-MM-dd', new Date());
    const dayOfWeek = targetDate.getDay(); // 0 to 6

    const businessHours = await this.getBusinessHours();
    const dayConfig = businessHours[dayOfWeek];

    if (!dayConfig || !dayConfig.active) {
      return [];
    }

    const dayStartMin = timeToMinutes(dayConfig.start);
    const dayEndMin = timeToMinutes(dayConfig.end);

    // Fetch existing appointments on this date that are not cancelled
    const appointments = await prisma.appointment.findMany({
      where: {
        date: dateStr,
        status: { not: 'CANCELLED' },
      },
      select: {
        startTime: true,
        endTime: true,
      },
    });

    // Fetch schedule blocks for this date or recurring (excluding full-day blocks already checked)
    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        OR: [
          { date: dateStr, NOT: { startTime: '00:00', endTime: '23:59' } },
          { isRecurring: true, dayOfWeek: dayOfWeek },
        ],
      },
      select: {
        startTime: true,
        endTime: true,
        reason: true,
      },
    });

    // Check lunch block setting
    const lunchBlocked = await this.isLunchBlockedForDate(dateStr);
    const lunchStartSetting = await prisma.setting.findUnique({ where: { key: 'lunch_start' } });
    const lunchEndSetting = await prisma.setting.findUnique({ where: { key: 'lunch_end' } });
    const lunchStart = lunchStartSetting?.value || '12:00';
    const lunchEnd = lunchEndSetting?.value || '13:00';

    const busyIntervals: Array<{ start: number; end: number }> = [];

    // Add existing appointments
    for (const app of appointments) {
      busyIntervals.push({
        start: timeToMinutes(app.startTime),
        end: timeToMinutes(app.endTime),
      });
    }

    // Add custom blocks
    for (const blk of blocks) {
      if (blk.reason.includes('Almoço')) {
        continue;
      }
      busyIntervals.push({
        start: timeToMinutes(blk.startTime),
        end: timeToMinutes(blk.endTime),
      });
    }

    // Add lunch break if blocked
    if (lunchBlocked) {
      busyIntervals.push({
        start: timeToMinutes(lunchStart),
        end: timeToMinutes(lunchEnd),
      });
    }

    // Potential slot starts: every 30 minutes
    const stepMinutes = 30;
    const availableSlots: string[] = [];

    const now = new Date();
    const isToday = format(now, 'yyyy-MM-dd') === dateStr;
    const currentMinutes = isToday ? now.getHours() * 60 + now.getMinutes() + 30 : -1; // buffer 30 mins

    for (let slotStart = dayStartMin; slotStart + durationMinutes <= dayEndMin; slotStart += stepMinutes) {
      const slotEnd = slotStart + durationMinutes;

      // Cannot be in the past if today
      if (isToday && slotStart <= currentMinutes) {
        continue;
      }

      // Check collision with any busy interval:
      // Overlap occurs if slotStart < interval.end && slotEnd > interval.start
      const hasConflict = busyIntervals.some(
        (interval) => slotStart < interval.end && slotEnd > interval.start
      );

      if (!hasConflict) {
        availableSlots.push(minutesToTime(slotStart));
      }
    }

    return availableSlots;
  }

  /**
   * Find next dates (starting today or tomorrow) that have at least one slot available
   */
  static async getAvailableDates(
    durationMinutes: number = 90,
    maxDaysToCheck: number = 14,
    limitDays: number = 5
  ): Promise<Array<{ date: string; formatted: string; slotsCount: number }>> {
    const results: Array<{ date: string; formatted: string; slotsCount: number }> = [];
    const today = new Date();

    const weekdayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    for (let i = 0; i < maxDaysToCheck; i++) {
      const checkDate = addDays(today, i);
      const dateStr = format(checkDate, 'yyyy-MM-dd');

      // Check if date is closed
      const closedCheck = await this.isDateClosed(dateStr);
      if (closedCheck.closed) {
        continue; // Skip closed date!
      }

      const slots = await this.getAvailableSlots(dateStr, durationMinutes);

      if (slots.length > 0) {
        const dayOfWeekStr = weekdayNames[checkDate.getDay()];
        const dayMonthStr = format(checkDate, 'dd/MM');
        results.push({
          date: dateStr,
          formatted: `${dayOfWeekStr} (${dayMonthStr})`,
          slotsCount: slots.length,
        });

        if (results.length >= limitDays) {
          break;
        }
      }
    }

    return results;
  }

  /**
   * Validate if a proposed appointment time conflicts with any existing item
   */
  static async isSlotAvailable(
    dateStr: string,
    startTime: string,
    endTime: string,
    excludeAppointmentId?: string
  ): Promise<{ available: boolean; conflictReason?: string }> {
    // Check if whole day is closed
    const closedCheck = await this.isDateClosed(dateStr);
    if (closedCheck.closed) {
      return {
        available: false,
        conflictReason: `O estúdio estará fechado nesta data (${closedCheck.reason || 'Folga / Dia Fechado'}).`,
      };
    }

    const targetDate = parse(dateStr, 'yyyy-MM-dd', new Date());
    const dayOfWeek = targetDate.getDay();

    const businessHours = await this.getBusinessHours();
    const dayConfig = businessHours[dayOfWeek];

    if (!dayConfig || !dayConfig.active) {
      return { available: false, conflictReason: 'Estúdio fechado neste dia da semana.' };
    }

    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    const dayStartMin = timeToMinutes(dayConfig.start);
    const dayEndMin = timeToMinutes(dayConfig.end);

    if (startMin < dayStartMin || endMin > dayEndMin) {
      return {
        available: false,
        conflictReason: `Horário fora do expediente (${dayConfig.start} às ${dayConfig.end}).`,
      };
    }

    // Check lunch block
    const lunchBlocked = await this.isLunchBlockedForDate(dateStr);
    if (lunchBlocked) {
      const lunchStartSetting = await prisma.setting.findUnique({ where: { key: 'lunch_start' } });
      const lunchEndSetting = await prisma.setting.findUnique({ where: { key: 'lunch_end' } });
      const lunchStart = timeToMinutes(lunchStartSetting?.value || '12:00');
      const lunchEnd = timeToMinutes(lunchEndSetting?.value || '13:00');

      if (startMin < lunchEnd && endMin > lunchStart) {
        return { available: false, conflictReason: 'Horário em conflito com o intervalo de almoço (12:00 às 13:00).' };
      }
    }

    // Check appointment overlap
    const appointments = await prisma.appointment.findMany({
      where: {
        date: dateStr,
        status: { not: 'CANCELLED' },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
    });

    for (const app of appointments) {
      const appStart = timeToMinutes(app.startTime);
      const appEnd = timeToMinutes(app.endTime);
      if (startMin < appEnd && endMin > appStart) {
        return {
          available: false,
          conflictReason: `Conflito com outro agendamento já existente (${app.startTime} - ${app.endTime}).`,
        };
      }
    }

    // Check schedule blocks (excluding 00:00 - 23:59 full day blocks checked above)
    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        OR: [
          { date: dateStr, NOT: { startTime: '00:00', endTime: '23:59' } },
          { isRecurring: true, dayOfWeek: dayOfWeek },
        ],
      },
    });

    for (const blk of blocks) {
      if (blk.reason.includes('Almoço') && !lunchBlocked) {
        continue;
      }
      const blkStart = timeToMinutes(blk.startTime);
      const blkEnd = timeToMinutes(blk.endTime);
      if (startMin < blkEnd && endMin > blkStart) {
        return {
          available: false,
          conflictReason: `Horário bloqueado na agenda (${blk.reason || 'Bloqueio'}).`,
        };
      }
    }

    return { available: true };
  }
}
