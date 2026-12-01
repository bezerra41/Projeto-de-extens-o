import { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';

export class ClientController {
  /**
   * List clients with search and computed statistics (total spent, visits, last service)
   */
  static async list(req: Request, res: Response) {
    try {
      const { search } = req.query;

      const where: any = {};
      if (search) {
        const query = String(search).trim();
        where.OR = [
          { name: { contains: query } },
          { phone: { contains: query } },
          { notes: { contains: query } },
        ];
      }

      const clients = await prisma.client.findMany({
        where,
        include: {
          appointments: {
            where: { status: { in: ['COMPLETED', 'CONFIRMED'] } },
            include: { service: true },
            orderBy: { date: 'desc' },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });

      // Compute statistics for CRM view
      const result = clients.map((client) => {
        const totalSpent = client.appointments.reduce((sum, app) => sum + app.priceCharged, 0);
        const totalVisits = client.appointments.length;
        const lastAppointment = client.appointments[0];

        return {
          id: client.id,
          name: client.name,
          phone: client.phone,
          notes: client.notes || '',
          createdAt: client.createdAt,
          updatedAt: client.updatedAt,
          totalSpent,
          totalVisits,
          lastVisitDate: lastAppointment?.date || null,
          lastServiceName: lastAppointment?.service?.name || null,
        };
      });

      return res.json(result);
    } catch (error) {
      console.error('List clients error:', error);
      return res.status(500).json({ error: 'Erro ao listar clientes' });
    }
  }

  /**
   * Get single client with full appointment history
   */
  static async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const client = await prisma.client.findUnique({
        where: { id },
        include: {
          appointments: {
            include: { service: true },
            orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
          },
        },
      });

      if (!client) {
        return res.status(404).json({ error: 'Cliente não encontrada' });
      }

      const totalSpent = client.appointments
        .filter((a) => a.status === 'COMPLETED' || a.status === 'CONFIRMED')
        .reduce((sum, a) => sum + a.priceCharged, 0);

      return res.json({
        ...client,
        totalSpent,
        totalVisits: client.appointments.length,
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao buscar detalhes da cliente' });
    }
  }

  /**
   * Create new client manually
   */
  static async create(req: Request, res: Response) {
    try {
      const { name, phone, notes } = req.body;

      if (!name || !phone) {
        return res.status(400).json({ error: 'Nome e telefone são obrigatórios' });
      }

      const cleanPhone = phone.replace(/\D/g, '');
      const existing = await prisma.client.findUnique({ where: { phone: cleanPhone } });

      if (existing) {
        return res.status(409).json({ error: 'Já existe uma cliente cadastrada com este telefone' });
      }

      const client = await prisma.client.create({
        data: {
          name,
          phone: cleanPhone,
          notes,
        },
      });

      return res.status(201).json(client);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao cadastrar cliente' });
    }
  }

  /**
   * Update client details and notes (preferences, nail type, etc.)
   */
  static async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { name, phone, notes } = req.body;

      const updateData: any = {};
      if (name) updateData.name = name;
      if (phone) updateData.phone = phone.replace(/\D/g, '');
      if (notes !== undefined) updateData.notes = notes;

      const updated = await prisma.client.update({
        where: { id },
        data: updateData,
      });

      return res.json(updated);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao atualizar dados da cliente' });
    }
  }

  /**
   * Delete client
   */
  static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.client.delete({ where: { id } });
      return res.json({ message: 'Cliente removida com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao excluir cliente' });
    }
  }
}
