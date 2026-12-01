import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  proto,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { prisma } from '../config/prisma.js';
import { AvailabilityService, minutesToTime, timeToMinutes } from './availabilityService.js';
import { AsyncKeyLock } from '../utils/mutex.js';
import { format, parse } from 'date-fns';

export type WhatsAppConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'CONNECTED';

export class WhatsAppBotService {
  private static socket: WASocket | null = null;
  private static status: WhatsAppConnectionStatus = 'DISCONNECTED';
  private static qrCodeDataUrl: string | null = null;
  private static authDir = path.resolve(process.cwd(), 'baileys_auth');
  private static listeners: Array<(status: WhatsAppConnectionStatus, qr: string | null) => void> = [];

  public static getStatus() {
    return {
      status: this.status,
      qrCode: this.qrCodeDataUrl,
    };
  }

  public static subscribe(callback: (status: WhatsAppConnectionStatus, qr: string | null) => void) {
    this.listeners.push(callback);
    callback(this.status, this.qrCodeDataUrl);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private static notifyListeners() {
    for (const listener of this.listeners) {
      listener(this.status, this.qrCodeDataUrl);
    }
  }

  /**
   * Initializes Baileys WhatsApp connection
   */
  public static async init() {
    try {
      if (!fs.existsSync(this.authDir)) {
        fs.mkdirSync(this.authDir, { recursive: true });
      }

      const { state, saveCreds } = await useMultiFileAuthState(this.authDir);

      this.status = 'CONNECTING';
      this.notifyListeners();

      const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        browser: ['Gislene Oliveira CRM', 'Chrome', '1.0.0'],
        syncFullHistory: false,
      });

      this.socket = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            this.qrCodeDataUrl = await QRCode.toDataURL(qr);
            this.status = 'QR_READY';
            this.notifyListeners();
          } catch (err) {
            console.error('Failed to generate QR data URL:', err);
          }
        }

        if (connection === 'close') {
          const shouldReconnect =
            (lastDisconnect?.error as any)?.output?.statusCode !== DisconnectReason.loggedOut;

          this.status = 'DISCONNECTED';
          this.qrCodeDataUrl = null;
          this.notifyListeners();

          console.log('WhatsApp connection closed. Should reconnect:', shouldReconnect);
          if (shouldReconnect) {
            setTimeout(() => this.init(), 5000);
          }
        } else if (connection === 'open') {
          console.log('✅ WhatsApp Baileys conectado com sucesso!');
          this.status = 'CONNECTED';
          this.qrCodeDataUrl = null;
          this.notifyListeners();
        }
      });

      // Handle incoming messages
      sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
          if (!msg.message || msg.key.fromMe) continue;

          const remoteJid = msg.key.remoteJid;
          if (!remoteJid || remoteJid.includes('@g.us')) continue; // Ignore groups

          const rawText =
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text ||
            '';

          const text = rawText.trim();
          if (!text) continue;

          const cleanPhone = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '');

          // Process bot conversation
          const botReply = await this.processIncomingMessage(cleanPhone, text);

          if (botReply) {
            await sock.sendMessage(remoteJid, { text: botReply });
          }
        }
      });
    } catch (error) {
      console.error('Error starting Baileys socket:', error);
      this.status = 'DISCONNECTED';
      this.notifyListeners();
    }
  }

  /**
   * Disconnects and resets auth state
   */
  public static async disconnect() {
    try {
      if (this.socket) {
        this.socket.end(undefined);
        this.socket = null;
      }
      this.status = 'DISCONNECTED';
      this.qrCodeDataUrl = null;
      this.notifyListeners();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Clears saved authentication session (logout)
   */
  public static async logout() {
    await this.disconnect();
    try {
      if (fs.existsSync(this.authDir)) {
        fs.rmSync(this.authDir, { recursive: true, force: true });
      }
    } catch (e) {
      console.error('Error removing auth dir:', e);
    }
    return { success: true };
  }

  /**
   * Core State Machine for WhatsApp conversational booking
   * This is decoupled so it can be called either from Baileys or from the Web CRM Simulator!
   */
  public static async processIncomingMessage(phone: string, text: string): Promise<string | null> {
    // 1. Check if bot is globally enabled
    const botSetting = await prisma.setting.findUnique({ where: { key: 'bot_enabled' } });
    if (botSetting && botSetting.value === 'false') {
      return null; // Bot is paused globally
    }

    // 2. Fetch or create client & conversation state
    let client = await prisma.client.findUnique({ where: { phone } });
    let conv = await prisma.conversationState.findUnique({ where: { phone } });

    if (!conv) {
      conv = await prisma.conversationState.create({
        data: {
          phone,
          step: 'IDLE',
          lastInteraction: new Date(),
        },
      });
    }

    // 3. Check if contact is paused (Option 4 - Falar com Gislene)
    if (conv.pausedUntil && new Date() < new Date(conv.pausedUntil)) {
      return null; // Muted for Gislene personal chat
    }

    const input = text.trim();
    const lowerInput = input.toLowerCase();

    // Reset command: "menu", "ola", "oi", "inicio", "0"
    if (['menu', 'ola', 'olá', 'oi', 'reiniciar', 'voltar', '0'].includes(lowerInput) && conv.step !== 'IDLE') {
      await prisma.conversationState.update({
        where: { phone },
        data: { step: 'IDLE', dataJson: null },
      });
      return this.renderMainMenu(client?.name);
    }

    // -------------------------------------------------------------
    // STATE: IDLE (Main Menu)
    // -------------------------------------------------------------
    if (conv.step === 'IDLE') {
      if (input === '1') {
        // Option 1: Agendar Horário -> Show Categories
        const categories = await prisma.service.findMany({
          where: { active: true },
          select: { category: true },
          distinct: ['category'],
          orderBy: { category: 'asc' },
        });

        const categoryList = categories.map((c) => c.category);
        const menuLines = categoryList.map((cat, idx) => `*${idx + 1}* - ${cat}`);

        await prisma.conversationState.update({
          where: { phone },
          data: {
            step: 'CHOOSING_CATEGORY',
            dataJson: JSON.stringify({ categories: categoryList }),
            lastInteraction: new Date(),
          },
        });

        return (
          `💅 *Escolha a categoria do procedimento:*\n\n` +
          menuLines.join('\n') +
          `\n\n_Digite o número da categoria desejada (ou 0 para voltar ao menu):_`
        );
      } else if (input === '2') {
        // Option 2: Ver / Cancelar Agendamento
        if (!client) {
          return `Você ainda não possui nenhum agendamento cadastrado conosco. Digite *1* para agendar seu primeiro horário! 💅✨`;
        }

        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const upcomingApp = await prisma.appointment.findFirst({
          where: {
            clientId: client.id,
            date: { gte: todayStr },
            status: { in: ['CONFIRMED', 'PENDING'] },
          },
          include: { service: true },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        });

        if (!upcomingApp) {
          return `Você não possui nenhum agendamento futuro ativo no momento. Digite *1* para marcar um novo horário! 💖`;
        }

        const dateParts = upcomingApp.date.split('-');
        const formattedDate = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;

        await prisma.conversationState.update({
          where: { phone },
          data: {
            step: 'CONFIRM_CANCEL',
            dataJson: JSON.stringify({ appointmentId: upcomingApp.id }),
            lastInteraction: new Date(),
          },
        });

        return (
          `📋 *Seu Agendamento Ativo:*\n\n` +
          `🗓 *Data:* ${formattedDate}\n` +
          `⏰ *Horário:* ${upcomingApp.startTime} às ${upcomingApp.endTime}\n` +
          `💅 *Procedimento:* ${upcomingApp.service.name}\n` +
          `💰 *Valor:* R$ ${upcomingApp.priceCharged.toFixed(2)}\n\n` +
          `O que deseja fazer?\n` +
          `*1* - Cancelar este agendamento\n` +
          `*0* - Manter agendamento e voltar ao menu`
        );
      } else if (input === '3') {
        // Option 3: Ver Catálogo
        return await this.renderCatalog();
      } else if (input === '4') {
        // Option 4: Falar com a Gislene
        const pauseHoursSetting = await prisma.setting.findUnique({ where: { key: 'bot_pause_hours' } });
        const pauseHours = pauseHoursSetting ? Number(pauseHoursSetting.value) : 4;
        const pausedUntil = new Date(Date.now() + pauseHours * 60 * 60 * 1000);

        await prisma.conversationState.update({
          where: { phone },
          data: {
            step: 'IDLE',
            pausedUntil,
            lastInteraction: new Date(),
          },
        });

        return (
          `Pronto! Pausei o atendimento automático para você por *${pauseHours} horas*. 🌸\n\n` +
          `A *Gislene* entrará em contato pessoalmente assim que finalizar o atendimento atual. Pode deixar sua mensagem aqui! 💕`
        );
      } else {
        // Unrecognized input in IDLE -> Show Main Menu
        return this.renderMainMenu(client?.name);
      }
    }

    // -------------------------------------------------------------
    // STATE: CHOOSING_CATEGORY
    // -------------------------------------------------------------
    if (conv.step === 'CHOOSING_CATEGORY') {
      const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
      const categories: string[] = stored.categories || [];
      const choiceIdx = parseInt(input, 10) - 1;

      if (isNaN(choiceIdx) || choiceIdx < 0 || choiceIdx >= categories.length) {
        return `Por favor, digite um número válido entre 1 e ${categories.length} (ou 0 para voltar ao menu inicial):`;
      }

      const selectedCategory = categories[choiceIdx];

      // Fetch active services in this category
      const services = await prisma.service.findMany({
        where: { category: selectedCategory, active: true },
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      });

      if (services.length === 0) {
        return `Nenhum procedimento disponível nesta categoria no momento. Digite 0 para voltar.`;
      }

      const serviceList = services.map((s, idx) => {
        const durHours = Math.floor(s.durationMinutes / 60);
        const durMins = s.durationMinutes % 60;
        const durStr = durHours > 0 ? (durMins > 0 ? `${durHours}h${durMins}min` : `${durHours}h`) : `${durMins}min`;
        return `*${idx + 1}* - ${s.name}\n   💰 R$ ${s.price.toFixed(2)} | ⏳ ${durStr}`;
      });

      await prisma.conversationState.update({
        where: { phone },
        data: {
          step: 'CHOOSING_SERVICE',
          selectedCategory,
          dataJson: JSON.stringify({
            services: services.map((s) => ({ id: s.id, name: s.name, price: s.price, duration: s.durationMinutes })),
          }),
          lastInteraction: new Date(),
        },
      });

      return (
        `✨ *${selectedCategory}*\n` +
        `_Todos os procedimentos incluem esmaltação, cutilagem e decoração._\n\n` +
        serviceList.join('\n\n') +
        `\n\n_Digite o número do procedimento desejado (ou 0 para voltar):_`
      );
    }

    // -------------------------------------------------------------
    // STATE: CHOOSING_SERVICE
    // -------------------------------------------------------------
    if (conv.step === 'CHOOSING_SERVICE') {
      const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
      const services: Array<{ id: string; name: string; price: number; duration: number }> = stored.services || [];
      const choiceIdx = parseInt(input, 10) - 1;

      if (isNaN(choiceIdx) || choiceIdx < 0 || choiceIdx >= services.length) {
        return `Por favor, escolha um número de serviço válido entre 1 e ${services.length} (ou 0 para voltar):`;
      }

      const chosenService = services[choiceIdx];

      // Query available dates with at least 1 open slot
      const availableDates = await AvailabilityService.getAvailableDates(chosenService.duration, 14, 5);

      if (availableDates.length === 0) {
        return (
          `Puxa, não encontramos horários livres para os próximos 14 dias para este procedimento.\n` +
          `Digite *4* para falar diretamente com a Gislene para tentarmos um encaixe especial!`
        );
      }

      const dateMenu = availableDates.map(
        (d, idx) => `*${idx + 1}* - ${d.formatted} (${d.slotsCount} horários livres)`
      );

      await prisma.conversationState.update({
        where: { phone },
        data: {
          step: 'CHOOSING_DATE',
          selectedServiceId: chosenService.id,
          dataJson: JSON.stringify({
            service: chosenService,
            availableDates,
          }),
          lastInteraction: new Date(),
        },
      });

      return (
        `🗓 *Procedimento selecionado:* ${chosenService.name}\n\n` +
        `Escolha um dos próximos dias disponíveis:\n` +
        dateMenu.join('\n') +
        `\n\n_Digite o número da data desejada (ou 0 para voltar):_`
      );
    }

    // -------------------------------------------------------------
    // STATE: CHOOSING_DATE
    // -------------------------------------------------------------
    if (conv.step === 'CHOOSING_DATE') {
      const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
      const availableDates: Array<{ date: string; formatted: string }> = stored.availableDates || [];
      const choiceIdx = parseInt(input, 10) - 1;

      if (isNaN(choiceIdx) || choiceIdx < 0 || choiceIdx >= availableDates.length) {
        return `Por favor, selecione um número de data válido entre 1 e ${availableDates.length} (ou 0 para voltar):`;
      }

      const chosenDate = availableDates[choiceIdx];
      const service = stored.service;

      // Query exact available slots on this date
      const slots = await AvailabilityService.getAvailableSlots(chosenDate.date, service.duration);

      if (slots.length === 0) {
        return `Os horários para este dia foram preenchidos recentemente. Por favor, escolha outra data ou digite 0 para voltar.`;
      }

      const slotMenu = slots.map((s, idx) => `*${idx + 1}* - ${s}`);

      await prisma.conversationState.update({
        where: { phone },
        data: {
          step: 'CHOOSING_TIME',
          selectedDate: chosenDate.date,
          dataJson: JSON.stringify({
            service,
            dateObj: chosenDate,
            slots,
          }),
          lastInteraction: new Date(),
        },
      });

      return (
        `⏰ *Horários disponíveis para ${chosenDate.formatted}:*\n\n` +
        slotMenu.join('\n') +
        `\n\n_Digite o número do horário desejado:_`
      );
    }

    // -------------------------------------------------------------
    // STATE: CHOOSING_TIME
    // -------------------------------------------------------------
    if (conv.step === 'CHOOSING_TIME') {
      const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
      const slots: string[] = stored.slots || [];
      const choiceIdx = parseInt(input, 10) - 1;

      if (isNaN(choiceIdx) || choiceIdx < 0 || choiceIdx >= slots.length) {
        return `Por favor, escolha um número de horário válido entre 1 e ${slots.length}:`;
      }

      const chosenTime = slots[choiceIdx];
      const service = stored.service;
      const dateObj = stored.dateObj;

      // Check if client has a name registered
      if (!client || !client.name || client.name.trim() === '') {
        // Need to ask client name
        await prisma.conversationState.update({
          where: { phone },
          data: {
            step: 'CONFIRMING_NAME',
            selectedTime: chosenTime,
            dataJson: JSON.stringify({
              service,
              dateObj,
              chosenTime,
            }),
            lastInteraction: new Date(),
          },
        });

        return `Quase lá! Como é sua primeira vez agendando por aqui, por favor digite o seu *Nome Completo*:`;
      } else {
        // Client already has name -> finalize booking immediately
        return await this.finalizeBooking(phone, client.name, service, dateObj.date, chosenTime);
      }
    }

    // -------------------------------------------------------------
    // STATE: CONFIRMING_NAME
    // -------------------------------------------------------------
    if (conv.step === 'CONFIRMING_NAME') {
      const clientName = input.replace(/[^\p{L}\s]/gu, '').trim();

      if (clientName.length < 2) {
        return `Por favor, digite seu nome e sobrenome para confirmarmos o agendamento:`;
      }

      // Upsert client with phone
      client = await prisma.client.upsert({
        where: { phone },
        update: { name: clientName },
        create: {
          name: clientName,
          phone,
        },
      });

      const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
      const service = stored.service;
      const dateStr = stored.dateObj.date;
      const chosenTime = stored.chosenTime;

      return await this.finalizeBooking(phone, clientName, service, dateStr, chosenTime);
    }

    // -------------------------------------------------------------
    // STATE: CONFIRM_CANCEL
    // -------------------------------------------------------------
    if (conv.step === 'CONFIRM_CANCEL') {
      if (input === '1') {
        const stored = conv.dataJson ? JSON.parse(conv.dataJson) : {};
        if (stored.appointmentId) {
          await prisma.appointment.update({
            where: { id: stored.appointmentId },
            data: { status: 'CANCELLED' },
          });
        }

        await prisma.conversationState.update({
          where: { phone },
          data: { step: 'IDLE', dataJson: null },
        });

        return (
          `✅ *Agendamento cancelado com sucesso!*\n\n` +
          `O horário foi liberado. Quando desejar marcar um novo atendimento, estaremos aqui de braços abertos. 💖\n\n` +
          `Digite *1* a qualquer momento para um novo agendamento.`
        );
      } else {
        await prisma.conversationState.update({
          where: { phone },
          data: { step: 'IDLE', dataJson: null },
        });
        return `Perfeito! Seu agendamento permanece confirmado. Te esperamos! 💅✨`;
      }
    }

    return this.renderMainMenu(client?.name);
  }

  /**
   * Finalizes booking in database and returns formatted WhatsApp confirmation.
   * Uses AsyncKeyLock and Prisma transactions to prevent race conditions when two clients
   * confirm the same slot at the exact same moment. If a client is locked out, provides
   * a helpful reselection message with remaining open slots instead of dropping the conversation.
   */
  private static async finalizeBooking(
    phone: string,
    clientName: string,
    service: { id: string; name: string; price: number; duration: number },
    dateStr: string,
    startTime: string
  ): Promise<string> {
    const startMin = timeToMinutes(startTime);
    const endMin = startMin + service.duration;
    const endTime = minutesToTime(endMin);

    const dateParts = dateStr.split('-');
    const formattedDate = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;

    // Execute within Mutex lock to strictly serialize bookings on the same date
    const result = await AsyncKeyLock.runExclusive(`booking:${dateStr}`, async () => {
      // 1. Double check slot availability atomically inside lock
      const check = await AvailabilityService.isSlotAvailable(dateStr, startTime, endTime);
      if (!check.available) {
        return { success: false, conflictReason: check.conflictReason };
      }

      // 2. Ensure client exists
      let client = await prisma.client.findUnique({ where: { phone } });
      if (!client) {
        client = await prisma.client.create({
          data: { name: clientName, phone },
        });
      } else if (!client.name || client.name.trim() === '') {
        client = await prisma.client.update({
          where: { id: client.id },
          data: { name: clientName },
        });
      }

      // 3. Create appointment atomically in transaction
      const appointment = await prisma.$transaction(async (tx) => {
        // Re-check overlap inside transaction for DB-level guarantee
        const overlapping = await tx.appointment.findFirst({
          where: {
            date: dateStr,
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
          throw new Error('SLOT_TAKEN');
        }

        return await tx.appointment.create({
          data: {
            clientId: client.id,
            serviceId: service.id,
            date: dateStr,
            startTime,
            endTime,
            status: 'CONFIRMED',
            priceCharged: service.price,
            source: 'WHATSAPP',
          },
        });
      });

      return { success: true, appointment, client };
    }).catch((err) => {
      return { success: false, conflictReason: 'SLOT_TAKEN' };
    });

    // If booking was blocked / locked out because another person confirmed first:
    if (!result.success) {
      // Query remaining free slots for this day so the client can immediately pick another time!
      const remainingSlots = await AvailabilityService.getAvailableSlots(dateStr, service.duration);

      if (remainingSlots.length > 0) {
        const slotMenu = remainingSlots.map((s, idx) => `*${idx + 1}* - ${s}`).join('\n');

        // Keep state in CHOOSING_TIME with updated slots
        await prisma.conversationState.update({
          where: { phone },
          data: {
            step: 'CHOOSING_TIME',
            selectedDate: dateStr,
            dataJson: JSON.stringify({
              service,
              dateObj: { date: dateStr, formatted: formattedDate },
              slots: remainingSlots,
            }),
            lastInteraction: new Date(),
          },
        });

        return (
          `⚠️ *Ops! O horário das ${startTime} acabou de ser reservado por outra cliente que confirmou um instante antes.* 💅\n\n` +
          `Não se preocupe! Ainda temos estes excelentes horários disponíveis para o seu procedimento no dia *${formattedDate}*:\n\n` +
          `${slotMenu}\n\n` +
          `_Por favor, digite o número do novo horário que você prefere (ou 0 para voltar ao menu):_`
        );
      } else {
        // If all slots on that date were taken, show next available dates
        const nextDates = await AvailabilityService.getAvailableDates(service.duration, 14, 5);

        if (nextDates.length > 0) {
          const dateMenu = nextDates.map(
            (d, idx) => `*${idx + 1}* - ${d.formatted} (${d.slotsCount} horários livres)`
          ).join('\n');

          await prisma.conversationState.update({
            where: { phone },
            data: {
              step: 'CHOOSING_DATE',
              selectedServiceId: service.id,
              dataJson: JSON.stringify({
                service,
                availableDates: nextDates,
              }),
              lastInteraction: new Date(),
            },
          });

          return (
            `⚠️ *Ops! Todos os horários do dia ${formattedDate} acabaram de se esgotar por outra cliente.* 😔💅\n\n` +
            `Mas não se preocupe! Temos vagas nos próximos dias:\n\n` +
            `${dateMenu}\n\n` +
            `_Por favor, digite o número da nova data desejada (ou 0 para voltar ao menu):_`
          );
        } else {
          await prisma.conversationState.update({
            where: { phone },
            data: { step: 'IDLE', dataJson: null },
          });

          return (
            `Puxa, todos os horários dos próximos dias foram preenchidos.\n` +
            `Digite *4* para falar diretamente com a Gislene para tentarmos um encaixe especial para você! 💕`
          );
        }
      }
    }

    // SUCCESS: Reset conversation state
    await prisma.conversationState.update({
      where: { phone },
      data: {
        step: 'IDLE',
        selectedCategory: null,
        selectedServiceId: null,
        selectedDate: null,
        selectedTime: null,
        dataJson: null,
        lastInteraction: new Date(),
      },
    });

    return (
      `🎉 *Agendamento Confirmado com Sucesso!*\n\n` +
      `👤 *Cliente:* ${clientName}\n` +
      `💅 *Procedimento:* ${service.name}\n` +
      `🗓 *Data:* ${formattedDate}\n` +
      `⏰ *Horário:* ${startTime} às ${endTime}\n` +
      `💰 *Valor:* R$ ${service.price.toFixed(2)}\n` +
      `📍 *Local:* Gislene Oliveira — Beauty Concept\n\n` +
      `✨ _Todos os nossos procedimentos incluem esmaltação, cutilagem e decoração impecável._\n\n` +
      `Enviaremos um lembrete no dia anterior. Qualquer dúvida ou imprevisto, é só nos chamar aqui. Te esperamos! 💖🌸`
    );
  }

  /**
   * Main Menu Formatter
   */
  private static renderMainMenu(clientName?: string | null): string {
    const greeting = clientName ? `Olá, *${clientName}*!` : `Olá!`;

    return (
      `${greeting} Seja muito bem-vinda ao *Gislene Oliveira — Beauty Concept* 💅✨\n` +
      `_Especialista em alongamento de unhas e naturalidade._\n\n` +
      `Como posso te ajudar hoje?\n` +
      `*1* - Agendar horário\n` +
      `*2* - Ver / Cancelar meu agendamento\n` +
      `*3* - Ver catálogo de serviços e valores\n` +
      `*4* - Falar diretamente com a Gislene\n\n` +
      `_Digite apenas o número da opção desejada:_`
    );
  }

  /**
   * Full Catalog Formatter
   */
  private static async renderCatalog(): Promise<string> {
    const services = await prisma.service.findMany({
      where: { active: true },
      orderBy: [{ category: 'asc' }, { order: 'asc' }],
    });

    const grouped: Record<string, typeof services> = {};
    for (const s of services) {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push(s);
    }

    let catalogText = `🌸 *Catálogo de Procedimentos — Gislene Oliveira*\n`;
    catalogText += `_Todos os procedimentos incluem esmaltação, cutilagem e decoração._\n\n`;

    for (const [category, items] of Object.entries(grouped)) {
      catalogText += `💅 *${category.toUpperCase()}*\n`;
      for (const item of items) {
        catalogText += `• *${item.name}*: R$ ${item.price.toFixed(2)}\n`;
      }
      catalogText += `\n`;
    }

    catalogText += `Deseja agendar? Digite *1* para escolher seu horário! 💖`;
    return catalogText;
  }
}
