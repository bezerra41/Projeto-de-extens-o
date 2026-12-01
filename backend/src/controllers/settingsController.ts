import { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';

export class SettingsController {
  /**
   * Get all configuration settings
   */
  static async getAll(req: Request, res: Response) {
    try {
      const settings = await prisma.setting.findMany();
      const settingsMap: Record<string, any> = {};

      for (const s of settings) {
        if (s.key === 'business_hours') {
          try {
            settingsMap[s.key] = JSON.parse(s.value);
          } catch {
            settingsMap[s.key] = s.value;
          }
        } else {
          settingsMap[s.key] = s.value;
        }
      }

      return res.json(settingsMap);
    } catch (error) {
      console.error('Get settings error:', error);
      return res.status(500).json({ error: 'Erro ao obter configurações' });
    }
  }

  /**
   * Update or create single setting
   */
  static async update(req: Request, res: Response) {
    try {
      const { key, value, description } = req.body;

      if (!key || value === undefined) {
        return res.status(400).json({ error: 'Chave e valor são obrigatórios' });
      }

      const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);

      const setting = await prisma.setting.upsert({
        where: { key },
        update: { value: stringValue, ...(description ? { description } : {}) },
        create: { key, value: stringValue, description },
      });

      return res.json(setting);
    } catch (error) {
      console.error('Update setting error:', error);
      return res.status(500).json({ error: 'Erro ao atualizar configuração' });
    }
  }

  /**
   * Toggle global bot active state
   */
  static async toggleBot(req: Request, res: Response) {
    try {
      const { enabled } = req.body;
      const value = enabled ? 'true' : 'false';

      await prisma.setting.upsert({
        where: { key: 'bot_enabled' },
        update: { value },
        create: {
          key: 'bot_enabled',
          value,
          description: 'Status do bot de agendamento automático no WhatsApp',
        },
      });

      return res.json({
        message: `Atendimento automático via bot ${enabled ? 'ativado' : 'pausado'} com sucesso`,
        bot_enabled: enabled,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao alternar status do bot' });
    }
  }

  /**
   * Get all specific closed days (e.g. birthday, holiday, day off)
   */
  static async getClosedDays(req: Request, res: Response) {
    try {
      const closedDays = await prisma.scheduleBlock.findMany({
        where: {
          startTime: '00:00',
          endTime: '23:59',
        },
        orderBy: { date: 'asc' },
      });

      return res.json(closedDays);
    } catch (error) {
      console.error('Get closed days error:', error);
      return res.status(500).json({ error: 'Erro ao buscar dias fechados' });
    }
  }

  /**
   * Toggle a date as closed or open
   */
  static async toggleClosedDay(req: Request, res: Response) {
    try {
      const { date, reason = 'Dia Fechado / Folga' } = req.body;

      if (!date) {
        return res.status(400).json({ error: 'Data é obrigatória (YYYY-MM-DD)' });
      }

      const existing = await prisma.scheduleBlock.findFirst({
        where: {
          date,
          startTime: '00:00',
          endTime: '23:59',
        },
      });

      if (existing) {
        await prisma.scheduleBlock.delete({ where: { id: existing.id } });
        return res.json({
          date,
          closed: false,
          message: `Dia ${date} reaberto com sucesso.`,
        });
      } else {
        const created = await prisma.scheduleBlock.create({
          data: {
            date,
            startTime: '00:00',
            endTime: '23:59',
            reason: reason || 'Dia Fechado / Folga',
            isRecurring: false,
          },
        });
        return res.json({
          date,
          closed: true,
          block: created,
          message: `Dia ${date} marcado como fechado (${reason}).`,
        });
      }
    } catch (error) {
      console.error('Toggle closed day error:', error);
      return res.status(500).json({ error: 'Erro ao alternar dia fechado' });
    }
  }

  /**
   * Update reason of a closed day
   */
  static async updateClosedDay(req: Request, res: Response) {
    try {
      const { date, reason } = req.body;
      if (!date || !reason) {
        return res.status(400).json({ error: 'Data e motivo são obrigatórios' });
      }

      const block = await prisma.scheduleBlock.findFirst({
        where: {
          date,
          startTime: '00:00',
          endTime: '23:59',
        },
      });

      if (!block) {
        return res.status(404).json({ error: 'Dia fechado não encontrado' });
      }

      const updated = await prisma.scheduleBlock.update({
        where: { id: block.id },
        data: { reason },
      });

      return res.json(updated);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao atualizar motivo do dia fechado' });
    }
  }

  /**
   * Delete closed day by date
   */
  static async deleteClosedDay(req: Request, res: Response) {
    try {
      const { date } = req.params;

      const block = await prisma.scheduleBlock.findFirst({
        where: {
          date,
          startTime: '00:00',
          endTime: '23:59',
        },
      });

      if (block) {
        await prisma.scheduleBlock.delete({ where: { id: block.id } });
      }

      return res.json({ message: `Dia ${date} reaberto com sucesso.` });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao reabrir dia' });
    }
  }
}
