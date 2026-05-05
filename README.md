# 🏢 Sistema de Gestão de Colaboradores — RH

Backend Node.js + PostgreSQL + OpenAI GPT-4o-mini  
Frontend HTML/CSS/JS profissional

---

## 📁 Estrutura de Pastas

```
rh_system/
├── database.sql              ← SQL do banco de dados
├── frontend/
│   └── index.html            ← Frontend completo
└── backend/
    ├── server.js             ← Servidor Express principal
    ├── package.json
    ├── .env.example          ← Copie para .env e configure
    ├── db/
    │   └── connection.js     ← Pool de conexão PostgreSQL
    ├── routes/
    │   ├── relatos.js        ← POST /relato | GET /relato/colaboradores
    │   └── relatorios.js     ← GET /relatorio
    └── services/
        ├── openaiService.js  ← Integração GPT-4o-mini
        └── disciplinarService.js ← Lógica disciplinar automática
```

---

## ⚙️ Instalação

### 1. PostgreSQL
```sql
-- Crie o banco de dados
CREATE DATABASE rh_gestao;

-- Execute o schema
psql -U postgres -d rh_gestao -f database.sql
```

### 2. Backend
```bash
cd backend
cp .env.example .env
# Edite o .env com suas credenciais

npm install
npm start
# Ou para desenvolvimento: npm run dev
```

### 3. Acesse
```
http://localhost:3000
```

---

## 🔌 API — Exemplos de Requisição

### Salvar Relato
```bash
curl -X POST http://localhost:3000/relato \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "João Silva",
    "cargo": "Operador",
    "tipo": "negativo",
    "categoria": "atraso",
    "descricao": "Chegou 45 minutos atrasado sem justificativa.",
    "data_ocorrencia": "2024-06-10T09:45:00"
  }'
```

**Resposta:**
```json
{
  "mensagem": "Relato salvo com sucesso.",
  "colaborador": { "id": 1, "nome": "João Silva", "cargo": "Operador" },
  "relato": { "id": 1, "tipo": "negativo", "categoria": "atraso" },
  "alerta_disciplinar": null
}
```

---

### Gerar Relatório com IA
```bash
curl "http://localhost:3000/relatorio?nome=João+Silva&inicio=2024-01-01&fim=2024-06-30"
```

**Resposta:**
```json
{
  "relatorio_id": 1,
  "colaborador": { "nome": "João Silva", "cargo": "Operador" },
  "periodo": { "inicio": "2024-01-01", "fim": "2024-06-30" },
  "estatisticas": {
    "total_relatos": 12,
    "total_positivos": 4,
    "total_negativos": 8
  },
  "analise": {
    "resumo_geral": "Colaborador com padrão recorrente de atrasos...",
    "nota": 4.5,
    "tendencia": "piora",
    "risco": "alto",
    "recomendacao_acao": "Aplicar advertência formal e estabelecer plano de melhoria.",
    "nivel_disciplina": 3,
    "elegivel_promocao": false,
    "justificativa_promocao": "Alto índice de ocorrências negativas impede elegibilidade.",
    "principais_erros": ["Atrasos recorrentes", "Baixa produtividade"],
    "principais_acertos": ["Boa comunicação com equipe"]
  }
}
```

---

### Listar Colaboradores
```bash
curl http://localhost:3000/relato/colaboradores
```

---

## 🧠 Lógica Disciplinar Automática

| Ocorrências | Nível Atual | Ação |
|---|---|---|
| 3+ negativas mesma categoria | 0 | → Nível 1: Conversa informal |
| 5+ negativas mesma categoria | 1 | → Nível 2: Advertência verbal |
| 7+ negativas mesma categoria | 2 | → Nível 3: Advertência escrita |
| 9+ negativas mesma categoria | 3 | → Nível 4: Suspensão |
| 11+ negativas mesma categoria | 4 | → Nível 5: Demissão recomendada |

---

## 🏆 Critérios de Promoção (avaliados pela IA)

- Nota ≥ 7.5
- Mais de 60% dos relatos são positivos
- Nenhuma ocorrência negativa nos últimos 30 dias
- Sem eventos disciplinares nos últimos 60 dias

---

## 🔧 Variáveis de Ambiente (.env)

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=rh_gestao
DB_USER=postgres
DB_PASSWORD=sua_senha
OPENAI_API_KEY=sk-...
```
