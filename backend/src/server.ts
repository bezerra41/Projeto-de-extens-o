import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes/index.js';
import { CronService } from './services/cronService.js';
import { WhatsAppBotService } from './services/whatsappBotService.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

// Middlewares
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json());

// API Routes
app.use('/api', routes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'online',
    system: 'Gislene Oliveira - Beauty Concept CRM & WhatsApp Bot',
    timestamp: new Date().toISOString(),
  });
});

// JSON 404 Fallback Handler (prevents default HTML 404 error page)
app.use((req, res) => {
  res.status(404).json({
    error: `Rota não encontrada no servidor: ${req.method} ${req.originalUrl}`,
  });
});

// Global JSON Error Handler (prevents default HTML 500 error page)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Erro interno no servidor',
  });
});

// Start Cron background jobs
CronService.init();

// Start Express server
const server = app.listen(port, () => {
  console.log(`✨ Servidor Gislene Oliveira CRM rodando na porta ${port}`);
  console.log(`🔗 API Base: http://localhost:${port}/api`);
});

// Optional: auto-connect WhatsApp if desired or wait for user to click connect in CRM
// WhatsAppBotService.init();

export default app;
