/**
 * server.js
 * Servidor principal do Sistema de Gestão de Colaboradores.
 * Node.js + Express + PostgreSQL + OpenAI
 */

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');

const relatosRoutes    = require('./routes/relatos');
const relatoriosRoutes = require('./routes/relatorios');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────
// MIDDLEWARES
// ─────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve o frontend estático
app.use(express.static(path.join(__dirname, '../frontend')));

// Log de todas as requisições
app.use((req, res, next) => {
  const ts = new Date().toLocaleString('pt-BR');
  console.log(`[${ts}] ${req.method} ${req.path}`);
  next();
});

// ─────────────────────────────────────────────
// ROTAS DA API
// ─────────────────────────────────────────────
app.use('/relato',    relatosRoutes);
app.use('/relatorio', relatoriosRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Rota raiz → serve o frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Tratamento de rotas não encontradas
app.use((req, res) => {
  res.status(404).json({ erro: `Rota ${req.method} ${req.path} não encontrada.` });
});

// Tratamento global de erros
app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// ─────────────────────────────────────────────
// INICIALIZAÇÃO
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════╗');
  console.log('║   SISTEMA RH — GESTÃO DE COLABORADORES  ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`📊 Frontend: http://localhost:${PORT}`);
  console.log(`🔌 API: http://localhost:${PORT}/relato`);
  console.log(`📋 Relatórios: http://localhost:${PORT}/relatorio\n`);
});

module.exports = app;
