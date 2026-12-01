import { Request, Response } from 'express';
import { WhatsAppBotService } from '../services/whatsappBotService.js';
import { prisma } from '../config/prisma.js';

export class WhatsAppController {
  /**
   * Get WhatsApp connection status and live QR code
   */
  static async getStatus(req: Request, res: Response) {
    const statusData = WhatsAppBotService.getStatus();
    const botSetting = await prisma.setting.findUnique({ where: { key: 'bot_enabled' } });
    return res.json({
      ...statusData,
      botEnabled: botSetting ? botSetting.value === 'true' : true,
    });
  }

  /**
   * Request Baileys WhatsApp connection / QR generation
   */
  static async connect(req: Request, res: Response) {
    try {
      await WhatsAppBotService.init();
      return res.json({ message: 'Conexão iniciada. Aguarde o QR Code...' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao iniciar conexão WhatsApp' });
    }
  }

  /**
   * Disconnect Baileys WhatsApp
   */
  static async disconnect(req: Request, res: Response) {
    try {
      await WhatsAppBotService.disconnect();
      return res.json({ message: 'Desconectado com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao desconectar' });
    }
  }

  /**
   * Logout and clear Baileys session
   */
  static async logout(req: Request, res: Response) {
    try {
      await WhatsAppBotService.logout();
      return res.json({ message: 'Sessão encerrada com sucesso. Um novo QR Code pode ser gerado.' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao encerrar sessão' });
    }
  }

  /**
   * Web WhatsApp Simulator Endpoint
   * Allows testing the bot directly in the CRM UI!
   */
  static async simulateMessage(req: Request, res: Response) {
    try {
      const { phone = '5511999999999', message } = req.body;

      if (!message || message.trim() === '') {
        return res.status(400).json({ error: 'Mensagem é obrigatória' });
      }

      const cleanPhone = String(phone).replace(/\D/g, '');
      const reply = await WhatsAppBotService.processIncomingMessage(cleanPhone, message);

      const conv = await prisma.conversationState.findUnique({ where: { phone: cleanPhone } });

      return res.json({
        phone: cleanPhone,
        userMessage: message,
        botReply: reply,
        currentStep: conv?.step || 'IDLE',
      });
    } catch (error) {
      console.error('Simulate message error:', error);
      return res.status(500).json({ error: 'Erro ao processar mensagem no simulador' });
    }
  }

  /**
   * List contacts with active pause (Option 4 - Falar com Gislene)
   */
  static async listPausedContacts(req: Request, res: Response) {
    try {
      const now = new Date();
      const paused = await prisma.conversationState.findMany({
        where: {
          pausedUntil: { gt: now },
        },
        orderBy: { pausedUntil: 'asc' },
      });

      const clientPhones = paused.map((p) => p.phone);
      const clients = await prisma.client.findMany({
        where: { phone: { in: clientPhones } },
      });
      const clientMap = new Map(clients.map((c) => [c.phone, c]));

      const results = paused.map((p) => ({
        phone: p.phone,
        clientName: clientMap.get(p.phone)?.name || 'Cliente',
        pausedUntil: p.pausedUntil,
        lastInteraction: p.lastInteraction,
      }));

      return res.json(results);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao listar conversas pausadas' });
    }
  }

  /**
   * Unpause a contact manually so the bot resumes automated replies
   */
  static async unpauseContact(req: Request, res: Response) {
    try {
      const { phone } = req.params;
      const cleanPhone = phone.replace(/\D/g, '');

      await prisma.conversationState.update({
        where: { phone: cleanPhone },
        data: { pausedUntil: null },
      });

      return res.json({ message: 'Atendimento do bot retomado para este contato' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao retomar atendimento' });
    }
  }
}
