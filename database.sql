-- ============================================================
-- SISTEMA DE GESTÃO DE COLABORADORES — PRATIK / RH
-- Schema PostgreSQL completo
-- ============================================================

-- Extensão para UUIDs (opcional, mas recomendado)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────
-- TABELA: colaboradores
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS colaboradores (
    id          SERIAL PRIMARY KEY,
    nome        VARCHAR(255) NOT NULL UNIQUE,
    cargo       VARCHAR(255) NOT NULL DEFAULT 'Não informado',
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- TABELA: relatos
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS relatos (
    id                SERIAL PRIMARY KEY,
    colaborador_id    INTEGER NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
    descricao         TEXT NOT NULL,
    tipo              VARCHAR(20) NOT NULL CHECK (tipo IN ('positivo', 'negativo')),
    categoria         VARCHAR(50) NOT NULL CHECK (
                        categoria IN ('atraso', 'erro', 'comportamento', 'produtividade', 'outro')
                      ),
    data_ocorrencia   TIMESTAMP NOT NULL DEFAULT NOW(),
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- TABELA: eventos_disciplinares
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS eventos_disciplinares (
    id                SERIAL PRIMARY KEY,
    colaborador_id    INTEGER NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
    nivel             SMALLINT NOT NULL CHECK (nivel BETWEEN 1 AND 5),
    -- Nível 1: Conversa informal
    -- Nível 2: Advertência verbal
    -- Nível 3: Advertência escrita
    -- Nível 4: Suspensão
    -- Nível 5: Demissão recomendada
    descricao         TEXT NOT NULL,
    categoria_origem  VARCHAR(50),
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- TABELA: relatorios
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS relatorios (
    id                SERIAL PRIMARY KEY,
    colaborador_id    INTEGER NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
    inicio            DATE NOT NULL,
    fim               DATE NOT NULL,
    dados             JSONB NOT NULL DEFAULT '{}',
    -- dados contém o JSON completo retornado pela OpenAI
    nota              NUMERIC(4,2),
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- ÍNDICES para performance
-- ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_relatos_colaborador    ON relatos(colaborador_id);
CREATE INDEX IF NOT EXISTS idx_relatos_data           ON relatos(data_ocorrencia);
CREATE INDEX IF NOT EXISTS idx_relatos_tipo           ON relatos(tipo);
CREATE INDEX IF NOT EXISTS idx_relatos_categoria      ON relatos(categoria);
CREATE INDEX IF NOT EXISTS idx_disciplinar_colaborador ON eventos_disciplinares(colaborador_id);
CREATE INDEX IF NOT EXISTS idx_relatorios_colaborador ON relatorios(colaborador_id);

-- ─────────────────────────────────────────
-- VIEW: resumo por colaborador
-- ─────────────────────────────────────────
CREATE OR REPLACE VIEW vw_resumo_colaboradores AS
SELECT
    c.id,
    c.nome,
    c.cargo,
    c.criado_em,
    COUNT(r.id)                                          AS total_relatos,
    COUNT(r.id) FILTER (WHERE r.tipo = 'positivo')       AS total_positivos,
    COUNT(r.id) FILTER (WHERE r.tipo = 'negativo')       AS total_negativos,
    COALESCE(MAX(ed.nivel), 0)                           AS nivel_disciplinar_atual,
    MAX(r.data_ocorrencia)                               AS ultimo_relato
FROM colaboradores c
LEFT JOIN relatos r             ON r.colaborador_id = c.id
LEFT JOIN eventos_disciplinares ed ON ed.colaborador_id = c.id
GROUP BY c.id, c.nome, c.cargo, c.criado_em;
