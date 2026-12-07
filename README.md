# TradeGuard

**Stack:** React 19 + Tailwind CSS 4 + JSX (TypeScript-free) · API Node.js + Express 5 · PostgreSQL  
**Version:** 1.0.0  
**Last build:** 26/10/2026

---

## 📌 Overview

TradeGuard é um aplicativo web para classificação fiscal de importações, consumo da API Siscomex NCM, suporte GS1 (GTIN/barcode) e simulação tributária. O sistema ajuda importadores a calcular o custo desembarcado, avaliar o risco de classificação e manter a conformidade com as alíquotas oficiais de II, IPI, ICMS, PIS, COFINS e AFRMM.

---

## ✨ Features

- **Consulta NCM:** Busca official NCM no Siscomex (snapshot embutido + sync ao vivo via proxy / BrasilAPI fallback)
- **Classificador GS1:** Valida GTIN, lê Digital Links, suggeri NCM baseado em regras GS1→NCM (147 regras)
- **Simulador Tributário:** Calcula II, IPI, ICMS "por dentro", PIS, COFINS, AFRMM e taxa Siscomex sobre o valor aduaneiro
- **Centro de Conformidade:** Score 0–100 com checks weighted (GTIN, NCM, descrição, alíquotas, origem, anuências, carga tributária, duplicidade)
- **Cadastro de Produtos:** Salvamento no PostgreSQL por usuário (login), histórico de análises, 6 produtos de exemplo, validação de GTIN coerente com NCM
- **Guia do iniciante:** Duas trilhas em linguagem simples (oportunidade/custo e cadastro/ERP), com checklists persistentes, glossário e limites do sistema
- **Hash Routing:** Navegação sem react-router (`#/guia`, `#/`, `#/ncm`, `#/gs1`, `#/produtos`, `#/simulador`, `#/conformidade`, `#/config`)
- **Interface Responsiva:** Sidebar ocultada < 1000px, menu topbar, tabelas com scroll horizontal
- **Disclaimers:** Tax simulation is managerial; não substitui despachante ou parecer fiscal

---

## 🗄️ Banco de dados e API (novo)

Os produtos agora ficam no **PostgreSQL**, seguindo o modelo da **Atividade #14**. O navegador não acessa o banco diretamente: ele fala com uma API em **Node.js + Express** (pasta `server/`).

```
Navegador (React)  ──/api──▶  server/ (Express)  ──▶  PostgreSQL
```

### Passo a passo (Windows)

1. **Instale o PostgreSQL**: baixe em https://www.postgresql.org/download/windows/ e anote a senha do usuário `postgres`.
2. **Crie o banco**: no *SQL Shell (psql)* ou no pgAdmin, rode `CREATE DATABASE tradeguard;`.
3. **Configure a API**: copie `server/.env.example` para `server/.env` e ajuste a `DATABASE_URL`, por exemplo
   `postgres://postgres:SUA_SENHA@localhost:5432/tradeguard`. Troque também o `JWT_SECRET`.
4. **Instale e crie as tabelas** (na raiz do projeto):
   ```
   npm.cmd install
   npm.cmd run api:install
   npm.cmd run db:migrate
   ```
5. **Rode em dois terminais**:
   ```
   npm.cmd run api      # API em http://localhost:3001/api
   npm.cmd run dev      # app em http://localhost:5173 (o Vite repassa /api para a API)
   ```
6. Abra o app, clique em **Criar conta** e use normalmente.

> Se você já tinha produtos salvos no navegador (versão antiga, localStorage), eles são **importados automaticamente** para a sua conta no primeiro login.

### Tabelas (Atividade #14)

| Tabela | Papel no app |
|---|---|
| `usuario` | Conta (nome, e-mail, `senha_hash` com bcrypt). |
| `produto` | Identidade do produto (nome, descrição, marca, modelo, `ean`, unidade). **Extensão:** `categoria` e `dados_operacao` (JSONB com quantidade, valores, câmbio, origem, fornecedor, incoterm, alíquotas…). |
| `analise` | Uma por processamento. Nova análise quando muda a NCM, a situação da classificação ou as alíquotas. Guarda a confiança (score de conformidade). |
| `classificacao` | NCM sugerida (8 dígitos, sem pontos), descrição oficial, vigência e status `SUGERIDA` / `REVISAR` / `BLOQUEADA`. |
| `fonte` | Origens: usuário, Siscomex, TEC/MDIC, TIPI/Receita, legislação, BrasilAPI, GS1. |
| `evidencia` | Valor de cada campo (nome, marca, EAN, NCM…) com status `PRONTO` / `REVISAR` / `NAO_ENCONTRADO` / `DIVERGENTE`. **Nunca é sobrescrita**: uma alteração gera uma nova linha. |
| `informacao_relacionada` | Tributos da análise (II, IPI, PIS, COFINS, ICMS, AFRMM) com fonte e status. Alíquota de II/IPI diferente da oficial → `DIVERGENTE`. |

A **ficha** não é uma tabela: é montada a partir de produto + classificação + evidências + informações (decisão da Atividade #14).

### Rotas da API

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/registrar` | Cria conta `{ nome, email, senha }` → `{ token, usuario }` |
| POST | `/api/auth/entrar` | Login `{ email, senha }` → `{ token, usuario }` |
| GET | `/api/auth/eu` | Usuário do token |
| GET | `/api/produtos?q=` | Lista e pesquisa (nome, marca, NCM ou GTIN) — RF-10 |
| GET | `/api/produtos/:id` | Um produto |
| GET | `/api/produtos/:id/historico` | Análises, classificação, evidências e informações com fonte e data — RF-08 / RF-13 |
| POST | `/api/produtos` | Cria `{ produto, analise }` — RF-09 |
| PUT | `/api/produtos/:id` | Atualiza (registra evidências/análise nova) |
| DELETE | `/api/produtos/:id` | Exclui |
| DELETE | `/api/produtos` | Exclui todos do usuário |
| POST | `/api/link` | Lê nome, marca, modelo, GTIN e descrição de uma página de produto `{ url }` — RF-01 |
| POST | `/api/produtos/importar` | Importação em lote `{ produtos: [{produto, analise}], substituir }` |
| GET | `/api/saude` | Testa a conexão com o banco |

Todas as rotas de produtos exigem `Authorization: Bearer <token>` e só enxergam os produtos do próprio usuário.

### Nova análise (Ficha Certa)

Fluxo principal do MVP (Atividades #5 e #8), no menu **Nova análise**:

1. **Informar** (RF-01): um único campo para nome, descrição ou link. Código de barras no texto é reconhecido e consultado nas bases abertas GS1.
2. **Perguntas** (RF-02): até 3, só quando necessárias, sempre com "Não sei".
3. **Resultado** (RF-03 a RF-07, RF-15): dados organizados com estado e fonte, NCM sugerida verificada na base oficial, tributos, possíveis anuências e orientação do que fazer.
4. **Salvar** (RF-09): grava produto, análise e evidências (incluindo as lidas do link) e abre a ficha.

O motor (`src/lib/analise.js`) usa a base NCM oficial e as regras do Classificador GS1, sem IA e sem custo. A leitura de link fica no servidor (`POST /api/link`), com bloqueio de endereços internos, tempo máximo e limite de 20 leituras por minuto por usuário. Alguns sites (ex.: Amazon) bloqueiam leitura automática; nesse caso o app pede o nome do produto.

### Testes automáticos

```
npm.cmd test              # tudo
npm.cmd run test:analise  # motor da Nova análise (27 testes, sem banco)
npm.cmd run test:api      # API (44 testes)
```

Os testes da API são 44 (`server/test/`) que sobem a API sozinhos e verificam: cadastro e login, bloqueio após 5 senhas erradas, limite de cadastros, token, isolamento entre usuários, pesquisa, histórico de evidências (valores antigos preservados), nova análise ao mudar a NCM, alíquota divergente, divergência com a base GS1, exclusão em cascata, importação e leitura de link (extração e proteções de segurança).

Eles usam um banco **separado**: o da `DATABASE_URL` com `_test` no fim do nome (ex.: `tradeguard_test`), criado automaticamente e limpo a cada execução. Por segurança, os testes não rodam em banco cujo nome não termine em `_test`. Para usar outro banco, defina `TEST_DATABASE_URL` no `server/.env`.

### Publicação (Render + Neon)

O site e a API rodam juntos num **serviço web gratuito do Render** (a API serve a pasta `dist/` e faz o repasse ao Siscomex). O banco fica no **Neon**, porque o PostgreSQL gratuito do Render é apagado 30 dias após a criação.

1. **Neon** (https://neon.com): crie um projeto na região **AWS US East 1 (N. Virginia)** e copie a *connection string* (botão **Connect**).
2. **Render** (https://render.com): **New → Blueprint**, escolha este repositório. O `render.yaml` já define build, start, Node 22 e um `JWT_SECRET` aleatório. Cole a connection string do Neon em `DATABASE_URL` e clique em **Apply**.
3. As tabelas são criadas automaticamente a cada inicialização (`db:migrate` é idempotente). Teste em `https://SEU-SERVICO.onrender.com/api/saude`.
4. Cada `git push` na branch `main` publica de novo.

> No plano gratuito o serviço "dorme" após 15 minutos sem acesso; a primeira visita depois disso leva cerca de 1 minuto.

**Alternativa:** frontend no Netlify (`VITE_API_URL=https://sua-api.com/api` no build) e API em outro lugar com `CORS_ORIGIN=https://seu-site.netlify.app`.

---

## 🛠️ Setup & Commands

| Command | Descrição |
|---------|-----------|
| `npm.cmd run dev` | Inicia o servidor de dev (Vite) em `http://localhost:5173/` |
| `npm.cmd run build` | Gera build de produção (past `dist/`) |
| `npm.cmd run api` | Inicia a API (pasta `server/`) em `http://localhost:3001/api` |
| `npm.cmd run api:install` | Instala as dependências da API |
| `npm.cmd run db:migrate` | Cria/atualiza as tabelas no PostgreSQL (`server/db/schema.sql`) |
| `npm.cmd test` | Roda todos os testes automáticos (motor da análise + API) |
| `npm.cmd run test:api` | Roda os testes automáticos da API (banco `_test` separado) |

> **Nota:** No Windows, use sempre `npm.cmd` em vez de `npm` para evitar problemas de política de execução do PowerShell.

### Estrutura de pastas (relevante)

```
src/
  data/           → ncm.json, tributos.json, meta.json, seed.js
  lib/            → tax.js, compliance.js, gs1.js, gs1-ncm.js, utils.js, constants.js
  components/     → UI primitives, products, gs1, ncm, charts, compliance, layout
  pages/          → GuidePage, Dashboard, NcmPage, Gs1Page, ProductsPage, CalculatorPage, CompliancePage, SettingsPage
  context/        → AppContext.jsx (produtos via API, settings, toasts, form, evaluate, alerts), AuthContext.jsx (login)
  services/       → siscomex.js (catálogo, sync live, BrasilAPI fallback), gs1.js, api.js (cliente da API)
  hooks/          → useLocalStorage, useDebouncedValue, useHashRoute, useMediaQuery, useKeyDown, useNcmSearch
  App.jsx         → login, shell, hash routing, Sidebar, Topbar, CommandPalette, global ProductForm, toasts
server/
  db/schema.sql   → tabelas da Atividade #14 (+ extensão)
  scripts/        → migrate.js
  src/            → app.js (Express), index.js (sobe a API), routes/ (auth, produtos), produtos.js (regras de análise/evidência), rateLimit.js
  test/           → testes automáticos (node:test)
```

### Proxy & Dados Oficiais

- **Siscomex CORS:** `https://portalunico.siscomex.gov.br` não tem CORS → usa proxy `/api/siscomex` em dev/preview ou fallback BrasilAPI
- **Snapshot embutido:** `src/data/ncm.json` (10.516 NCMs 8-dígitos) + `tributos.json` (787 KB) — carregados lazy a partir de `scripts/build-data.mjs`
- **Sincronização ao vivo:** `syncLive()` tenta `/api/siscomex/classif/api/publico/nomenclatura/download/json` primeiro; em fallback usa `https://brasilapi.com.br/api/ncm/v1` (CORS aberto)
- **Verificar saúde:** `SettingsPage` tem "Testar conexões" que chama `checkLive()`, `checkBrasilApiHealth`, `checkGs1Health`

---

## 📦 Dados Tributários

| Tributo | Alíquota Padrão | Fonte |
|---------|----------------|-------|
| **II** (Imposto de Importação) | Varia por NCM (TEC) | MDIC · Gecex 272/2021 |
| **IPI** (Imposto sobre Prod. Industrializados) | Varia por NCM (TIPI) | Receita Federal · ADE RFB 1/2026 |
| **PIS** | 2,1% | Lei complementar |
| **COFINS** | 9,65% | Lei complementar |
| **ICMS** | Varia por estado (padrão 18%) | Estado de destino |
| **AFRMM** | 8% em transporte aquaviário de longo curso/cabotagem; depende do modal e da operação | Lei nº 10.893/2004, com alterações |
| **Taxa Siscomex** | R$ 185 por declaração + R$ 29,50 por adição/agrupamento | Receita Federal |

### Cálculo simplificado

```
VA = (valor da mercadoria sem duplicar frete/seguro + frete internacional + seguro) × câmbio
II  = VA × alíquota_II
IPI = (VA + II) × alíquota_IPI
PIS = VA × 2,1%
COFINS = VA × 9,65%
ICMS = (VA + II + IPI + PIS + COFINS + AFRMM + TaxaSiscomex + outras despesas informadas) / (1 - ICMS/100) × ICMS
Total estimado = VA + II + IPI + PIS + COFINS + ICMS + AFRMM + TaxaSiscomex + outras despesas informadas
```

---

## 📱 Layout Responsivo

| Largura | Comportamento |
|---------|--------------|
| **≥ 1000px** | Sidebar visível (#070d18), topbar com menu completo, conteúdo com `lg:pl-[262px]` |
| **< 1000px** | Sidebar ocultada, topbar exibe menu de hambúrguer (`sm:flex`), tabelas têm `overflow-x: auto`, inputs/full-width |

### Breakpoints usados (Tailwind)

- `sm:` → ≥ 640px
- `md:` → ≥ 768px  
- `lg:` → ≥ 1024px
- `xl:` → ≥ 1280px

---

## 🧩 Componentes Principais

### Páginas

- **GuidePage** → Guia do iniciante: trilha de oportunidade/custo (NCM, tributos, custo unitário) e trilha de cadastro/ERP (ficha, nota, rotina), com checklists e glossário
- **Dashboard** → Visão geral da carteira, alerts, stats, sincronizar base
- **NcmPage** → Busca NCM por descrição/dígitos, lista NCMs populares, auto-select-first-result
- **Gs1Page** → GTIN/Digital Link/AI lookup, **busca por nome/termo** (fallback quando GTIN não está nas bases abertas), sugestões NCM, "Usar no cadastro" → valida getNcm antes openForm
- **ProductsPage** → Tabela de produtos, export CSV, drawer delete, 6 produtos seeded
- **CalculatorPage** → Simulador guiado por descrição técnica, NCM conferida, origem, modal, destino e documentos de custo
- **CompliancePage** → Score da carteira, checklist de checks, export relatório
- **SettingsPage** → Empresa, parâmetros tributários, health checks, backup/reset localStorage, about

### Componentes NOTáveis

- **ProductForm** → Drawer grande com abas: Identificação, Classificação fiscal, Valores, Tributos, Conformidade
- **Gs1Lookup** → Modos: GTIN, Digital Link, Application Identifiers; validação local mod 10
- **NcmPicker** → Seletor NCM com busca + sugestoes do Siscomex
- **ComplianceSummary/Checklist** → Visual score + lista de checks pass/warn/fail/info
- **TaxBreakdown** → Linhas II, IPI, PIS, COFINS, ICMS, AFRMM, Siscomex com bases de cálculo
- ** rates.jsx** → Mostra II/% e IPI/% a partir do entry NCM

## 🔍 Identificação por Termo (novo)

Quando o produto não tem GTIN ou não aparece nas bases abertas (ex.: **bicicleta elétrica**, componentes eletrônicos, peças automotivas), use o modo **"Buscar por nome"** na página Classificador GS1:

1. Acesse `#/gs1` → clique no tab **"Buscar por nome"** (ícone de texto)
2. Digite a descrição: `bicicleta elétrica`, `smartphone`, `peça automotiva`, etc.
3. O sistema consulta diretamente a tabela oficial do Siscomex (TEC/TIPI 2026)
4. Selecione a NCM desejada entre os resultados com score de relevância
5. Clique em **"Aplicar"** para abrir o cadastro com II, IPI e descrição oficial pré-preenchidos

### Exemplo: bicicleta elétrica

- Digite: `bicicleta elétrica`
- Resultado provável: `8711.60.00` — Motociclos, ciclomotores e velocípedes com motor elétrico
- Segmento: Veículos e autopeças (capítulo 87)
- Anuência sugerida: INMETRO
- II e IPI oficiais carregados da TEC/TIPI

---

## 🧪 Dados Seed (6 produtos de demonstração)

| ID | Produto | GTIN | NCM | II | IPI | Observação |
|---|---------|------|-----|----|-----|------------|
| prd_moca | Leite Condensado Moça 395 g | 7891000100103 | 0402.99.00 | 28% | 0% | Operação de teste — validar preferência tarifária do ACE-35 |
| prd_galaxy | Smartphone Galaxy A56 5G 128 GB | 8806095678900 | 8517.13.00 | 16% | 15% | Homologação Anatel por modelo. Verificar regime BIT/BK. |
| prd_shampoo | Shampoo Hidratante Karité 400 ml | 7891035001239 | 3305.10.00 | 0% | 0% | - |
| prd_chocolate | Tablete de Chocolate ao Leite 100 g | 7891030438166 | 1806.90.00 | 20% | 15% | - |
| prd_olesa | Óleo de Soja 1 L | 7891030303073 | 1507.90.00 | 0% | 0% | - |
| prd_moto | Moto 250 cc | 9876543210987 | 8711.60.00 | 14% | 20% | - |

*(Todos os 6 produtos têm score ≥ 85 — risco baixo — quando preenchidos corretamente.)*

---

## ⚠️ Disclaimer Tributário

> **Simulação gerencial.** Os cálculos apresentados são estimativas baseadas em alíquotas oficiais publicadas no TEC (Siscomex) e TIPI (Receita Federal). O TradeGuard **não substitui** um despachante aduaneiro, parecer técnico ou orientação fiscal profissional. As alíquotas podem variar com atualizações gecex/tipi, regímenes especiais, ex-tarifários e acordos comerciais. Sempre valide com seu contador ou corretor aduaneiro antes de emitir a Declaração de Importação (DI).

---

## 📜 Fontes Oficiais

- **Siscomex Classif:** `https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json` (Gecex 926/2026) — 15.157 nós
- **MDIC TEC consolidada:** Gecex 272 (atualizada 26/10/2026)
- **Receita TIPI:** ADE RFB 1/2026
- **BCM (BrasilAPI):** `https://brasilapi.com.br/api/ncm/v1` — fallback CORS aberto
- **GS1 Open Data:** Open Food Facts, Open Beauty Facts, Open Products Facts, Open Pet Food Facts (todas CORS open)
- **AFRMM:** Lei nº 10.893/2004 e alterações legais posteriores

---

## 🚀 Deploy

O build produce arquivos estáticos em `dist/`. Pode ser hospedado em qualquer servidor estático (Vercel, Netlify, Cloudflare Pages, GitHub Pages). As rotas são baseadas em hash (`#/...`), então não há necessidade de configuração de SPA rewrites — apenas servir os arquivos estáticos.

> **Nota de CORS:** Em produção, se for chamar a API real do Siscomex diretamente do navegador, será necessário um proxy inverso ou a biblioteca `cors-anywhere`, já que `portalunico.siscomex.gov.br` não envia header `Access-Control-Allow-Origin`.

---

## 👤 Autor

Desenvolvido por **Claudio e Wesley** — TradeGuard • Classificação fiscal, custo real de importação e conformidade da sua carteira em um só painel.

---

*Generated with ❤️ using React, Tailwind CSS, Vite e dados oficiais do Siscomex/MDIC/Receita Federal.*
