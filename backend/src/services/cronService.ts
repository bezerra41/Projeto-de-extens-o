import cron from 'node-cron';
import { addDays, subDays, format } from 'date-fns';
import { prisma } from '../config/prisma.js';
import { WhatsAppBotService } from './whatsappBotService.js';

export class CronService {
  /**
   * Initializes scheduled background cron jobs
   */
  static init() {
    // Run every day at 08:30 in the morning
    cron.schedule('30 8 * * *', async () => {
      console.log('⏰ [Cron] Executando rotina diária de lembretes automáticos...');
      await this.send24hReminders();
      await this.send15DayMaintenanceReminders();
    });

    console.log('⏰ Cron jobs de lembretes e manutenção configurados.');
  }

  /**
   * Sends 24-hour reminder to clients with appointments tomorrow
   */
  static async send24hReminders(): Promise<{ sentCount: number }> {
    try {
      const tomorrowStr = format(addDays(new Date(), 1), 'yyyy-MM-dd');

      const appointments = await prisma.appointment.findMany({
        where: {
          date: tomorrowStr,
          status: 'CONFIRMED',
          reminderSent: false,
        },
        include: {
          client: true,
          service: true,
        },
      });

      let sentCount = 0;

      for (const app of appointments) {
        const message =
          `Olá, *${app.client.name}*! Tudo bem? 💅✨\n\n` +
          `Passando para lembrar do seu atendimento amanhã (*${app.date.split('-').reverse().join('/')}*) às *${app.startTime}* para *${app.service.name}* no estúdio *Gislene Oliveira — Beauty Concept*.\n\n` +
          `Poderia nos confirmar sua presença?\n` +
          `*1* - Confirmar presença\n` +
          `*2* - Preciso remarcar / cancelar\n\n` +
          `Te aguardamos com muito carinho! 💕`;

        console.log(`[Lembrete 24h] Enviado para ${app.client.phone}:`, message);

        await prisma.appointment.update({
          where: { id: app.id },
          data: { reminderSent: true },
        });

        sentCount++;
      }

      return { sentCount };
    } catch (error) {
      console.error('Error sending 24h reminders:', error);
      return { sentCount: 0 };
    }
  }

  /**
   * Sends 15-day maintenance reminder for Banho de Gel & Alongamento
   */
  static async send15DayMaintenanceReminders(): Promise<{ sentCount: number }> {
    try {
      const fifteenDaysAgoStr = format(subDays(new Date(), 15), 'yyyy-MM-dd');

      const appointments = await prisma.appointment.findMany({
        where: {
          date: fifteenDaysAgoStr,
          status: 'COMPLETED',
          maintenanceReminderSent: false,
          service: {
            OR: [
              { category: { contains: 'Banho de Gel' } },
              { category: { contains: 'Alongamento' } },
            ],
          },
        },
        include: {
          client: true,
          service: true,
        },
      });

      let sentCount = 0;

      for (const app of appointments) {
        const message =
          `Olá, *${app.client.name}*! Como estão suas unhas? 🌸✨\n\n` +
          `Já faz 15 dias desde o seu procedimento de *${app.service.name}*! Para manter a estrutura forte, prevenir infiltrações e manter o alongamento lindo e natural, o recomendado é realizar a manutenção entre 15 e 20 dias.\n\n` +
          `Deseja agendar sua manutenção?\n` +
          `Responda *1* para conferir os melhores horários livres para esta semana! 💅💖`;

        console.log(`[Lembrete Manutenção 15d] Enviado para ${app.client.phone}:`, message);

        await prisma.appointment.update({
          where: { id: app.id },
          data: { maintenanceReminderSent: true },
        });

        sentCount++;
      }

      return { sentCount };
    } catch (error) {
      console.error('Error sending maintenance reminders:', error);
      return { sentCount: 0 };
    }
  }
}
