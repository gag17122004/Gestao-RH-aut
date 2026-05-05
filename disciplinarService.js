/**
 * services/disciplinarService.js
 * Lógica disciplinar automática baseada em padrões de ocorrências.
 */

const pool = require('../db/connection');

/**
 * Verifica se um colaborador deve receber evento disciplinar automático.
 * Regras:
 *   - 3 ocorrências negativas da mesma categoria → nível 1
 *   - Reincidência com nível existente → escala para próximo nível
 * @param {number} colaboradorId
 * @param {string} categoria - categoria do novo relato negativo
 */
async function verificarEAplicarDisciplina(colaboradorId, categoria) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Conta ocorrências negativas da mesma categoria nos últimos 90 dias
    const { rows: ocorrencias } = await client.query(
      `SELECT COUNT(*) AS total
       FROM relatos
       WHERE colaborador_id = $1
         AND tipo = 'negativo'
         AND categoria = $2
         AND data_ocorrencia >= NOW() - INTERVAL '90 days'`,
      [colaboradorId, categoria]
    );
    const totalOcorrencias = parseInt(ocorrencias[0].total);

    // Busca o nível disciplinar atual do colaborador
    const { rows: nivelAtual } = await client.query(
      `SELECT nivel FROM eventos_disciplinares
       WHERE colaborador_id = $1
       ORDER BY criado_em DESC
       LIMIT 1`,
      [colaboradorId]
    );
    const nivelExistente = nivelAtual.length > 0 ? nivelAtual[0].nivel : 0;

    let novoNivel = null;
    let descricao  = '';

    // Determina se deve escalar
    if (totalOcorrencias >= 3 && nivelExistente === 0) {
      novoNivel = 1;
      descricao = `3 ocorrências negativas de "${categoria}" nos últimos 90 dias. Conversa informal recomendada.`;
    } else if (totalOcorrencias >= 5 && nivelExistente === 1) {
      novoNivel = 2;
      descricao = `Reincidência em "${categoria}" após advertência nível 1. Advertência verbal recomendada.`;
    } else if (totalOcorrencias >= 7 && nivelExistente === 2) {
      novoNivel = 3;
      descricao = `Reincidência em "${categoria}" após advertência nível 2. Advertência escrita necessária.`;
    } else if (totalOcorrencias >= 9 && nivelExistente === 3) {
      novoNivel = 4;
      descricao = `Reincidência persistente em "${categoria}". Suspensão recomendada.`;
    } else if (totalOcorrencias >= 11 && nivelExistente === 4) {
      novoNivel = 5;
      descricao = `Reincidência após suspensão em "${categoria}". Demissão recomendada.`;
    }

    let eventoCriado = null;

    if (novoNivel && novoNivel > nivelExistente) {
      const { rows: evento } = await client.query(
        `INSERT INTO eventos_disciplinares (colaborador_id, nivel, descricao, categoria_origem)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [colaboradorId, novoNivel, descricao, categoria]
      );
      eventoCriado = evento[0];
      console.log(`⚠️  Evento disciplinar nível ${novoNivel} criado para colaborador ID ${colaboradorId}`);
    }

    await client.query('COMMIT');
    return eventoCriado;

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro na lógica disciplinar:', error.message);
    return null;
  } finally {
    client.release();
  }
}

module.exports = { verificarEAplicarDisciplina };
