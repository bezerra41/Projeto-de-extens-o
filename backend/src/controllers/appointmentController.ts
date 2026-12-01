import { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { AvailabilityService, timeToMinutes, minutesToTime } from '../services/availabilityService.js';
import { AsyncKeyLock } from '../utils/mutex.js';

export class AppointmentController {
  /**
   * List appointments with optional date range and status filters
   */
  static async list(req: Request, res: Response) {
    try {
      const { date, startDate, endDate, status, clientId } = req.query;

      const where: any = {};

      if (date) {
        where.date = String(date);
      } else if (startDate && endDate) {
        where.date = {
          gte: String(startDate),
          lte: String(endDate),
        };
      }

      if (status) {
        where.status = String(status);
      }

      if (clientId) {
        where.clientId = String(clientId);
      }

      const appointments = await prisma.appointment.findMany({
        where,
        include: {
          client: true,
          service: true,
        },
        orderBy: [
          { date: 'asc' },
          { startTime: 'asc' },
        ],
      });

      return res.json(appointments);
    } catch (error) {
      console.error('List appointments error:', error);
      return res.status(500).json({ error: 'Erro ao listar agendamentos' });
    }
  }

  /**
   * Get single appointment details
   */
  static async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const appointment = await prisma.appointment.findUnique({
        where: { id },
        include: {
          client: true,
          service: true,
        },
      });

      if (!appointment) {
        return res.status(404).json({ error: 'Agendamento não encontrado' });
      }

      return res.json(appointment);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao buscar agendamento' });
    }
  }

  /**
   * Create new manual or automated appointment with collision prevention
   */
  static async create(req: Request, res: Response) {
    try {
      const {
        clientId,
        clientName,
        clientPhone,
        serviceId,
        date,
        startTime,
        endTime: customEndTime,
        status = 'CONFIRMED',
        notes,
        priceCharged,
        source = 'MANUAL',
      } = req.body;

      if (!serviceId || !date || !startTime) {
        return res.status(400).json({ error: 'Serviço, data e horário de início são obrigatórios' });
      }

      const service = await prisma.service.findUnique({ where: { id: serviceId } });
      if (!service) {
        return res.status(404).json({ error: 'Serviço não encontrado' });
      }

      // Calculate endTime based on service duration if not provided
      const startMin = timeToMinutes(startTime);
      const calculatedEndMin = startMin + service.durationMinutes;
      const endTime = customEndTime || minutesToTime(calculatedEndMin);

      // Resolve Client
      let targetClientId = clientId;
      if (!targetClientId) {
        if (!clientPhone || !clientName) {
          return res.status(400).json({ error: 'Informe o cliente ou nome e telefone para cadastro' });
        }

        const cleanPhone = clientPhone.replace(/\D/g, '');
        let existingClient = await prisma.client.findUnique({ where: { phone: cleanPhone } });

        if (!existingClient) {
          existingClient = await prisma.client.create({
            data: {
              name: clientName,
              phone: cleanPhone,
            },
          });
        }
        targetClientId = existingClient.id;
      }

      // Validate slot availability and create appointment atomically with AsyncKeyLock
      const lockResult = await AsyncKeyLock.runExclusive(`booking:${date}`, async () => {
        // Validate slot availability (no collisions!)
        const availabilityCheck = await AvailabilityService.isSlotAvailable(date, startTime, endTime);
        if (!availabilityCheck.available) {
          return {
            error: availabilityCheck.conflictReason || 'Horário indisponível ou em conflito com outro compromisso.',
          };
        }

        const appointment = await prisma.$transaction(async (tx) => {
          // Re-check overlap inside transaction for DB-level guarantee
          const overlapping = await tx.appointment.findFirst({
            where: {
              date,
              status: { not: 'CANCELLED' },
              OR: [
                {
                  AND: [
                    { startTime: { lt: endTime } },
                    { endTime: { gt: startTime } },
                  ],
                },
              ],
            },
          });

          if (overlapping) {
            throw new Error('CONFLITO_HORARIO');
          }

          return await tx.appointment.create({
            data: {
              clientId: targetClientId,
              serviceId,
              date,
              startTime,
              endTime,
              status,
              notes,
              priceCharged: priceCharged !== undefined ? Number(priceCharged) : service.price,
              source,
            },
            include: {
              client: true,
              service: true,
            },
          });
        });

        return { appointment };
      }).catch(() => {
        return { error: 'Este horário acabou de ser preenchido por outro cliente. Por favor, escolha outro horário.' };
      });

      if ('error' in lockResult && lockResult.error) {
        return res.status(409).json({ error: lockResult.error });
      }

      if (!('appointment' in lockResult)) {
        return res.status(500).json({ error: 'Erro ao criar agendamento' });
      }

      return res.status(201).json(lockResult.appointment);
    } catch (error) {
      console.error('Create appointment error:', error);
      return res.status(500).json({ error: 'Erro ao criar agendamento' });
    }
  }

  /**
   * Update appointment (status, time, notes, price)
   */
  static async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { status, notes, priceCharged, date, startTime, endTime, serviceId } = req.body;

      const existing = await prisma.appointment.findUnique({
        where: { id },
        include: { service: true },
      });

      if (!existing) {
        return res.status(404).json({ error: 'Agendamento não encontrado' });
      }

      const updateData: any = {};
      if (status) updateData.status = status;
      if (notes !== undefined) updateData.notes = notes;
      if (priceCharged !== undefined) updateData.priceCharged = Number(priceCharged);
      if (serviceId) updateData.serviceId = serviceId;

      // If rescheduling date or time, check conflict under serialized mutex lock
      const newDate = date || existing.date;
      const newStartTime = startTime || existing.startTime;
      let newEndTime = endTime;

      if (date || startTime || serviceId) {
        const service = serviceId
          ? await prisma.service.findUnique({ where: { id: serviceId } })
          : existing.service;

        if (service && !newEndTime) {
          const startMin = timeToMinutes(newStartTime);
          newEndTime = minutesToTime(startMin + service.durationMinutes);
        }

        const lockResult = await AsyncKeyLock.runExclusive(`booking:${newDate}`, async () => {
          const availabilityCheck = await AvailabilityService.isSlotAvailable(
            newDate,
            newStartTime,
            newEndTime || existing.endTime,
            id
          );

          if (!availabilityCheck.available) {
            return {
              error: availabilityCheck.conflictReason || 'Novo horário em conflito com a agenda.',
            };
          }

          updateData.date = newDate;
          updateData.startTime = newStartTime;
          updateData.endTime = newEndTime || existing.endTime;

          const updated = await prisma.appointment.update({
            where: { id },
            data: updateData,
            include: {
              client: true,
              service: true,
            },
          });

          return { success: true, updated };
        });

        if ('error' in lockResult && lockResult.error) {
          return res.status(409).json({ error: lockResult.error });
        }

        return res.json((lockResult as any).updated);
      }

      const updated = await prisma.appointment.update({
        where: { id },
        data: updateData,
        include: {
          client: true,
          service: true,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Update appointment error:', error);
      return res.status(500).json({ error: 'Erro ao atualizar agendamento' });
    }
  }

  /**
   * Delete / Cancel appointment
   */
  static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { permanent } = req.query;

      if (permanent === 'true') {
        await prisma.appointment.delete({ where: { id } });
        return res.json({ message: 'Agendamento excluído com sucesso' });
      }

      const updated = await prisma.appointment.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });

      return res.json({ message: 'Agendamento cancelado com sucesso', appointment: updated });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao cancelar agendamento' });
    }
  }

  /**
   * Get lunch status for a specific date or today
   */
  static async getLunchStatus(req: Request, res: Response) {
    try {
      const { date } = req.query;
      const dateStr = String(date || new Date().toISOString().slice(0, 10));
      const isBlocked = await AvailabilityService.isLunchBlockedForDate(dateStr);
      const globalSetting = await prisma.setting.findUnique({ where: { key: 'lunch_block_enabled' } });
      const globalDefault = globalSetting ? globalSetting.value === 'true' : true;

      return res.json({
        date: dateStr,
        isBlocked,
        globalDefault,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao obter status do almoço' });
    }
  }

  /**
   * Quick toggle: Bloquear / Liberar Almoço (12:00 às 13:00)
   * Can be toggled globally or for a specific date
   */
  static async toggleLunchBlock(req: Request, res: Response) {
    try {
      const { date, enabled } = req.body;

      if (date) {
        // 1. Update date overrides map
        let overrides: Record<string, boolean> = {};
        const overridesSetting = await prisma.setting.findUnique({
          where: { key: 'lunch_date_overrides' },
        });
        if (overridesSetting && overridesSetting.value) {
          try {
            overrides = JSON.parse(overridesSetting.value);
          } catch (e) {}
        }
        overrides[date] = Boolean(enabled);

        await prisma.setting.upsert({
          where: { key: 'lunch_date_overrides' },
          update: { value: JSON.stringify(overrides) },
          create: {
            key: 'lunch_date_overrides',
            value: JSON.stringify(overrides),
            description: 'Exceções diárias de almoço',
          },
        });

        // 2. Synchronize schedule block for that date
        const existingBlock = await prisma.scheduleBlock.findFirst({
          where: {
            date,
            startTime: '12:00',
            endTime: '13:00',
            reason: { contains: 'Almoço' },
          },
        });

        if (enabled) {
          if (!existingBlock) {
            await prisma.scheduleBlock.create({
              data: {
                date,
                startTime: '12:00',
                endTime: '13:00',
                reason: 'Horário de Almoço',
              },
            });
          }
        } else {
          if (existingBlock) {
            await prisma.scheduleBlock.delete({ where: { id: existingBlock.id } });
          }
        }

        const isBlocked = await AvailabilityService.isLunchBlockedForDate(date);
        return res.json({
          message: `Almoço ${isBlocked ? 'bloqueado' : 'liberado'} para o dia ${date}`,
          date,
          blocked: isBlocked,
        });
      } else {
        // Global toggle
        await prisma.setting.upsert({
          where: { key: 'lunch_block_enabled' },
          update: { value: enabled ? 'true' : 'false' },
          create: {
            key: 'lunch_block_enabled',
            value: enabled ? 'true' : 'false',
            description: 'Bloqueio rápido de almoço (12:00 às 13:00)',
          },
        });

        return res.json({
          message: `Bloqueio padrão de almoço ${enabled ? 'ativado' : 'desativado'} com sucesso`,
          blocked: enabled,
        });
      }
    } catch (error) {
      console.error('Toggle lunch error:', error);
      return res.status(500).json({ error: 'Erro ao alternar bloqueio de almoço' });
    }
  }

  /**
   * Get availability slots for a date & service
   */
  static async getAvailability(req: Request, res: Response) {
    try {
      const { date, serviceId, duration } = req.query;

      if (!date) {
        return res.status(400).json({ error: 'Data é obrigatória (YYYY-MM-DD)' });
      }

      let durationMinutes = 90;
      if (serviceId) {
        const service = await prisma.service.findUnique({ where: { id: String(serviceId) } });
        if (service) durationMinutes = service.durationMinutes;
      } else if (duration) {
        durationMinutes = Number(duration);
      }

      const slots = await AvailabilityService.getAvailableSlots(String(date), durationMinutes);
      const lunchBlocked = await AvailabilityService.isLunchBlockedForDate(String(date));

      return res.json({
        date,
        durationMinutes,
        lunchBlocked,
        slots,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao consultar horários disponíveis' });
    }
  }

  /**
   * Manage custom schedule blocks (vacation, private appointment, etc.)
   */
  static async listBlocks(req: Request, res: Response) {
    try {
      const { date } = req.query;
      const where: any = {};
      if (date) where.date = String(date);

      const blocks = await prisma.scheduleBlock.findMany({
        where,
        orderBy: { startTime: 'asc' },
      });
      return res.json(blocks);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao listar bloqueios de agenda' });
    }
  }

  static async createBlock(req: Request, res: Response) {
    try {
      const { date, startTime, endTime, reason, isRecurring, dayOfWeek } = req.body;

      if (!startTime || !endTime) {
        return res.status(400).json({ error: 'Horário inicial e final são obrigatórios' });
      }

      const block = await prisma.scheduleBlock.create({
        data: {
          date: date || null,
          startTime,
          endTime,
          reason: reason || 'Bloqueio de Horário',
          isRecurring: Boolean(isRecurring),
          dayOfWeek: dayOfWeek !== undefined ? Number(dayOfWeek) : null,
        },
      });

      return res.status(201).json(block);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao criar bloqueio de horário' });
    }
  }

  static async deleteBlock(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.scheduleBlock.delete({ where: { id } });
      return res.json({ message: 'Bloqueio removido com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao remover bloqueio' });
    }
  }
}
