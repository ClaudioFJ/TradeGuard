// Testes do motor da "Nova análise" (src/lib/analise.js) com a base NCM oficial do projeto.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadCatalogData } from "../src/services/siscomex.js";
import {
  MAX_PERGUNTAS,
  NAO_SEI,
  detectarTipoEntrada,
  extrairGtin,
  iniciarAnalise,
  montarResultado,
  organizarNome,
  responder,
  resultadoParaProduto,
} from "../src/lib/analise.js";

let base;
before(async () => {
  const ler = async (arq) => JSON.parse(await readFile(new URL(`../src/data/${arq}`, import.meta.url), "utf8"));
  base = loadCatalogData(await ler("ncm.json"), await ler("tributos.json"));
});

/** Roda a análise respondendo as perguntas com os rótulos dados (ou "Não sei"). */
function analisar(texto, respostas = []) {
  let estado = iniciarAnalise(base, { texto });
  for (const resposta of respostas) {
    const p = estado.pergunta;
    assert.ok(p, `esperava uma pergunta para responder "${resposta}"`);
    if (resposta === "Não sei") estado = responder(base, estado, NAO_SEI);
    else if (p.livre) estado = responder(base, estado, resposta, resposta);
    else {
      const opcao = p.opcoes.find((o) => o.rotulo === resposta);
      assert.ok(opcao, `opção "${resposta}" não encontrada em: ${p.opcoes.map((o) => o.rotulo).join(" | ")}`);
      estado = responder(base, estado, opcao.valor);
    }
  }
  return { estado, resultado: montarResultado(base, estado) };
}

describe("Entrada (RF-01) e identidade (RF-03)", () => {
  test("detecta o tipo de entrada", () => {
    assert.equal(detectarTipoEntrada("leite condensado"), "NOME");
    assert.equal(detectarTipoEntrada("https://loja.com/produto/123"), "LINK");
    assert.equal(
      detectarTipoEntrada("Fone de ouvido sem fio com cancelamento de ruído e bateria de 30 horas para viagens"),
      "DESCRICAO",
    );
  });

  test("organiza o nome sem estragar medidas e códigos de modelo", () => {
    assert.equal(organizarNome("leite condensado moça 395G"), "Leite Condensado Moça 395g");
    assert.equal(organizarNome("smartphone galaxy SM-A566B"), "Smartphone Galaxy SM-A566B");
  });

  test("encontra GTIN válido no texto e o tira do nome", () => {
    assert.equal(extrairGtin("leite 7891000100103 moça"), "7891000100103");
    assert.equal(extrairGtin("código 7891000100104"), "", "dígito verificador inválido é ignorado");
    const { resultado } = analisar("7891000100103 leite condensado moça");
    assert.equal(resultado.identidade.gtin, "7891000100103");
    assert.equal(resultado.identidade.nome, "Leite Condensado Moça");
  });

  test("descrição longa vira nome resumido marcado para revisar", () => {
    const { resultado } = analisar("Fone de ouvido sem fio com cancelamento de ruído, bateria de 30 horas, ideal para viagens");
    const nome = resultado.campos.find((c) => c.chave === "nome");
    assert.equal(nome.status, "REVISAR");
    assert.equal(resultado.campos.find((c) => c.chave === "descricao").status, "PRONTO");
  });

  test("usa dados lidos do link quando houver", () => {
    const estado = iniciarAnalise(base, {
      texto: "https://loja.com/p/123",
      link: { titulo: "Fone de Ouvido Bluetooth JBL Tune 520BT", marca: "JBL", modelo: "T520BT", gtin: "7891000100103" },
    });
    assert.equal(estado.entrada.tipo, "LINK");
    assert.equal(estado.identidade.marca, "JBL");
    assert.equal(estado.identidade.fontes.marca, "link");
    assert.equal(montarResultado(base, estado).ncm.codigo, "8518.30.00");
  });
});

describe("NCM sugerida sem perguntas (RF-04, RF-05)", () => {
  const diretos = {
    "fone de ouvido bluetooth": "8518.30.00",
    "shampoo hidratante karité 400ml": "3305.10.00",
    "tênis de corrida masculino": "6404.11.00",
    "garrafa térmica inox 1 litro": "9617.00.10",
    "mouse sem fio": "8471.60.53",
    "smartphone samsung galaxy a56 128gb": "8517.13.00",
    "camiseta algodão básica": "6109.10.00",
    "ração para cachorro adulto 15kg": "2309.10.00",
    "leite condensado moça 395g": "0402.99.00",
    "refrigerante coca cola 2 litros": "2202.10.00",
    "Escova de dentes macia com cerdas de nylon, cabo ergonômico, indicada para uso diário": "9603.21.00",
  };
  for (const [texto, ncm] of Object.entries(diretos)) {
    test(`${texto} → ${ncm}`, () => {
      const { estado, resultado } = analisar(texto);
      assert.equal(estado.pergunta, null, `não deveria perguntar: ${estado.pergunta?.texto}`);
      assert.equal(resultado.ncm.codigo, ncm);
      assert.equal(resultado.ncm.vigente, true, "verificada na base oficial");
    });
  }

  test("palavra inteira: 'fanta' não vira ventilador e 'escola' não vira refrigerante", () => {
    for (const texto of ["refrigerante fanta laranja", "mochila escolar"]) {
      const { resultado } = analisar(texto);
      assert.notEqual(resultado.ncm?.codigo, "8414.51.10", texto);
    }
    assert.equal(analisar("refrigerante fanta laranja").resultado.ncm.codigo, "2202.10.00");
  });
});

describe("Perguntas (RF-02)", () => {
  test("pergunta o tipo quando há produtos diferentes possíveis, sempre com 'Não sei'", () => {
    const { estado } = analisar("panela de pressão 4,5 litros");
    assert.equal(estado.pergunta.tipo, "tipo");
    assert.ok(estado.pergunta.opcoes.length >= 3);
    assert.equal(estado.pergunta.opcoes.at(-1).rotulo, "Não sei");
  });

  test("a resposta define a NCM", () => {
    assert.equal(analisar("panela de pressão 4,5 litros", ["Panelas de alumínio"]).resultado.ncm.codigo, "7615.10.00");
    assert.equal(analisar("café torrado e moído 500g", ["Café torrado"]).resultado.ncm.codigo, "0901.21.00");
  });

  test("'Não sei' mantém a sugestão, baixa a confiança e orienta", () => {
    const certeza = analisar("café torrado e moído 500g", ["Café torrado"]).resultado;
    const duvida = analisar("café torrado e moído 500g", ["Não sei", "Não sei"]).resultado;
    assert.ok(duvida.confianca < certeza.confianca);
    assert.match(duvida.campos.find((c) => c.chave === "ncm").observacao, /Não sei/);
    assert.ok(duvida.orientacoes.some((o) => /contador/.test(o)));
  });

  test("produto não reconhecido: pergunta o que é, sem chutar pelo complemento", () => {
    const { estado } = analisar("capinha de celular silicone");
    assert.equal(estado.pergunta.tipo, "descrever");
    assert.equal(estado.pergunta.livre, true);
    assert.match(estado.pergunta.ajuda, /capinha/);
  });

  test("não reconhecido + 'Não sei': não sugere NCM (RN-06)", () => {
    const { resultado } = analisar("capinha de celular silicone", ["Não sei"]);
    assert.equal(resultado.ncm, null);
    assert.equal(resultado.campos.find((c) => c.chave === "ncm").status, "NAO_ENCONTRADO");
  });

  test("nunca passa de 3 perguntas", () => {
    for (const texto of ["cadeira gamer", "café torrado", "capinha de celular", "xyz qwerty"]) {
      let estado = iniciarAnalise(base, { texto });
      let n = 0;
      while (estado.pergunta) {
        estado = responder(base, estado, NAO_SEI);
        n += 1;
        assert.ok(n <= MAX_PERGUNTAS, `${texto}: mais de ${MAX_PERGUNTAS} perguntas`);
      }
    }
  });
});

describe("Resultado: estados, relacionadas e orientação (RF-06, RF-07, RF-15)", () => {
  test("NCM é sempre sugestão (REVISAR), nunca 'pronta' sozinha (RN-01)", () => {
    const { resultado } = analisar("fone de ouvido bluetooth");
    assert.equal(resultado.campos.find((c) => c.chave === "ncm").status, "REVISAR");
  });

  test("ausente é 'não encontrado', com aviso de que não significa 'não aplicável' (RN-02)", () => {
    const { resultado } = analisar("fone de ouvido bluetooth");
    const cest = resultado.campos.find((c) => c.chave === "cest");
    assert.equal(cest.status, "NAO_ENCONTRADO");
    assert.match(cest.observacao, /não quer dizer que não se aplica/);
  });

  test("traz tributos da base e possíveis anuências", () => {
    const { resultado } = analisar("fone de ouvido bluetooth");
    const ii = resultado.relacionadas.find((r) => r.nome.startsWith("II"));
    assert.equal(ii.status, "PRONTO");
    assert.match(ii.valor, /%$/);
    assert.ok(resultado.relacionadas.some((r) => r.categoria === "EXIGENCIA" && /ANATEL/.test(r.nome)));
  });

  test("converte para o produto do app, pronto para salvar (RF-09)", () => {
    const { estado, resultado } = analisar("7891000100103 leite condensado moça");
    const produto = resultadoParaProduto(estado, resultado, { ncmConferida: true });
    assert.equal(produto.inputType, "NOME");
    assert.equal(produto.input, "7891000100103 leite condensado moça");
    assert.equal(produto.ncm, "0402.99.00");
    assert.match(produto.ncmDescription, /concentrados ou adicionados de açúcar/, "descrição legível, não só 'Outros'");
    assert.equal(produto.classificationConfirmed, true);
    assert.equal(produto.rates.ii, 28);
    assert.equal(produto.category, "alimentos");
  });
});
