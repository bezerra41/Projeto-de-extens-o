import { prisma } from './config/prisma.js';
import { AvailabilityService } from './services/availabilityService.js';
import { WhatsAppBotService } from './services/whatsappBotService.js';
import { CronService } from './services/cronService.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { format, addDays } from 'date-fns';

async function runTests() {
  console.log('🧪 ========================================================');
  console.log('🧪 INICIANDO TESTE COMPLETO DE VERIFICAÇÃO DO SISTEMA');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName} ${detail ? `- ${detail}` : ''}`);
      failed++;
    }
  }

  try {
    // 1. Database & Seed verification
    console.log('--- 1. Verificação do Catálogo de Serviços (Seed) ---');
    const services = await prisma.service.findMany({ where: { active: true } });
    assert(services.length >= 14, `Catálogo de serviços populado (${services.length} serviços encontrados)`);

    const fibra = services.find((s) => s.name.includes('Fibra de Vidro'));
    assert(!!fibra, 'Alongamento em Fibra de Vidro encontrado no banco');

    const banho = services.find((s) => s.category.includes('Banho de Gel'));
    assert(!!banho, 'Banho de Gel cadastrado com sucesso');

    // 2. Authentication Test
    console.log('\n--- 2. Autenticação & Usuário Administrador ---');
    const admin = await prisma.user.findUnique({ where: { email: 'gislene@beautyconcept.com' } });
    assert(!!admin, 'Usuário Admin (gislene@beautyconcept.com) existe no banco');

    const passwordMatches = admin ? await bcrypt.compare('admin123', admin.password) : false;
    assert(passwordMatches, 'Senha inicial admin123 confere via bcrypt');

    // 3. Engine de Horários e Disponibilidade
    console.log('\n--- 3. Motor de Disponibilidade & Prevenção de Conflitos ---');
    const tomorrowStr = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    const testPhone = '5511999997777';

    // Clean any previous test artifacts
    await prisma.appointment.deleteMany({ where: { client: { phone: testPhone } } });
    await prisma.appointment.deleteMany({ where: { date: tomorrowStr } });
    await prisma.client.deleteMany({ where: { phone: testPhone } });
    await prisma.conversationState.deleteMany({ where: { phone: testPhone } });
    await prisma.scheduleBlock.deleteMany({ where: { date: { in: [tomorrowStr, '2026-11-13'] } } });
    await prisma.setting.upsert({
      where: { key: 'bot_enabled' },
      update: { value: 'true' },
      create: { key: 'bot_enabled', value: 'true' },
    });
    
    // Test with lunch unblocked
    await prisma.setting.upsert({
      where: { key: 'lunch_block_enabled' },
      update: { value: 'false' },
      create: { key: 'lunch_block_enabled', value: 'false' },
    });
    const slotsNoLunchBlock = await AvailabilityService.getAvailableSlots(tomorrowStr, 90);
    const has12 = slotsNoLunchBlock.includes('12:00');
    assert(has12, 'Com almoço liberado, horário 12:00 está disponível para encaixe');

    // Test with lunch blocked
    await prisma.setting.upsert({
      where: { key: 'lunch_block_enabled' },
      update: { value: 'true' },
      create: { key: 'lunch_block_enabled', value: 'true' },
    });
    const slotsWithLunchBlock = await AvailabilityService.getAvailableSlots(tomorrowStr, 90);
    const no12 = !slotsWithLunchBlock.includes('12:00');
    assert(no12, 'Com almoço bloqueado (12h-13h), horário 12:00 é devidamente protegido e removido dos livres');

    // Test with lunch blocked globally, but freed via date override
    await prisma.setting.upsert({
      where: { key: 'lunch_date_overrides' },
      update: { value: JSON.stringify({ [tomorrowStr]: false }) },
      create: { key: 'lunch_date_overrides', value: JSON.stringify({ [tomorrowStr]: false }) },
    });
    const slotsOverriddenOpen = await AvailabilityService.getAvailableSlots(tomorrowStr, 90);
    assert(slotsOverriddenOpen.includes('12:00'), 'Override diário de almoço liberado (false) sobrepõe o global e libera 12:00');

    // Clean up override
    await prisma.setting.delete({ where: { key: 'lunch_date_overrides' } });

    // Test Closed Days Feature (Dias que não vai abrir, ex: 13/11 aniversário da filha)
    console.log('\n--- 3.1 Teste de Dias Fechados & Feriados Específicos ---');
    const closedTestDate = '2026-11-13';
    // Clean prior test
    await prisma.scheduleBlock.deleteMany({ where: { date: closedTestDate } });

    // Create closed day block
    await prisma.scheduleBlock.create({
      data: {
        date: closedTestDate,
        startTime: '00:00',
        endTime: '23:59',
        reason: 'Aniversário da minha filha',
        isRecurring: false,
      },
    });

    const isClosedCheck = await AvailabilityService.isDateClosed(closedTestDate);
    assert(isClosedCheck.closed, 'Dia 13/11 identificado como Fechado pelo motor');
    assert(isClosedCheck.reason === 'Aniversário da minha filha', 'Motivo correto preservado');

    const closedSlots = await AvailabilityService.getAvailableSlots(closedTestDate, 90);
    assert(closedSlots.length === 0, 'Dia fechado retorna 0 horários disponíveis no motor e WhatsApp');

    const conflictClosed = await AvailabilityService.isSlotAvailable(closedTestDate, '10:00', '11:30');
    assert(!conflictClosed.available, 'Tentativa de agendamento em dia fechado bloqueada com conflito');
    assert(!!conflictClosed.conflictReason && conflictClosed.conflictReason.includes('fechado'), 'Mensagem explicativa de fechamento exibida');

    // Reopen day
    await prisma.scheduleBlock.deleteMany({ where: { date: closedTestDate } });
    const reopenedCheck = await AvailabilityService.isDateClosed(closedTestDate);
    assert(!reopenedCheck.closed, 'Dia 13/11 reaberto com sucesso após remoção do bloqueio');

    // Test Collision Detection
    const checkFree = await AvailabilityService.isSlotAvailable(tomorrowStr, '09:00', '10:30');
    assert(checkFree.available, 'Horário livre 09:00 - 10:30 validado com sucesso');

    // 4. WhatsApp Bot State Machine & Simulator Test
    console.log('\n--- 4. Fluxo Conversacional do Bot WhatsApp ---');

    // Reset state and client for clean test
    await prisma.appointment.deleteMany({ where: { client: { phone: testPhone } } });
    await prisma.client.deleteMany({ where: { phone: testPhone } });
    await prisma.conversationState.deleteMany({ where: { phone: testPhone } });

    // Step A: Greeting
    const reply1 = await WhatsAppBotService.processIncomingMessage(testPhone, 'Oi');
    assert(!!reply1 && reply1.includes('Seja muito bem-vinda'), 'Saudação acolhedora e menu inicial exibido');
    assert(!!reply1 && reply1.includes('*1* - Agendar horário'), 'Opção 1 (Agendar) presente no menu');
    assert(!!reply1 && reply1.includes('*4* - Falar diretamente com a Gislene'), 'Opção 4 (Falar com manicure) presente');

    // Step B: Choose Option 3 (Catálogo)
    const replyCatalog = await WhatsAppBotService.processIncomingMessage(testPhone, '3');
    assert(!!replyCatalog && replyCatalog.includes('Catálogo de Procedimentos'), 'Exibição completa do catálogo e valores');

    // Step C: Choose Option 4 (Falar com Gislene)
    const replyPause = await WhatsAppBotService.processIncomingMessage(testPhone, '4');
    assert(!!replyPause && replyPause.includes('Pausei o atendimento automático'), 'Pausa do robô para atendimento humano ativada');

    // Verify contact is ignored during pause
    const replyIgnored = await WhatsAppBotService.processIncomingMessage(testPhone, 'Olá de novo');
    assert(replyIgnored === null, 'Enquanto pausado, robô fica em silêncio para a Gislene responder pessoalmente');

    // Unpause contact
    await prisma.conversationState.update({ where: { phone: testPhone }, data: { pausedUntil: null } });

    // Step D: Full booking flow (1 -> Category -> Service -> Date -> Time -> Name)
    await WhatsAppBotService.processIncomingMessage(testPhone, 'menu');
    const replyBook = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    assert(!!replyBook && replyBook.includes('Escolha a categoria'), 'Fluxo de agendamento: seleção de categorias');

    const replyCategory = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    assert(!!replyCategory && replyCategory.includes('procedimento'), 'Seleção de procedimento dentro da categoria');

    const replyService = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    assert(!!replyService && replyService.includes('próximos dias'), 'Consulta de disponibilidade real no banco e oferta de datas');

    const replyDate = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    assert(!!replyDate && replyDate.includes('Horários disponíveis'), 'Lista de horários livres compatíveis com a duração');

    const replyTime = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    // As it is a new phone, it will ask client name
    assert(!!replyTime && replyTime.includes('Nome Completo'), 'Solicitação de nome completo para nova cliente');

    const replyConfirm = await WhatsAppBotService.processIncomingMessage(testPhone, 'Beatriz Teste');
    assert(!!replyConfirm && replyConfirm.includes('Agendamento Confirmado com Sucesso'), 'Agendamento gravado no banco e resumo formatado retornado');

    // Verify appointment was created in DB
    const clientRecord = await prisma.client.findUnique({ where: { phone: testPhone } });
    assert(!!clientRecord, 'Cliente cadastrada automaticamente no CRM com telefone e nome');

    const appRecord = clientRecord
      ? await prisma.appointment.findFirst({ where: { clientId: clientRecord.id } })
      : null;
    assert(!!appRecord && appRecord.status === 'CONFIRMED', 'Agendamento registrado como CONFIRMED no banco de dados');

    // Step E: Cancel booking via Option 2
    await WhatsAppBotService.processIncomingMessage(testPhone, 'menu');
    const replyCancelMenu = await WhatsAppBotService.processIncomingMessage(testPhone, '2');
    assert(!!replyCancelMenu && replyCancelMenu.includes('Seu Agendamento Ativo'), 'Opção 2 localiza agendamento ativo e pergunta se quer cancelar');

    const replyCancelConfirm = await WhatsAppBotService.processIncomingMessage(testPhone, '1');
    assert(!!replyCancelConfirm && replyCancelConfirm.includes('Agendamento cancelado com sucesso'), 'Agendamento cancelado com sucesso e horário liberado');

    const appUpdated = appRecord ? await prisma.appointment.findUnique({ where: { id: appRecord.id } }) : null;
    assert(appUpdated?.status === 'CANCELLED', 'Status no banco atualizado para CANCELLED');

    // 4.1 Concurrency & Race Condition Simulation (Duas pessoas confirmando o mesmo horário no mesmo milissegundo)
    console.log('\n--- 4.1 Simulação de Concorrência Extrema (Race Condition) ---');
    const phoneClientA = '5511999991111';
    const phoneClientB = '5511999992222';

    // Cleanup test clients
    await prisma.appointment.deleteMany({ where: { client: { phone: { in: [phoneClientA, phoneClientB] } } } });
    await prisma.client.deleteMany({ where: { phone: { in: [phoneClientA, phoneClientB] } } });
    await prisma.conversationState.deleteMany({ where: { phone: { in: [phoneClientA, phoneClientB] } } });

    // Client A registers name beforehand
    await prisma.client.create({ data: { name: 'Camila Ferreira', phone: phoneClientA } });
    // Client B registers name beforehand
    await prisma.client.create({ data: { name: 'Juliana Paes', phone: phoneClientB } });

    // Both initiate booking for the same service and date
    await WhatsAppBotService.processIncomingMessage(phoneClientA, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientA, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientA, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientA, '1'); // now at CHOOSING_TIME

    await WhatsAppBotService.processIncomingMessage(phoneClientB, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientB, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientB, '1');
    await WhatsAppBotService.processIncomingMessage(phoneClientB, '1'); // now at CHOOSING_TIME

    console.log('⚡ Disparando confirmação simultânea do horário *1* por Camila e Juliana exatamente ao mesmo tempo...');
    const [resultA, resultB] = await Promise.all([
      WhatsAppBotService.processIncomingMessage(phoneClientA, '1'),
      WhatsAppBotService.processIncomingMessage(phoneClientB, '1'),
    ]);

    const aWon = Boolean(resultA?.includes('Agendamento Confirmado com Sucesso'));
    const bWon = Boolean(resultB?.includes('Agendamento Confirmado com Sucesso'));
    const aLockedOut = Boolean(resultA?.includes('acabou de ser reservado por outra cliente'));
    const bLockedOut = Boolean(resultB?.includes('acabou de ser reservado por outra cliente'));

    assert((aWon && bLockedOut) || (bWon && aLockedOut), 'Exatamente 1 cliente garantiu o horário e a outra foi travada com gentileza');
    assert((aWon && !bWon) || (bWon && !aWon), 'Nunca permitiu 2 agendamentos no mesmo horário (zero sobreposição)');

    // Verify the locked out client gets immediate alternative slots without resetting conversation
    const lockedClientPhone = aLockedOut ? phoneClientA : phoneClientB;
    const lockedResult = aLockedOut ? resultA : resultB;
    assert(
      !!lockedResult && lockedResult.includes('Não se preocupe! Ainda temos estes excelentes horários disponíveis'),
      'Cliente que perdeu a disputa recebeu lista com os horários restantes'
    );

    // The locked out client now simply picks option '1' of the remaining slots
    const recoveredBooking = await WhatsAppBotService.processIncomingMessage(lockedClientPhone, '1');
    assert(
      !!recoveredBooking && recoveredBooking.includes('Agendamento Confirmado com Sucesso'),
      'Cliente travada selecionou o próximo horário livre e confirmou sem perder a conversa'
    );

    // Cleanup concurrency clients
    await prisma.appointment.deleteMany({ where: { client: { phone: { in: [phoneClientA, phoneClientB] } } } });
    await prisma.client.deleteMany({ where: { phone: { in: [phoneClientA, phoneClientB] } } });
    await prisma.conversationState.deleteMany({ where: { phone: { in: [phoneClientA, phoneClientB] } } });

    // 5. Cron Reminders Routine
    console.log('\n--- 5. Rotinas Cron de Lembretes (24h & Manutenção 15d) ---');
    const r24 = await CronService.send24hReminders();
    assert(typeof r24.sentCount === 'number', 'Rotina de lembretes 24h executou sem erros');

    const r15 = await CronService.send15DayMaintenanceReminders();
    assert(typeof r15.sentCount === 'number', 'Rotina de manutenção preventiva 15 dias executou sem erros');

    // Summary
    console.log('\n========================================================');
    console.log(`🎉 TESTES CONCLUÍDOS: ${passed} PASSOU | ${failed} FALHOU`);
    console.log('========================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Erro inesperado durante os testes:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runTests();
