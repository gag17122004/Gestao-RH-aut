/**
 * routes/relatorios.js
 * Geração de relatórios por período com análise via OpenAI.
 */

const express = require('express');
const router  = express.Router();
const pool    = require('../db/connection');
const { analisarColaborador } = require('../services/openaiService');

// ─────────────────────────────────────────────
// GET /relatorio
// Query params: nome, inicio (YYYY-MM-DD), fim (YYYY-MM-DD)
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  const { nome, inicio, fim } = req.query;

  if (!nome || !inicio || !fim) {
    return res.status(400).json({
      erro: 'Parâmetros obrigatórios: nome, inicio, fim (formato YYYY-MM-DD)'
    });
  }

  // Valida datas
  const dataInicio = new Date(inicio);
  const dataFim    = new Date(fim);
  if (isNaN(dataInicio) || isNaN(dataFim)) {
    return res.status(400).json({ erro: 'Datas inválidas. Use o formato YYYY-MM-DD.' });
  }
  if (dataInicio > dataFim) {
    return res.status(400).json({ erro: 'Data de início deve ser anterior à data fim.' });
  }

  try {
    // Busca colaborador
    const { rows: colabRows } = await pool.query(
      'SELECT * FROM colaboradores WHERE nome ILIKE $1',
      [nome.trim()]
    );
    if (colabRows.length === 0) {
      return res.status(404).json({ erro: `Colaborador "${nome}" não encontrado.` });
    }
    const colaborador = colabRows[0];

    // Busca relatos no período
    const { rows: relatos } = await pool.query(
      `SELECT * FROM relatos
       WHERE colaborador_id = $1
         AND data_ocorrencia BETWEEN $2 AND $3
       ORDER BY data_ocorrencia ASC`,
      [colaborador.id, dataInicio, dataFim]
    );

    // Busca histórico disciplinar completo
    const { rows: disciplinar } = await pool.query(
      `SELECT * FROM eventos_disciplinares
       WHERE colaborador_id = $1
       ORDER BY criado_em DESC`,
      [colaborador.id]
    );

    // Consolida dados para o relatório
    const totalPositivos = relatos.filter(r => r.tipo === 'positivo').length;
    const totalNegativos = relatos.filter(r => r.tipo === 'negativo').length;

    const porCategoria = relatos.reduce((acc, r) => {
      if (!acc[r.categoria]) acc[r.categoria] = { positivo: 0, negativo: 0 };
      acc[r.categoria][r.tipo]++;
      return acc;
    }, {});

    // Envia para OpenAI
    console.log(`📊 Gerando relatório para ${colaborador.nome} (${inicio} → ${fim})...`);
    const { analise, tokens_usados } = await analisarColaborador({
      nomeColaborador:      colaborador.nome,
      cargo:                colaborador.cargo,
      inicio,
      fim,
      relatos,
      eventosDisciplinares: disciplinar,
    });

    // Salva o relatório no banco
    const dadosCompletos = {
      analise,
      estatisticas: {
        total_relatos:    relatos.length,
        total_positivos:  totalPositivos,
        total_negativos:  totalNegativos,
        por_categoria:    porCategoria,
        nivel_disciplinar: disciplinar.length > 0 ? disciplinar[0].nivel : 0,
      },
    };

    const { rows: relatorioSalvo } = await pool.query(
      `INSERT INTO relatorios (colaborador_id, inicio, fim, dados, nota)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, criado_em`,
      [colaborador.id, dataInicio, dataFim, JSON.stringify(dadosCompletos), analise.nota]
    );

    return res.json({
      relatorio_id:   relatorioSalvo[0].id,
      gerado_em:      relatorioSalvo[0].criado_em,
      colaborador,
      periodo:        { inicio, fim },
      estatisticas:   dadosCompletos.estatisticas,
      analise,
      tokens_usados,
    });

  } catch (error) {
    console.error('Erro ao gerar relatório:', error.message);
    return res.status(500).json({ erro: `Erro ao gerar relatório: ${error.message}` });
  }
});

// ─────────────────────────────────────────────
// GET /relatorio/historico/:nome
// Lista relatórios anteriores de um colaborador
// ─────────────────────────────────────────────
router.get('/historico/:nome', async (req, res) => {
  const { nome } = req.params;
  try {
    const { rows } = await pool.query(
      `SELECT r.id, r.inicio, r.fim, r.nota, r.criado_em
       FROM relatorios r
       JOIN colaboradores c ON c.id = r.colaborador_id
       WHERE c.nome ILIKE $1
       ORDER BY r.criado_em DESC`,
      [nome]
    );
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ erro: 'Erro ao buscar histórico de relatórios.' });
  }
});

module.exports = router;
