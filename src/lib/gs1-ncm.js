/**
 * Motor de sugestão NCM a partir de dados GS1 / descrição do produto.
 * As regras são heurísticas e sempre exigem validação humana — a saída
 * informa o NCM, o segmento e o motivo da sugestão.
 */

const R = (keywords, ncm, segment, label) => ({ keywords, ncm, segment, label });

const FOOD = "alimentos";
const HYGIENE = "higiene";
const ELECTRO = "eletronicos";
const APPAREL = "texteis";
const LEATHER = "couros";
const METAL = "metais";
const INSTRUMENT = "instrumentos";
const HOME = "diversos";
const AUTO = "veiculos";
const CHEM = "quimicos";
const PHARMA = "farma";

export const NCM_RULES = [
  // Alimentos e bebidas
  R(["leite condensado", "condensed milk"], "0402.99.00", FOOD, "Leite condensado"),
  R(["leite em po", "leite em pó", "powdered milk"], "0402.21.10", FOOD, "Leite em pó"),
  R(["iogurte", "yogurt", "yoghurt"], "0403.20.00", FOOD, "Iogurte"),
  R(["manteiga", "butter"], "0405.10.00", FOOD, "Manteiga"),
  R(["queijo", "cheese"], "0406.30.00", FOOD, "Queijo processado"),
  R(["mel", "honey"], "0409.00.00", FOOD, "Mel"),
  R(["cafe", "café", "coffee"], "0901.21.00", FOOD, "Café torrado"),
  R(["cha", "chá", "tea"], "0902.30.00", FOOD, "Chá preto"),
  R(["arroz", "rice"], "1006.30.21", FOOD, "Arroz beneficiado"),
  R(["feijao", "feijão", "beans"], "0713.33.99", FOOD, "Feijão"),
  R(["farinha de trigo", "wheat flour"], "1101.00.10", FOOD, "Farinha de trigo"),
  R(["oleo de soja", "óleo de soja", "soybean oil"], "1507.90.90", FOOD, "Óleo de soja"),
  R(["azeite", "olive oil"], "1509.20.00", FOOD, "Azeite de oliva"),
  R(["acucar", "açúcar", "sugar"], "1701.99.00", FOOD, "Açúcar"),
  R(["chocolate", "cacau", "cocoa"], "1806.90.00", FOOD, "Chocolate e preparações"),
  R(["macarrao", "macarrão", "massa", "pasta", "noodle"], "1902.19.00", FOOD, "Massas alimentícias"),
  R(["cereal", "granola", "muesli"], "1904.10.00", FOOD, "Cereais matinais"),
  R(["biscoito", "bolacha", "cookie", "biscuit", "wafer"], "1905.90.20", FOOD, "Biscoitos e bolachas"),
  R(["pao", "pão", "bread", "torrada"], "1905.90.90", FOOD, "Produtos de panificação"),
  R(["geleia", "jam", "doce de fruta"], "2007.99.90", FOOD, "Geleias e doces"),
  R(["suco", "juice", "nectar"], "2009.89.90", FOOD, "Sucos de frutas"),
  R(["molho de tomate", "tomato sauce", "ketchup"], "2103.20.10", FOOD, "Molhos de tomate"),
  R(["maionese", "mayonnaise", "mostarda", "condimento"], "2103.90.99", FOOD, "Condimentos e molhos"),
  R(["sorvete", "ice cream", "gelato"], "2105.00.10", FOOD, "Sorvetes"),
  R(["suplemento", "whey", "vitamina", "protein"], "2106.90.90", FOOD, "Suplementos alimentares"),
  R(["racao", "ração", "pet food", "dog food", "cat food"], "2309.10.00", FOOD, "Alimento para animais"),
  R(["agua mineral", "água mineral", "mineral water"], "2201.10.00", FOOD, "Água mineral"),
  R(["refrigerante", "soda", "soft drink", "cola"], "2202.10.00", FOOD, "Refrigerantes"),
  R(["cerveja", "beer", "lager", "pilsen"], "2203.00.00", FOOD, "Cerveja"),
  R(["vinho", "wine"], "2204.21.00", FOOD, "Vinho"),
  R(["whisky", "whiskey"], "2208.30.20", FOOD, "Whisky"),
  R(["vodka"], "2208.60.00", FOOD, "Vodka"),
  R(["cigarro", "cigarette", "tabaco"], "2402.20.00", FOOD, "Cigarros"),

  // Higiene, cosméticos e limpeza
  R(["perfume", "fragrance", "eau de parfum"], "3303.00.10", HYGIENE, "Perfumes"),
  R(["creme", "loção", "lotion", "moisturizer", "hidratante"], "3304.99.10", HYGIENE, "Cremes de beleza"),
  R(["protetor solar", "sunscreen", "sunblock"], "3304.99.90", HYGIENE, "Protetor solar"),
  R(["shampoo", "xampu"], "3305.10.00", HYGIENE, "Shampoo"),
  R(["condicionador", "conditioner"], "3305.90.00", HYGIENE, "Condicionador"),
  R(["creme dental", "pasta de dente", "toothpaste"], "3306.10.00", HYGIENE, "Creme dental"),
  R(["fio dental", "dental floss"], "3306.20.00", HYGIENE, "Fio dental"),
  R(["desodorante", "antiperspirant", "deodorant"], "3307.20.90", HYGIENE, "Desodorantes"),
  R(["sabonete", "soap", "sabão"], "3401.11.90", HYGIENE, "Sabonetes"),
  R(["detergente", "detergent", "lava louças", "sabao em po", "amaciante"], "3402.50.00", HYGIENE, "Detergentes e preparações"),
  R(["vela", "candle"], "3406.00.00", HOME, "Velas"),
  R(["fosforo", "fósforo", "matches"], "3605.00.00", HOME, "Fósforos"),
  R(["desinfetante", "disinfectant", "água sanitária", "agua sanitaria"], "3808.94.19", HYGIENE, "Desinfetantes"),
  R(["fralda", "diaper"], "9619.00.00", HYGIENE, "Fraldas"),
  R(["absorvente", "tampao", "menstrual"], "9619.00.00", HYGIENE, "Absorventes"),
  R(["papel higienico", "papel higiênico", "toilet paper"], "4818.10.00", HYGIENE, "Papel higiênico"),
  R(["escova de dentes", "toothbrush"], "9603.21.00", HYGIENE, "Escovas de dentes"),
  R(["barbeador", "lâmina de barbear", "razor", "shaving"], "8212.20.10", HYGIENE, "Barbeadores"),

  // Eletrônicos
  R(["smartphone", "celular", "telefone inteligente", "iphone", "galaxy"], "8517.13.00", ELECTRO, "Smartphones"),
  R(["notebook", "laptop", "macbook"], "8471.30.12", ELECTRO, "Notebooks"),
  R(["tablet", "ipad"], "8471.30.12", ELECTRO, "Tablets"),
  R(["computador", "desktop", "pc gamer"], "8471.50.10", ELECTRO, "Computadores"),
  R(["monitor", "display"], "8528.52.00", ELECTRO, "Monitores"),
  R(["teclado", "mouse", "keyboard"], "8471.60.90", ELECTRO, "Periféricos"),
  R(["impressora", "printer"], "8443.32.40", ELECTRO, "Impressoras"),
  R(["fone", "headphone", "earbud", "headset"], "8518.30.00", ELECTRO, "Fones de ouvido"),
  R(["caixa de som", "speaker", "soundbar"], "8518.22.00", ELECTRO, "Caixas de som"),
  R(["carregador", "charger", "fonte"], "8504.40.10", ELECTRO, "Carregadores"),
  R(["cabo", "cable", "usb"], "8544.42.00", ELECTRO, "Cabos"),
  R(["pilha", "battery", "alcalina"], "8506.10.20", ELECTRO, "Pilhas"),
  R(["bateria de litio", "bateria de lítio", "lithium", "power bank"], "8507.60.00", ELECTRO, "Baterias de lítio"),
  R(["televisao", "televisão", "tv", "smart tv"], "8528.72.00", ELECTRO, "Televisores"),
  R(["projetor", "projector"], "8528.62.00", ELECTRO, "Projetores"),
  R(["roteador", "router", "modem", "wifi"], "8517.62.41", ELECTRO, "Equipamentos de rede"),
  R(["smartwatch", "relogio inteligente"], "8517.62.41", ELECTRO, "Smartwatches"),
  R(["camera", "câmera", "filmadora"], "8525.89.19", ELECTRO, "Câmeras"),
  R(["drone", "quadricoptero"], "8806.10.00", ELECTRO, "Drones"),
  R(["lampada", "lâmpada", "led bulb"], "8539.52.00", ELECTRO, "Lâmpadas LED"),

  // Eletrodomésticos
  R(["air fryer", "fritadeira", "fritadeira eletrica"], "8516.60.00", ELECTRO, "Fritadeiras elétricas"),
  R(["liquidificador", "blender"], "8509.40.10", ELECTRO, "Liquidificadores"),
  R(["cafeteira", "coffee maker", "espresso"], "8516.71.00", ELECTRO, "Cafeteiras"),
  R(["aspirador", "vacuum"], "8508.11.00", ELECTRO, "Aspiradores"),
  R(["geladeira", "refrigerador", "fridge"], "8418.10.00", ELECTRO, "Refrigeradores"),
  R(["fogao", "fogão", "cooker", "stove"], "8516.60.00", ELECTRO, "Fogões"),
  R(["microondas", "micro-ondas", "microwave"], "8516.50.00", ELECTRO, "Micro-ondas"),
  R(["maquina de lavar", "máquina de lavar", "washing machine"], "8450.20.10", ELECTRO, "Máquinas de lavar"),
  R(["ar condicionado", "air conditioner", "split"], "8415.10.11", ELECTRO, "Ar-condicionado"),
  R(["ventilador", "fan"], "8414.51.10", ELECTRO, "Ventiladores"),
  R(["chuveiro", "shower"], "8516.10.00", ELECTRO, "Chuveiros elétricos"),
  R(["secador de cabelo", "hair dryer"], "8516.31.00", ELECTRO, "Secadores"),
  R(["prancha", "chapinha", "hair straightener"], "8516.32.00", ELECTRO, "Pranchas alisadoras"),
  R(["ferro de passar", "iron"], "8516.40.00", ELECTRO, "Ferros de passar"),

  // Vestuário e calçados
  R(["camiseta", "t-shirt", "camisa polo"], "6109.10.00", APPAREL, "Camisetas"),
  R(["camisa social", "shirt"], "6205.20.00", APPAREL, "Camisas"),
  R(["calca jeans", "calça jeans", "jeans"], "6203.42.00", APPAREL, "Calças jeans"),
  R(["vestido", "dress"], "6204.44.00", APPAREL, "Vestidos"),
  R(["saia", "skirt"], "6204.53.00", APPAREL, "Saias"),
  R(["meia", "socks"], "6115.95.00", APPAREL, "Meias"),
  R(["cueca", "underwear", "boxer"], "6107.11.00", APPAREL, "Cuecas"),
  R(["sutia", "sutiã", "bra"], "6212.10.00", APPAREL, "Sutiãs"),
  R(["tenis", "tênis", "sneaker", "running"], "6404.11.00", LEATHER, "Calçados esportivos"),
  R(["sapato", "shoe", "bota"], "6403.99.90", LEATHER, "Calçados de couro"),
  R(["sandalia", "sandália", "chinelo", "flip flop"], "6402.99.90", LEATHER, "Calçados de plástico"),
  R(["mochila", "backpack"], "4202.92.00", LEATHER, "Mochilas"),
  R(["bolsa", "handbag", "purse"], "4202.22.10", LEATHER, "Bolsas"),
  R(["carteira", "wallet"], "4202.31.00", LEATHER, "Carteiras"),
  R(["oculos", "óculos", "sunglasses"], "9004.10.00", INSTRUMENT, "Óculos"),
  R(["relogio", "relógio", "watch"], "9102.11.10", INSTRUMENT, "Relógios"),
  R(["joia", "joia", "brinco", "anel", "colar", "jewelry"], "7113.19.00", "joias", "Joias"),

  // Casa
  R(["jogo de panelas", "panela", "cookware"], "7615.10.00", HOME, "Panelas de alumínio"),
  R(["talher", "cutlery", "garfo", "faca"], "8215.99.90", HOME, "Talheres"),
  R(["prato", "plate"], "6912.00.00", HOME, "Louças"),
  R(["copo", "copo de vidro", "glass"], "7013.37.00", HOME, "Copos"),
  R(["garrafa", "bottle"], "7010.90.90", HOME, "Garrafas"),
  R(["movel", "móvel", "furniture", "guarda-roupa"], "9403.60.00", HOME, "Móveis"),
  R(["cadeira", "chair"], "9401.80.00", HOME, "Cadeiras"),
  R(["colchao", "colchão", "mattress"], "9404.21.00", HOME, "Colchões"),
  R(["luminaria", "luminária", "lamp"], "9405.19.90", HOME, "Luminárias"),
  R(["tapete", "carpet", "rug"], "5703.21.00", HOME, "Tapetes"),
  R(["toalha", "towel"], "6302.60.00", HOME, "Toalhas"),
  R(["roupa de cama", "lençol", "bed linen"], "6302.31.00", HOME, "Roupas de cama"),

  // Brinquedos e lazer
  R(["brinquedo", "toy", "boneca", "doll", "carrinho"], "9503.00.21", HOME, "Brinquedos"),
  R(["quebra-cabeca", "quebra-cabeça", "puzzle"], "9503.00.70", HOME, "Quebra-cabeças"),
  R(["videogame", "console", "playstation", "xbox"], "9504.50.00", ELECTRO, "Videogames"),
  R(["bola", "ball", "futebol"], "9506.62.00", HOME, "Bolas"),

  // Automotivo
  R(["pneu", "tire", "tyre"], "4011.10.00", AUTO, "Pneus"),
  R(["bateria automotiva", "car battery"], "8507.10.90", AUTO, "Baterias automotivas"),
  R(["filtro de oleo", "oil filter"], "8421.23.00", AUTO, "Filtros de óleo"),
  R(["pastilha de freio", "brake pad"], "8708.30.19", AUTO, "Pastilhas de freio"),
  R(["farol", "headlight"], "8512.20.11", AUTO, "Faróis"),
  R(["retrovisor", "mirror"], "7009.10.00", AUTO, "Retrovisores"),

  // Ferramentas e materiais
  R(["furadeira", "drill"], "8467.21.00", METAL, "Furadeiras"),
  R(["serra", "saw"], "8467.22.00", METAL, "Serras"),
  R(["chave de fenda", "screwdriver", "ferramenta manual"], "8205.40.00", METAL, "Ferramentas manuais"),
  R(["parafuso", "screw"], "7318.15.00", METAL, "Parafusos"),
  R(["prego", "nail"], "7317.00.90", METAL, "Pregos"),
  R(["tinta", "paint"], "3208.10.10", CHEM, "Tintas"),
  R(["cimento", "cement"], "2523.90.00", CHEM, "Cimento"),
  R(["madeira", "wood", "compensado"], "4407.11.00", "papel", "Madeira serrada"),
  R(["papel a4", "a4 paper", "papel sulfite"], "4802.56.10", "papel", "Papel A4"),
  R(["fertilizante", "fertilizer"], "3105.60.00", CHEM, "Fertilizantes"),
  R(["semente", "seed"], "1209.99.00", CHEM, "Sementes"),
  R(["alcool", "álcool", "ethanol"], "2207.10.90", CHEM, "Álcool etílico"),

  // Saúde e escritório
  R(["medicamento", "medicine", "remedio", "remédio", "comprimido"], "3004.90.99", PHARMA, "Medicamentos"),
  R(["vacina", "vaccine"], "3002.41.19", PHARMA, "Vacinas"),
  R(["seringa", "syringe"], "9018.31.11", PHARMA, "Seringas"),
  R(["luva cirurgica", "luva cirúrgica", "latex glove"], "4015.12.00", PHARMA, "Luvas cirúrgicas"),
  R(["mascara", "máscara", "face mask"], "6307.90.90", PHARMA, "Máscaras"),
  R(["livro", "book"], "4901.99.00", "papel", "Livros"),
  R(["caderno", "notebook papel", "notebooks"], "4820.10.00", "papel", "Cadernos"),
  R(["caneta", "pen"], "9608.10.00", HOME, "Canetas"),
  R(["lapis", "lápis", "pencil"], "9609.10.00", HOME, "Lápis"),
  R(["guarda-chuva", "umbrella"], "6601.91.90", HOME, "Guarda-chuvas"),
  R(["isqueiro", "lighter"], "9613.10.00", HOME, "Isqueiros"),
];

function ruleScore(rule, haystack, matched, segment, source) {
  let score = 44;
  for (const keyword of matched) {
    score += keyword.length > 8 ? 11 : 7;
  }
  if (segment && rule.segment === segment) score += 14;
  if (source === "food" && rule.segment === FOOD) score += 8;
  if (source === "beauty" && rule.segment === HYGIENE) score += 8;
  if (source === "pet" && rule.ncm === "2309.10.00") score += 10;
  return Math.max(40, Math.min(96, score));
}

export function suggestNcm({ text = "", segment = null, source = null, catalog = null, limit = 4 } = {}) {
  const haystack = String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const results = new Map();
  for (const rule of NCM_RULES) {
    const matched = rule.keywords.filter((keyword) => {
      const normalized = keyword.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return haystack.includes(normalized);
    });
    if (!matched.length) continue;
    if (catalog && !catalog.has(rule.ncm)) continue;
    const score = ruleScore(rule, haystack, matched, segment, source);
    const previous = results.get(rule.ncm);
    if (!previous || previous.score < score) {
      results.set(rule.ncm, {
        ncm: rule.ncm,
        score,
        label: rule.label,
        segment: rule.segment,
        reason: `Correspondência com “${matched[0]}”${segment && rule.segment === segment ? " · segmento compatível" : ""}`,
        matched,
      });
    }
  }

  const list = [...results.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  if (list.length) return list;

  if (segment) {
    const fallback = [];
    const seen = new Set();
    for (const rule of NCM_RULES) {
      if (rule.segment !== segment || seen.has(rule.ncm)) continue;
      if (catalog && !catalog.has(rule.ncm)) continue;
      seen.add(rule.ncm);
      fallback.push({
        ncm: rule.ncm,
        score: 38,
        label: rule.label,
        segment: rule.segment,
        reason: "Sugestão pelo segmento informado — confirme a classificação.",
        matched: [],
      });
      if (fallback.length >= limit) break;
    }
    return fallback;
  }

  return [];
}
