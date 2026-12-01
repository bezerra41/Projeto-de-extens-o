import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for Gislene Oliveira — Beauty Concept...');

  // 1. Create or update Admin User
  const adminEmail = process.env.ADMIN_EMAIL || 'gislene@beautyconcept.com';
  const rawPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const hashedPassword = await bcrypt.hash(rawPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      password: hashedPassword,
    },
    create: {
      name: 'Gislene Oliveira',
      email: adminEmail,
      password: hashedPassword,
      role: 'ADMIN',
    },
  });
  console.log(`👤 Admin user ready: ${admin.email}`);

  // 2. Initial Services Catalog
  const initialServices = [
    // Manicure e Pedicure
    {
      name: 'Pé e Mão',
      category: 'Manicure e Pedicure',
      price: 70.0,
      durationMinutes: 90,
      description: 'Unhas naturais, esmaltes convencionais. Inclui esmaltação, cutilagem e decoração.',
      order: 1,
    },
    {
      name: 'Apenas Pé',
      category: 'Manicure e Pedicure',
      price: 45.0,
      durationMinutes: 45,
      description: 'Unhas naturais, esmaltes convencionais. Cutilagem e esmaltação dos pés.',
      order: 2,
    },
    {
      name: 'Apenas Mão',
      category: 'Manicure e Pedicure',
      price: 45.0,
      durationMinutes: 45,
      description: 'Unhas naturais, esmaltes convencionais. Cutilagem e esmaltação das mãos.',
      order: 3,
    },

    // Esmaltação em Gel
    {
      name: 'Aplicação (Esmaltação em Gel)',
      category: 'Esmaltação em Gel',
      price: 80.0,
      durationMinutes: 90,
      description: 'Esmaltação duradoura em gel com secagem em cabine LED/UV. Cutilagem e decoração inclusas.',
      order: 4,
    },

    // Banho de Gel
    {
      name: 'Aplicação (Banho de Gel)',
      category: 'Banho de Gel',
      price: 110.0,
      durationMinutes: 90,
      description: 'Camada protetora de gel sobre o comprimento natural para fortalecimento. Inclui cutilagem e esmaltação.',
      order: 5,
    },
    {
      name: 'Manutenção 15 a 20 dias (Banho de Gel)',
      category: 'Banho de Gel',
      price: 110.0,
      durationMinutes: 90,
      description: 'Nivelamento e reposição do gel, mantendo a proteção da lâmina natural.',
      order: 6,
    },

    // Alongamento Molde Russo / Molde F1
    {
      name: 'Aplicação Molde Russo/F1 (Curtas ou Médias)',
      category: 'Alongamento Molde Russo / Molde F1',
      price: 150.0,
      durationMinutes: 90,
      description: 'Alongamento anatômico com acabamento fino e natural. Inclui esmaltação, cutilagem e decoração.',
      order: 7,
    },
    {
      name: 'Manutenção Molde Russo/F1 (Curtas ou Médias)',
      category: 'Alongamento Molde Russo / Molde F1',
      price: 125.0,
      durationMinutes: 90,
      description: 'Manutenção preventiva (15 a 20 dias). Reposicionamento do ponto de tensão e decoração.',
      order: 8,
    },
    {
      name: 'Aplicação Molde Russo/F1 (Longas ou Extralongas)',
      category: 'Alongamento Molde Russo / Molde F1',
      price: 160.0,
      durationMinutes: 90,
      description: 'Alongamento estruturado com curvatura elegante. Inclui esmaltação, cutilagem e decoração.',
      order: 9,
    },
    {
      name: 'Manutenção Molde Russo/F1 (Longas ou Extralongas)',
      category: 'Alongamento Molde Russo / Molde F1',
      price: 130.0,
      durationMinutes: 90,
      description: 'Manutenção (15 a 20 dias) para unhas longas. Reforço de borda livre e nova esmaltação.',
      order: 10,
    },

    // Alongamento em Fibra de Vidro
    {
      name: 'Aplicação Fibra de Vidro (Curtas ou Médias)',
      category: 'Alongamento em Fibra de Vidro',
      price: 150.0,
      durationMinutes: 90,
      description: 'Trama de filamentos de vidro moldados com extrema naturalidade e resistência. Inclui cutilagem e arte.',
      order: 11,
    },
    {
      name: 'Manutenção Fibra de Vidro (Curtas ou Médias)',
      category: 'Alongamento em Fibra de Vidro',
      price: 125.0,
      durationMinutes: 90,
      description: 'Manutenção (15 a 20 dias). Reforço da estrutura e acabamento impecável.',
      order: 12,
    },
    {
      name: 'Aplicação Fibra de Vidro (Longas ou Extralongas)',
      category: 'Alongamento em Fibra de Vidro',
      price: 160.0,
      durationMinutes: 90,
      description: 'Alongamento de alta resistência para comprimento expressivo com curvatura C refinada.',
      order: 13,
    },
    {
      name: 'Manutenção Fibra de Vidro (Longas ou Extralongas)',
      category: 'Alongamento em Fibra de Vidro',
      price: 130.0,
      durationMinutes: 90,
      description: 'Manutenção (15 a 20 dias) com nivelamento do crescimento e renovação de esmaltação.',
      order: 14,
    },
  ];

  for (const s of initialServices) {
    const existing = await prisma.service.findFirst({
      where: { name: s.name, category: s.category },
    });
    if (existing) {
      await prisma.service.update({
        where: { id: existing.id },
        data: s,
      });
    } else {
      await prisma.service.create({
        data: s,
      });
    }
  }
  console.log(`💅 ${initialServices.length} serviços cadastrados com sucesso!`);

  // 3. Settings: Horário de Atendimento e Almoço
  const defaultBusinessHours = {
    // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    1: { active: true, start: '08:00', end: '19:00' },
    2: { active: true, start: '08:00', end: '19:00' },
    3: { active: true, start: '08:00', end: '19:00' },
    4: { active: true, start: '08:00', end: '19:00' },
    5: { active: true, start: '08:00', end: '19:00' },
    6: { active: true, start: '08:00', end: '19:00' },
    0: { active: false, start: '09:00', end: '14:00' }, // Domingo fechado por padrão
  };

  const initialSettings = [
    {
      key: 'business_hours',
      value: JSON.stringify(defaultBusinessHours),
      description: 'Horário de atendimento por dia da semana',
    },
    {
      key: 'lunch_block_enabled',
      value: 'true',
      description: 'Bloqueio rápido de almoço (12:00 às 13:00)',
    },
    {
      key: 'lunch_start',
      value: '12:00',
      description: 'Início do horário de almoço',
    },
    {
      key: 'lunch_end',
      value: '13:00',
      description: 'Fim do horário de almoço',
    },
    {
      key: 'bot_enabled',
      value: 'true',
      description: 'Status do bot de agendamento automático no WhatsApp',
    },
    {
      key: 'bot_pause_hours',
      value: '4',
      description: 'Tempo em horas que o bot pausa ao solicitar falar com a Gislene',
    },
    {
      key: 'studio_name',
      value: 'Gislene Oliveira — Beauty Concept',
      description: 'Nome fantasia do estúdio',
    },
    {
      key: 'studio_phone',
      value: '(11) 98765-4321',
      description: 'WhatsApp de atendimento',
    },
  ];

  for (const set of initialSettings) {
    await prisma.setting.upsert({
      where: { key: set.key },
      update: { value: set.value },
      create: set,
    });
  }
  console.log(`⚙️ Configurações base inicializadas!`);

  // 4. Sample Clients & Initial Appointments for CRM visual display
  const sampleClients = [
    {
      name: 'Mariana Silveira',
      phone: '5511988881111',
      notes: 'Prefere formato amendoado e cutículas suaves. Alérgica a esmaltes com formaldeído.',
    },
    {
      name: 'Camila Albuquerque',
      phone: '5511988882222',
      notes: 'Gosta de tons nude e francesinha fina com brilho delicado.',
    },
    {
      name: 'Juliana Paes Costa',
      phone: '5511988883333',
      notes: 'Banho de gel para manutenção regular. Cutícula bem funda.',
    },
    {
      name: 'Beatriz Fogaça',
      phone: '5511988884444',
      notes: 'Fibra de vidro formato bailarina. Sempre pontual.',
    },
  ];

  for (const c of sampleClients) {
    const client = await prisma.client.upsert({
      where: { phone: c.phone },
      update: { notes: c.notes },
      create: c,
    });

    // Add sample appointment if none exists
    const appCount = await prisma.appointment.count({ where: { clientId: client.id } });
    if (appCount === 0) {
      const service = await prisma.service.findFirst({
        where: { category: { contains: 'Alongamento' } },
      });
      if (service) {
        // Today formatted YYYY-MM-DD
        const today = new Date().toISOString().slice(0, 10);
        await prisma.appointment.create({
          data: {
            clientId: client.id,
            serviceId: service.id,
            date: today,
            startTime: '10:00',
            endTime: '11:30',
            status: 'CONFIRMED',
            priceCharged: service.price,
            notes: 'Primeiro atendimento da semana agendado pelo WhatsApp',
            source: 'WHATSAPP',
          },
        });
      }
    }
  }

  console.log('✅ Seed finalizado com sucesso!');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
