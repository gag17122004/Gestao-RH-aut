/**
 * routes/relatos.js
 * Rotas para registro de relatos e gestão de colaboradores.
 */

const express = require('express');
const router  = express.Router();
const pool    = require('../db/connection');
const { verificarEAplicarDisciplina } = require('../services/disciplinarService');

// ─────────────────────────────────────────────
// POST /relato
// Salva um relato e cria o colaborador se não existir
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { nome, cargo, descricao, tipo, categoria, data_ocorrencia } = req.body;

  // Validações
  if (!nome || !descricao || !tipo || !categoria) {
    return res.status(400).json({
      erro: 'Campos obrigatórios: nome, descricao, tipo, categoria'
    });
  }
  if (!['positivo', 'negativo'].includes(tipo)) {
    return res.status(400).json({ erro: 'tipo deve ser "positivo" ou "negativo"' });
  }
  if (!['atraso', 'erro', 'comportamento', 'produtividade', 'outro'].includes(categoria)) {
    return res.status(400).json({ erro: 'categoria inválida' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Cria colaborador automaticamente se não existir (upsert pelo nome)
    const { rows: colabRows } = await client.query(
      `INSERT INTO colaboradores (nome, cargo)
       VALUES ($1, $2)
       ON CONFLICT (nome) DO UPDATE SET cargo = EXCLUDED.cargo
       RETURNING *`,
      [nome.trim(), cargo?.trim() || 'Não informado']
    );
    const colaborador = colabRows[0];

    // Salva o relato
    const dataOcorrencia = data_ocorrencia ? new Date(data_ocorrencia) : new Date();
    const { rows: relatoRows } = await client.query(
      `INSERT INTO relatos (colaborador_id, descricao, tipo, categoria, data_ocorrencia)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [colaborador.id, descricao.trim(), tipo, categoria, dataOcorrencia]
    );
    const relato = relatoRows[0];

    await client.query('COMMIT');

    // Verifica disciplina automática (apenas para negativos) — fora da transação principal
    let eventoDisciplinar = null;
    if (tipo === 'negativo') {
      eventoDisciplinar = await verificarEAplicarDisciplina(colaborador.id, categoria);
    }

    return res.status(201).json({
      mensagem: 'Relato salvo com sucesso.',
      colaborador,
      relato,
      alerta_disciplinar: eventoDisciplinar
        ? {
            nivel: eventoDisciplinar.nivel,
            descricao: eventoDisciplinar.descricao,
          }
        : null,
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao salvar relato:', error.message);
    return res.status(500).json({ erro: 'Erro interno ao salvar relato.' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// GET /relato/colaboradores
// Lista todos os colaboradores com resumo
// ─────────────────────────────────────────────
router.get('/colaboradores', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM vw_resumo_colaboradores ORDER BY nome ASC`
    );
    return res.json(rows);
  } catch (error) {
    console.error('Erro ao listar colaboradores:', error.message);
    return res.status(500).json({ erro: 'Erro ao listar colaboradores.' });
  }
});

// ─────────────────────────────────────────────
// GET /relato/historico/:nome
// Busca histórico completo de um colaborador
// ─────────────────────────────────────────────
router.get('/historico/:nome', async (req, res) => {
  const { nome } = req.params;
  try {
    const { rows: colab } = await pool.query(
      'SELECT * FROM colaboradores WHERE nome ILIKE $1',
      [nome]
    );
    if (colab.length === 0) {
      return res.status(404).json({ erro: 'Colaborador não encontrado.' });
    }

    const colaborador = colab[0];

    const { rows: relatos } = await pool.query(
      `SELECT * FROM relatos
       WHERE colaborador_id = $1
       ORDER BY data_ocorrencia DESC`,
      [colaborador.id]
    );

    const { rows: disciplinar } = await pool.query(
      `SELECT * FROM eventos_disciplinares
       WHERE colaborador_id = $1
       ORDER BY criado_em DESC`,
      [colaborador.id]
    );

    return res.json({ colaborador, relatos, disciplinar });
  } catch (error) {
    console.error('Erro ao buscar histórico:', error.message);
    return res.status(500).json({ erro: 'Erro ao buscar histórico.' });
  }
});

module.exports = router;
