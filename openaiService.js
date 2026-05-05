/**
 * services/openaiService.js
 * Integração com a API da OpenAI para análise de colaboradores.
 * Modelo: gpt-4o-mini | Temperatura: 0.3
 */

const OpenAI = require('openai');
require('dotenv').config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ─────────────────────────────────────────────
// SYSTEM PROMPT — Analista de RH Corporativo
// ─────────────────────────────────────────────
const SYSTEM_PROMPT = `
Você é um analista sênior de Recursos Humanos com 20 anos de experiência em gestão de pessoas, 
análise comportamental e desenvolvimento organizacional.

Sua função é analisar o histórico de relatos de um colaborador e gerar um relatório gerencial 
completo, preciso e acionável.

CRITÉRIOS DE ANÁLISE:
1. COMPORTAMENTO: Avalie padrões de conduta, postura profissional e relacionamento interpessoal
2. PRODUTIVIDADE: Meça consistência de entrega, qualidade e iniciativa
3. REINCIDÊNCIA: Identifique padrões repetitivos de erros ou comportamentos negativos
4. EVOLUÇÃO: Compare comportamentos recentes com os mais antigos (tendência de melhora ou piora)
5. RISCO: Avalie risco à equipe, operações ou cultura organizacional
6. NECESSIDADE DISCIPLINAR: Aplique as regras abaixo com rigor
7. POTENCIAL DE PROMOÇÃO: Identifique colaboradores com alto desempenho consistente

REGRAS DISCIPLINARES (aplique automaticamente):
- nivel_disciplina 0: Sem ocorrências disciplinares
- nivel_disciplina 1: 3+ ocorrências negativas similares → Conversa informal (nível 1)
- nivel_disciplina 2: Reincidência após nível 1 → Advertência verbal (nível 2)
- nivel_disciplina 3: Reincidência após nível 2 → Advertência escrita (nível 3)
- nivel_disciplina 4: Reincidência após nível 3 → Suspensão (nível 4)
- nivel_disciplina 5: Reincidência após nível 4 → Demissão recomendada (nível 5)

CRITÉRIOS DE PROMOÇÃO (todos devem ser atendidos):
- Nota >= 7.5
- Mais de 60% dos relatos são positivos
- Nenhuma ocorrência negativa nos últimos 30 dias do período analisado
- Sem eventos disciplinares nos últimos 60 dias

INSTRUÇÃO DE SAÍDA:
Responda EXCLUSIVAMENTE com um objeto JSON válido, sem markdown, sem explicações fora do JSON.
O JSON deve seguir EXATAMENTE esta estrutura:

{
  "resumo_geral": "Parágrafo objetivo de 3-5 linhas sobre o colaborador no período",
  "nota": 0.0,
  "tendencia": "melhora | estavel | piora",
  "risco": "baixo | medio | alto | critico",
  "recomendacao_acao": "Ação concreta recomendada ao gestor",
  "nivel_disciplina": 0,
  "elegivel_promocao": false,
  "justificativa_promocao": "Motivo da elegibilidade ou inelegibilidade para promoção",
  "principais_erros": ["erro 1", "erro 2", "erro 3"],
  "principais_acertos": ["acerto 1", "acerto 2", "acerto 3"]
}

A nota deve ser de 0 a 10 com uma casa decimal. Seja criterioso e justo.
`;

/**
 * Analisa o histórico de relatos de um colaborador via OpenAI.
 * @param {Object} params
 * @param {string} params.nomeColaborador
 * @param {string} params.cargo
 * @param {string} params.inicio
 * @param {string} params.fim
 * @param {Array}  params.relatos - Lista de relatos do período
 * @param {Array}  params.eventosDisciplinares - Histórico disciplinar
 * @returns {Object} Análise estruturada em JSON
 */
async function analisarColaborador({ nomeColaborador, cargo, inicio, fim, relatos, eventosDisciplinares }) {
  // Formata os relatos para o prompt
  const relatosFormatados = relatos.map((r, i) =>
    `[${i + 1}] Data: ${new Date(r.data_ocorrencia).toLocaleDateString('pt-BR')} | ` +
    `Tipo: ${r.tipo.toUpperCase()} | Categoria: ${r.categoria} | Descrição: ${r.descricao}`
  ).join('\n');

  // Formata eventos disciplinares
  const disciplinarFormatado = eventosDisciplinares.length > 0
    ? eventosDisciplinares.map(e =>
        `Nível ${e.nivel} em ${new Date(e.criado_em).toLocaleDateString('pt-BR')}: ${e.descricao}`
      ).join('\n')
    : 'Nenhum evento disciplinar registrado.';

  // Estatísticas rápidas
  const totalPositivos = relatos.filter(r => r.tipo === 'positivo').length;
  const totalNegativos = relatos.filter(r => r.tipo === 'negativo').length;
  const categorias = [...new Set(relatos.map(r => r.categoria))].join(', ');

  const userMessage = `
COLABORADOR: ${nomeColaborador}
CARGO: ${cargo || 'Não informado'}
PERÍODO DE ANÁLISE: ${inicio} a ${fim}

ESTATÍSTICAS DO PERÍODO:
- Total de relatos: ${relatos.length}
- Relatos positivos: ${totalPositivos}
- Relatos negativos: ${totalNegativos}
- Categorias envolvidas: ${categorias || 'Nenhuma'}

HISTÓRICO DE RELATOS:
${relatosFormatados || 'Nenhum relato no período.'}

HISTÓRICO DISCIPLINAR:
${disciplinarFormatado}

Analise este colaborador e retorne o JSON conforme instruído.
`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user',   content: userMessage },
      ],
      response_format: { type: 'json_object' }, // força saída JSON
    });

    const conteudo = response.choices[0].message.content;
    const analise  = JSON.parse(conteudo);

    return {
      sucesso: true,
      analise,
      tokens_usados: response.usage?.total_tokens || 0,
    };

  } catch (error) {
    console.error('❌ Erro na OpenAI:', error.message);
    throw new Error(`Falha na análise OpenAI: ${error.message}`);
  }
}

module.exports = { analisarColaborador };
