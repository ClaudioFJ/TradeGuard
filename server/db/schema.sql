-- =============================================================================
-- TradeGuard · Ficha Certa — Esquema PostgreSQL
-- Baseado na Atividade #14 (modelo, diagrama e dicionário de dados).
--
-- Extensão em relação ao dicionário (para não perder o que o app já usa):
--   PRODUTO.categoria       → categoria do produto usada pelo app
--   PRODUTO.dados_operacao  → JSONB com os dados de importação do app
--                              (quantidade, valores, câmbio, origem, alíquotas…)
--   CLASSIFICACAO.descricao_oficial pode ficar vazia ('') quando o código não
--                              é localizado na base (status BLOQUEADA).
--
-- Script idempotente: pode ser executado mais de uma vez.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- USUARIO — quem utiliza e salva produtos no sistema
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuario (
  id_usuario   BIGSERIAL     PRIMARY KEY,
  nome         VARCHAR(120)  NOT NULL,
  email        VARCHAR(180)  NOT NULL UNIQUE,
  senha_hash   VARCHAR(255)  NOT NULL,          -- bcrypt; nunca a senha em texto
  criado_em    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- PRODUTO — produto informado e salvo pela pessoa usuária
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto (
  id_produto        BIGSERIAL     PRIMARY KEY,
  id_usuario        BIGINT        NOT NULL REFERENCES usuario (id_usuario) ON DELETE CASCADE,
  tipo_entrada      VARCHAR(20)   NOT NULL DEFAULT 'NOME'
                    CHECK (tipo_entrada IN ('NOME', 'DESCRICAO', 'LINK')),
  entrada_original  TEXT          NOT NULL,
  nome              VARCHAR(200),
  descricao         TEXT,
  marca             VARCHAR(120),
  modelo            VARCHAR(120),
  ean               VARCHAR(14),
  unidade           VARCHAR(10),
  -- extensão (ver cabeçalho)
  categoria         VARCHAR(60),
  dados_operacao    JSONB         NOT NULL DEFAULT '{}'::jsonb,
  criado_em         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  atualizado_em     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- Controle de duplicidade / busca de produtos semelhantes (Atividade #14)
CREATE INDEX IF NOT EXISTS ix_produto_usuario_entrada ON produto (id_usuario, entrada_original);
CREATE INDEX IF NOT EXISTS ix_produto_usuario_nome    ON produto (id_usuario, lower(nome));
CREATE INDEX IF NOT EXISTS ix_produto_ean             ON produto (ean);

-- -----------------------------------------------------------------------------
-- ANALISE — cada processamento realizado para um produto
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS analise (
  id_analise    BIGSERIAL     PRIMARY KEY,
  id_produto    BIGINT        NOT NULL REFERENCES produto (id_produto) ON DELETE CASCADE,
  status        VARCHAR(20)   NOT NULL DEFAULT 'PROCESSANDO'
                CHECK (status IN ('PROCESSANDO', 'CONCLUIDA', 'FALHA')),
  confianca     NUMERIC(5,2)  CHECK (confianca BETWEEN 0 AND 100),
  iniciado_em   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  concluido_em  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_analise_produto ON analise (id_produto, iniciado_em DESC);

-- -----------------------------------------------------------------------------
-- CLASSIFICACAO — NCM principal sugerida para uma análise (1:1)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classificacao (
  id_classificacao   BIGSERIAL     PRIMARY KEY,
  id_analise         BIGINT        NOT NULL UNIQUE REFERENCES analise (id_analise) ON DELETE CASCADE,
  ncm                CHAR(8)       NOT NULL CHECK (ncm ~ '^[0-9]{8}$'),   -- sem pontuação
  descricao_oficial  TEXT          NOT NULL,
  vigente            BOOLEAN       NOT NULL,
  status             VARCHAR(20)   NOT NULL
                     CHECK (status IN ('SUGERIDA', 'REVISAR', 'BLOQUEADA')),
  confianca          NUMERIC(5,2)  CHECK (confianca BETWEEN 0 AND 100),
  consultado_em      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_classificacao_ncm ON classificacao (ncm);

-- -----------------------------------------------------------------------------
-- FONTE — origem de uma informação apresentada
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fonte (
  id_fonte   BIGSERIAL     PRIMARY KEY,
  nome       VARCHAR(160)  NOT NULL UNIQUE,
  url_base   TEXT,
  tipo       VARCHAR(30)   NOT NULL
             CHECK (tipo IN ('API', 'BASE_PUBLICA', 'DOCUMENTO', 'USUARIO')),
  criado_em  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- EVIDENCIA — valores encontrados para os campos do produto (nunca sobrescrever)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evidencia (
  id_evidencia   BIGSERIAL     PRIMARY KEY,
  id_analise     BIGINT        NOT NULL REFERENCES analise (id_analise) ON DELETE CASCADE,
  id_fonte       BIGINT        NOT NULL REFERENCES fonte (id_fonte),
  campo          VARCHAR(80)   NOT NULL,
  valor          TEXT,
  status         VARCHAR(25)   NOT NULL
                 CHECK (status IN ('PRONTO', 'REVISAR', 'NAO_ENCONTRADO', 'DIVERGENTE')),
  observacao     TEXT,
  consultado_em  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_evidencia_analise_campo ON evidencia (id_analise, campo);

-- -----------------------------------------------------------------------------
-- INFORMACAO_RELACIONADA — impostos, exigências, atributos… ligados à NCM
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS informacao_relacionada (
  id_informacao  BIGSERIAL     PRIMARY KEY,
  id_analise     BIGINT        NOT NULL REFERENCES analise (id_analise) ON DELETE CASCADE,
  id_fonte       BIGINT        NOT NULL REFERENCES fonte (id_fonte),
  categoria      VARCHAR(40)   NOT NULL
                 CHECK (categoria IN ('TRIBUTO', 'EXIGENCIA', 'ATRIBUTO', 'ACORDO', 'DEFESA_COMERCIAL', 'OUTRO')),
  nome           VARCHAR(160)  NOT NULL,
  valor          TEXT,
  unidade        VARCHAR(30),
  status         VARCHAR(25)   NOT NULL
                 CHECK (status IN ('PRONTO', 'REVISAR', 'NAO_ENCONTRADO', 'DIVERGENTE')),
  condicao       TEXT,
  consultado_em  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_informacao_analise ON informacao_relacionada (id_analise);

-- -----------------------------------------------------------------------------
-- Fontes conhecidas pelo app
-- -----------------------------------------------------------------------------
INSERT INTO fonte (nome, url_base, tipo) VALUES
  ('Informado pelo usuário',                 NULL,                                                    'USUARIO'),
  ('Portal Único Siscomex · Classif',        'https://portalunico.siscomex.gov.br/classif',           'BASE_PUBLICA'),
  ('MDIC · TEC (Resolução Gecex 272/2021)',  'https://www.gov.br/mdic',                               'BASE_PUBLICA'),
  ('Receita Federal · TIPI',                 'https://www.gov.br/receitafederal',                     'BASE_PUBLICA'),
  ('Legislação federal (PIS/COFINS-Importação)', NULL,                                                'DOCUMENTO'),
  ('BrasilAPI · NCM',                        'https://brasilapi.com.br/api/ncm/v1',                   'API'),
  ('GS1 Open Data (Open Facts)',             'https://world.openfoodfacts.org',                       'API'),
  ('Página do produto (link informado)',     NULL,                                                    'DOCUMENTO')
ON CONFLICT (nome) DO NOTHING;
