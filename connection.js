/**
 * db/connection.js
 * Gerencia a conexão com o PostgreSQL via pool de conexões.
 */

const { Pool } = require('pg');
require('dotenv').config();

// Neon e Railway fornecem DATABASE_URL completa
// Localmente pode usar variáveis separadas
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }, // obrigatório no Neon
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    })
  : new Pool({
      host:     process.env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME     || 'rh_gestao',
      user:     process.env.DB_USER     || 'postgres',
      password: process.env.DB_PASSWORD || '',
      max:      10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

// Testa a conexão ao iniciar
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Erro ao conectar no PostgreSQL:', err.message);
  } else {
    console.log('✅ PostgreSQL conectado com sucesso.');
    release();
  }
});

module.exports = pool;
