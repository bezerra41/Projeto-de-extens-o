import { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, format } from 'date-fns';

export class FinanceController {
  /**
   * Summary of forecasted and realized revenue for day, week, and month
   */
  static async getSummary(req: Request, res: Response) {
    try {
      const now = new Date();
      const todayStr = format(now, 'yyyy-MM-dd');

      // Date ranges
      const weekStartStr = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const weekEndStr = format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');

      const monthStartStr = format(startOfMonth(now), 'yyyy-MM-dd');
      const monthEndStr = format(endOfMonth(now), 'yyyy-MM-dd');

      // Helper function to sum prices by date range and status
      const sumRevenue = async (startDate: string, endDate: string) => {
        const appointments = await prisma.appointment.findMany({
          where: {
            date: { gte: startDate, lte: endDate },
            status: { in: ['CONFIRMED', 'COMPLETED'] },
          },
          select: {
            priceCharged: true,
            status: true,
          },
        });

        const completed = appointments
          .filter((a) => a.status === 'COMPLETED')
          .reduce((sum, a) => sum + a.priceCharged, 0);

        const confirmed = appointments
          .filter((a) => a.status === 'CONFIRMED')
          .reduce((sum, a) => sum + a.priceCharged, 0);

        return {
          total: completed + confirmed,
          realized: completed,
          forecasted: confirmed,
          count: appointments.length,
        };
      };

      const [dayStats, weekStats, monthStats] = await Promise.all([
        sumRevenue(todayStr, todayStr),
        sumRevenue(weekStartStr, weekEndStr),
        sumRevenue(monthStartStr, monthEndStr),
      ]);

      // Category breakdown for current month
      const monthAppointments = await prisma.appointment.findMany({
        where: {
          date: { gte: monthStartStr, lte: monthEndStr },
          status: { in: ['CONFIRMED', 'COMPLETED'] },
        },
        include: { service: true },
      });

      const categoryMap: Record<string, { total: number; count: number }> = {};
      for (const app of monthAppointments) {
        const cat = app.service?.category || 'Outros';
        if (!categoryMap[cat]) {
          categoryMap[cat] = { total: 0, count: 0 };
        }
        categoryMap[cat].total += app.priceCharged;
        categoryMap[cat].count += 1;
      }

      const categoryBreakdown = Object.entries(categoryMap).map(([category, data]) => ({
        category,
        total: data.total,
        count: data.count,
      }));

      return res.json({
        today: dayStats,
        week: weekStats,
        month: monthStats,
        categoryBreakdown,
        period: {
          today: todayStr,
          weekStart: weekStartStr,
          weekEnd: weekEndStr,
          monthStart: monthStartStr,
          monthEnd: monthEndStr,
        },
      });
    } catch (error) {
      console.error('Finance summary error:', error);
      return res.status(500).json({ error: 'Erro ao obter resumo financeiro' });
    }
  }
}
