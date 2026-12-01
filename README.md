# Gislene Oliveira — Beauty Concept | CRM & WhatsApp Bot

Sistema Full-Stack completo de agendamento automático via WhatsApp integrado a um Painel Administrativo Web (CRM) para o estúdio de manicure e alongamento de unhas **Gislene Oliveira — Beauty Concept** (especialista em alongamento e naturalidade).

---

## 🌟 Identidade Visual & UI/UX

O Painel Web segue com rigor a paleta refinada e acolhedora da marca:
- **Fundo Principal:** Off-white / Creme suave (`#FAF5F0`)
- **Cor Primária / Ações:** Marrom terroso / Terracota elegante (`#7B4B36` e `#5C3626` no hover)
- **Tipografia:** Serifada clássica e sofisticada (*Cormorant Garamond* / *Playfair Display*) combinada com sans-serif limpa (*Plus Jakarta Sans* / *Inter*)
- **Destaques & Badges:** Dourado suave (`#C5A059`) e branco puro (`#FFFFFF`) para cards
- **Mobile-First:** 100% responsivo para a manicure utilizar pelo smartphone entre atendimentos

---

## 🚀 Funcionalidades Principais

### 1. Painel Administrativo (CRM Web)
- **Autenticação Segura (JWT):** Login exclusivo com email e senha protegidos com `bcrypt`.
- **Agenda Visual Interativa (Timeline 08:00 às 19:00):**
  - Visão por **Dia** e por **Semana**.
  - Cards coloridos por status: *Confirmado* (verde esmeralda), *Pendente* (âmbar), *Concluído* (roxo/marrom nobre), *Cancelado* (cinza).
  - Botão rápido para **Novo Agendamento Manual** e **Bloqueio de Horário** (compromisso médico, folga, curso).
  - **Toggle Rápido ("Bloquear/Liberar Almoço 12:00–13:00"):** Permite à manicure com 1 clique bloquear ou liberar o intervalo de almoço no dia ou semana para acomodar encaixes.
- **Gestão de Clientes (CRM):**
  - Histórico de procedimentos de cada cliente.
  - Total gasto acumulado e total de visitas.
  - **Campo de Preferências e Observações:** Registro de formatos favoritos (amendoada, bailarina, quadrada), cutículas sensíveis, alergias e detalhes personalizados com salvamento imediato.
  - Link direto para o WhatsApp da cliente (`wa.me`).
- **Gestão de Serviços & Preços:**
  - CRUD completo para adicionar, editar preço, duração individualizada (ex: 45 min, 90 min, 120 min) e status ativo/inativo.
- **Resumo Financeiro:**
  - Faturamento previsto e realizado para **Hoje**, **Esta Semana** e **Este Mês**.
  - Distribuição percentual de receita por categoria de procedimento.
- **Configurações de Horário & Calendário de Dias Fechados:**
  - Expediente configurável por dia da semana (Segunda a Sábado 08:00 às 19:00, Domingo fechado por padrão).
  - **Calendário Interativo de Dias Fechados & Feriados:** Permite à manicure clicar em qualquer dia específico que não irá abrir (ex: aniversário de filhos, cursos, feriados). O dia fica marcado com uma **bolinha vermelha** vibrante e o robô do WhatsApp bloqueia automaticamente agendamentos nesta data, exibindo também na Agenda visual com alerta e destaque.
  - **Sincronização Total do Almoço:** O botão rápido de almoço na barra superior, na agenda diária e na tela de configurações operam em tempo real com controle de exceções por dia específico (`lunch_date_overrides`).

---

### 2. Atendimento Automático via WhatsApp (Baileys)
- **Conexão via QR Code no Painel Web:** Aba dedicada no CRM para leitura do QR Code ao vivo e monitoramento de status da conexão.
- **Botão de Pausa Global do Bot:** Permite à manicure desativar temporariamente o robô quando quiser responder pessoalmente.
- **Simulador Interativo Web de WhatsApp:** Interface de chat integrada no CRM que permite simular e homologar toda a conversa do robô em tempo real sem precisar de celular adicional.
- **Fluxo Conversacional Inteligente (Máquina de Estados):**
  - **Menu Inicial:**
    - `1` - Agendar horário
    - `2` - Ver / Cancelar meu agendamento
    - `3` - Ver catálogo de serviços e valores
    - `4` - Falar diretamente com a Gislene (pausa o bot para aquele número por 4 horas)
- **Motor de Disponibilidade & Prevenção de Conflitos (Trava Concorrente / Race Conditions):**
    - O sistema consulta os horários livres reais no banco de dados considerando a duração exata de cada procedimento.
    - **Proteção Atômica com `AsyncKeyLock` e Transações Prisma:** Se duas clientes tentarem confirmar o **exato mesmo horário no mesmo segundo**, o sistema serializa a operação por chave (`booking:YYYY-MM-DD`). A primeira cliente garante a vaga; a segunda cliente é travada com extrema gentileza, o robô informa que o horário acabou de ser reservado e apresenta de imediato os horários restantes daquele dia (*sem reiniciar a conversa*), permitindo que ela apenas digite o novo número e conclua o agendamento!
    - Se o almoço estiver bloqueado (12:00–13:00), nenhum horário em conflito com esse intervalo é disponibilizado.
    - Se o dia estiver marcado no calendário de folgas/fechados (com a **bolinha vermelha**), nenhum horário é oferecido.
    - Grava o agendamento como `CONFIRMED` e envia resumo formatado com lembrete de que todos os procedimentos incluem esmaltação, cutilagem e decoração.
- **Lembretes Automáticos (Cron Jobs):**
  - **24 Horas Antes:** Envio de lembrete com opção de confirmação de presença (`1 - Confirmar`, `2 - Preciso remarcar`).
  - **Manutenção de 15 Dias:** Disparo automático após 15 dias para clientes de Banho de Gel e Alongamento (Molde Russo e Fibra de Vidro).

---

## 💅 Catálogo Inicial de Serviços Pré-Configurado (Seed)

| Categoria | Procedimento | Duração | Preço |
|---|---|---|---|
| **Manicure e Pedicure** | Pé e Mão | 90 min | R$ 70,00 |
| **Manicure e Pedicure** | Apenas Pé | 45 min | R$ 45,00 |
| **Manicure e Pedicure** | Apenas Mão | 45 min | R$ 45,00 |
| **Esmaltação em Gel** | Aplicação (Esmaltação em Gel) | 90 min | R$ 80,00 |
| **Banho de Gel** | Aplicação (Banho de Gel) | 90 min | R$ 110,00 |
| **Banho de Gel** | Manutenção 15 a 20 dias | 90 min | R$ 110,00 |
| **Molde Russo / F1** | Aplicação (Curtas ou Médias) | 90 min | R$ 150,00 |
| **Molde Russo / F1** | Manutenção (Curtas ou Médias) | 90 min | R$ 125,00 |
| **Molde Russo / F1** | Aplicação (Longas ou Extralongas) | 90 min | R$ 160,00 |
| **Molde Russo / F1** | Manutenção (Longas ou Extralongas) | 90 min | R$ 130,00 |
| **Fibra de Vidro** | Aplicação (Curtas ou Médias) | 90 min | R$ 150,00 |
| **Fibra de Vidro** | Manutenção (Curtas ou Médias) | 90 min | R$ 125,00 |
| **Fibra de Vidro** | Aplicação (Longas ou Extralongas) | 90 min | R$ 160,00 |
| **Fibra de Vidro** | Manutenção (Longas ou Extralongas) | 90 min | R$ 130,00 |

*(Todos incluem esmaltação, cutilagem e decoração impecável).*

---

## 🛠️ Stack Tecnológica

- **Backend:** Node.js, Express, TypeScript, Prisma ORM, SQLite (padrão zero-setup) / PostgreSQL, `node-cron`, `jsonwebtoken`, `bcryptjs`, `@whiskeysockets/baileys`, `qrcode`.
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons, `date-fns`.

---

## 💻 Instruções para Executar Localmente

### 1. Clonar / Acessar a pasta do projeto
```bash
cd gislene-beauty-crm
```

### 2. Configurar e Iniciar o Backend
```bash
cd backend
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```
O servidor backend iniciará em `http://localhost:3001`.

### 3. Configurar e Iniciar o Frontend
Em outro terminal:
```bash
cd frontend
npm install
npm run dev
```
O painel administrativo abrirá em `http://localhost:5173`.

### 4. Credenciais de Acesso Inicial:
- **E-mail:** `gislene@beautyconcept.com`
- **Senha:** `admin123`

---

## 🚀 Deploy em Produção (VPS com PM2)

### 1. Instalar dependências globais na VPS
```bash
npm install -g pm2 tsx
```

### 2. Build do Frontend
```bash
cd frontend
npm install
npm run build
```

### 3. Configurar o Banco e Iniciar com PM2
No diretório raiz do projeto:
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

---

## 📁 Estrutura de Pastas

```text
gislene-beauty-crm/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Schema do banco de dados (SQLite / PostgreSQL)
│   │   └── seed.ts             # Seed com serviços, horários e admin
│   ├── src/
│   │   ├── config/             # Singleton do Prisma e configs
│   │   ├── controllers/        # Auth, Appointments, Clients, Services, WhatsApp, Finance, Settings
│   │   ├── middlewares/        # Autenticação JWT
│   │   ├── routes/             # Rotas Express
│   │   ├── services/           # AvailabilityService, WhatsAppBotService, CronService
│   │   └── server.ts           # Inicialização do Express e Cron
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/         # Navbar, Modals (Agendamento, Bloqueio, Cliente, Serviço)
│   │   ├── context/            # AuthContext (Login/Logout/Token)
│   │   ├── pages/              # Agenda, Clientes (CRM), Serviços, WhatsApp, Financeiro, Configurações, Login
│   │   ├── services/           # Cliente de API REST
│   │   ├── types/              # Tipagens TypeScript
│   │   ├── App.tsx             # Layout mestre
│   │   └── index.css           # Tailwind e estilos visuais
│   ├── index.html
│   ├── tailwind.config.js      # Cores personalizadas (creme, terracota, dourado)
│   └── package.json
├── ecosystem.config.cjs        # Arquivo de configuração para deploy com PM2
└── README.md
```
