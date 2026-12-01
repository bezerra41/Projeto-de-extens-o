import { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';

export class ServiceController {
  /**
   * List all services with category filtering
   */
  static async list(req: Request, res: Response) {
    try {
      const { category, activeOnly } = req.query;

      const where: any = {};
      if (category) {
        where.category = String(category);
      }
      if (activeOnly === 'true') {
        where.active = true;
      }

      const services = await prisma.service.findMany({
        where,
        orderBy: [
          { category: 'asc' },
          { order: 'asc' },
          { name: 'asc' },
        ],
      });

      return res.json(services);
    } catch (error) {
      console.error('List services error:', error);
      return res.status(500).json({ error: 'Erro ao listar serviços' });
    }
  }

  /**
   * Get unique categories list
   */
  static async getCategories(req: Request, res: Response) {
    try {
      const services = await prisma.service.findMany({
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      });
      return res.json(services.map((s) => s.category));
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao listar categorias' });
    }
  }

  /**
   * Get single service
   */
  static async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const service = await prisma.service.findUnique({ where: { id } });
      if (!service) {
        return res.status(404).json({ error: 'Serviço não encontrado' });
      }
      return res.json(service);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao buscar serviço' });
    }
  }

  /**
   * Create new service
   */
  static async create(req: Request, res: Response) {
    try {
      const { name, category, price, durationMinutes, description, active = true, order = 0 } = req.body;

      if (!name || !category || price === undefined) {
        return res.status(400).json({ error: 'Nome, categoria e preço são obrigatórios' });
      }

      const service = await prisma.service.create({
        data: {
          name,
          category,
          price: Number(price),
          durationMinutes: Number(durationMinutes) || 90,
          description,
          active: Boolean(active),
          order: Number(order) || 0,
        },
      });

      return res.status(201).json(service);
    } catch (error) {
      console.error('Create service error:', error);
      return res.status(500).json({ error: 'Erro ao criar serviço' });
    }
  }

  /**
   * Update service (price, duration, active status)
   */
  static async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { name, category, price, durationMinutes, description, active, order } = req.body;

      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (category !== undefined) updateData.category = category;
      if (price !== undefined) updateData.price = Number(price);
      if (durationMinutes !== undefined) updateData.durationMinutes = Number(durationMinutes);
      if (description !== undefined) updateData.description = description;
      if (active !== undefined) updateData.active = Boolean(active);
      if (order !== undefined) updateData.order = Number(order);

      const updated = await prisma.service.update({
        where: { id },
        data: updateData,
      });

      return res.json(updated);
    } catch (error) {
      console.error('Update service error:', error);
      return res.status(500).json({ error: 'Erro ao atualizar serviço' });
    }
  }

  /**
   * Delete or deactivate service
   */
  static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { permanent } = req.query;

      if (permanent === 'true') {
        await prisma.service.delete({ where: { id } });
        return res.json({ message: 'Serviço excluído permanentemente' });
      }

      // Soft delete by default
      const service = await prisma.service.update({
        where: { id },
        data: { active: false },
      });

      return res.json({ message: 'Serviço desativado com sucesso', service });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao excluir/desativar serviço' });
    }
  }
}
