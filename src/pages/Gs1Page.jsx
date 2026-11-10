import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Barcode,
  BookOpenCheck,
  ExternalLink,
  Fingerprint,
  Globe2,
  Link2,
  Package,
  ScanBarcode,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card, PageHeader } from "../components/ui.jsx";
import { Gs1Lookup } from "../components/gs1/Gs1Lookup.jsx";
import { SuggestionPanel } from "../components/gs1/SuggestionPanel.jsx";
import { useApp } from "../context/AppContext.jsx";
import { gs1PrefixInfo, formatGtin } from "../lib/gs1.js";
import { suggestNcm } from "../lib/gs1-ncm.js";
import { segmentForNcm } from "../lib/constants.js";
import { ratesFromTributos } from "../lib/tax.js";
import { getNcm } from "../services/siscomex.js";

export function Gs1Page({ navigate }) {
  const { openForm, tributos, settings } = useApp();
  const [product, setProduct] = useState(null);
  const [suggestions, setSuggestions] = useState([]);

  const prefix = useMemo(() => (product?.gtin ? gs1PrefixInfo(product.gtin) : null), [product]);

  const handleResult = async (found, useNow = false) => {
    if (!found) {
      setProduct(null);
      setSuggestions([]);
      return;
    }
    const categories = Array.isArray(found.categories) ? found.categories : [];
    setProduct(found);
    const raw = suggestNcm({
      text: `${found.name} ${found.brand ?? ""} ${categories.join(" ")}`,
      segment: found.segmentHint,
      source: found.sourceId,
    });
    const enriched = raw.map((suggestion) => ({ ...suggestion, tributos: tributos?.[suggestion.ncm] ?? null }));
    setSuggestions(enriched);

    if (useNow) {
      const first = enriched[0];
      const selectedNcm = found.ncm || first?.ncm || "";
      const entry = selectedNcm ? await getNcm(selectedNcm) : null;
      openForm({
        gtin: found.gtin ?? "",
        name: found.name,
        brand: found.brand ?? "",
        category: found.segmentHint ?? (selectedNcm ? segmentForNcm(selectedNcm)?.id : "") ?? "",
        description: [found.name, found.brand ? `marca ${found.brand}` : null, categories.join(", ")].filter(Boolean).join(". "),
        ncm: selectedNcm,
        ncmDescription: entry?.description ?? found.ncmDescription ?? first?.label ?? "",
        rates: entry?.tributos ? ratesFromTributos(entry.tributos, settings) : undefined,
      });
    }
  };

  const openWithSuggestion = async (suggestion) => {
    const entry = await getNcm(suggestion.ncm);
    const categories = Array.isArray(product?.categories) ? product.categories : [];
    openForm({
      gtin: product?.gtin ?? "",
      name: product?.name ?? "",
      brand: product?.brand ?? "",
      category: product?.segmentHint ?? segmentForNcm(suggestion.ncm)?.id ?? "",
      description: product
        ? [product.name, product.brand ? `marca ${product.brand}` : null, categories.join(", ")].filter(Boolean).join(". ")
        : "",
      ncm: suggestion.ncm,
      ncmDescription: entry?.description ?? suggestion.label,
      rates: entry?.tributos ? ratesFromTributos(entry.tributos, settings) : undefined,
    });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Identidade do produto"
        title="Classificador GS1"
        subtitle="Valide o GTIN, leia Digital Links, busque por nome ou cruze o segmento GS1 com a NCM provável antes de cadastrar a importação."
        actions={
          <>
            <Button variant="secondary" icon={BookOpenCheck} onClick={() => navigate("ncm")}>
              Consultar NCM
            </Button>
            <Button icon={Package} onClick={() => openForm()}>
              Novo produto
            </Button>
          </>
        }
      />

      <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white ring-1 ring-ink-900">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300">
                <ScanBarcode className="size-4" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-300">Padrão GS1</span>
            </div>
            <h2 className="mt-2 text-[17px] font-semibold tracking-tight text-white">
              Um código, quatro camadas de confiança
            </h2>
            <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-slate-400">
              O GTIN identifica o item, o prefixo aponta a origem da empresa, o Digital Link conecta o produto à internet e os
              Sem GTIN, identifique pelo link do Alibaba ou por termos do produto cruzados com as descrições oficiais da NCM.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:max-w-md">
            {[
              { icon: Barcode, title: "GTIN", desc: "8 a 14 dígitos" },
              { icon: Globe2, title: "Prefixo", desc: "origem GS1" },
              { icon: Link2, title: "Digital Link", desc: "URL padrão" },
              { icon: Fingerprint, title: "Alibaba", desc: "link do produto" },
            ].map((item) => (
              <div key={item.title} className="rounded-xl bg-white/[0.05] p-2.5 ring-1 ring-inset ring-white/10">
                <item.icon className="size-3.5 text-brand-300" />
                <p className="mt-1.5 text-[10.5px] font-medium text-white">{item.title}</p>
                <p className="text-[9px] text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Card>
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-start gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <ScanBarcode className="size-[18px]" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold tracking-tight text-slate-900">Identificar produto</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  Consulte bases abertas por GTIN ou use o nome do produto e o link do Alibaba para cruzar os termos com a tabela oficial do Siscomex.
                </p>
              </div>
            </div>
            <Badge tone="emerald" dot>
              online
            </Badge>
          </div>
          <div className="p-5">
            <Gs1Lookup onResult={handleResult} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="size-3 text-emerald-500" /> Dígito verificador calculado localmente (mod 10)
            </span>
            <a
              href="https://www.gs1br.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-600"
            >
              GS1 Brasil <ExternalLink className="size-2.5" />
            </a>
          </div>
        </Card>

        <div className="space-y-4">
          <SuggestionPanel
            suggestions={suggestions}
            onApply={openWithSuggestion}
            onOpenNcm={(ncm) => navigate(`ncm/${ncm}`)}
          />

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Barcode className="size-3.5" />
                </span>
                <h3 className="text-[12px] font-semibold text-slate-800">Prefixo GS1</h3>
              </div>
              <span className="text-[10px] text-slate-400">{prefix ? `prefixo ${prefix.prefix}` : "aguardando GTIN"}</span>
            </div>
            {prefix && prefix.country !== "Não atribuído" ? (
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Faixa</p>
                    <p className="mt-0.5 font-mono text-[13px] font-semibold text-slate-800">{prefix.range}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">País do prefixo</p>
                    <p className="mt-0.5 text-[12px] font-medium text-slate-700">{prefix.country}</p>
                  </div>
                </div>
                <div className="mt-3 rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[9.5px] uppercase tracking-wide text-slate-400">GTIN formatado</p>
                  <p className="mt-0.5 font-mono text-[12px] tracking-wide text-slate-700">{formatGtin(product.gtin)}</p>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                  O prefixo indica onde a empresa foi registrada na GS1 — não necessariamente o país de fabricação.
                </p>
              </div>
            ) : (
              <div className="px-4 py-5 text-center">
                <Barcode className="mx-auto mb-2 size-5 text-slate-300" />
                <p className="text-[11px] font-medium text-slate-500">Consulte um GTIN ou busque por nome</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                  Exemplo: <span className="font-mono">789</span> pertence ao Brasil; <span className="font-mono">690–699</span> à China.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <Fingerprint className="size-3.5" />
              </span>
              <h3 className="text-[12px] font-semibold text-slate-800">Identificação por cruzamento</h3>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
              O link do Alibaba fornece os termos do anúncio. Eles são comparados com descrições oficiais de NCM e regras de produto; GTINs podem ser consultados nas bases abertas GS1.
            </p>
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[9.5px] leading-relaxed text-amber-800">
              A NCM é uma sugestão para revisão. Confirme composição, função e uso do item antes de cadastrar.
            </p>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            icon: ScanBarcode,
            title: "GTIN válido não basta",
            text: "O código precisa conversar com a NCM. Um cosmético do capítulo 33 e um alimento do capítulo 21 têm anuências diferentes.",
          },
          {
            icon: Sparkles,
            title: "Sugestão é ponto de partida",
            text: "As regras GS1 → NCM são heurísticas. A classificação final exige descrição fiscal, RGI e validação no Siscomex.",
          },
          {
            icon: BookOpenCheck,
            title: "Rastro para auditoria",
            text: "O cadastro guarda GTIN, prefixo, NCM, alíquotas e memória de cálculo — útil para justificar a DI.",
          },
        ].map((item) => (
          <div key={item.title} className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
            <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <item.icon className="size-3.5" />
            </span>
            <p className="mt-2 text-[11.5px] font-semibold text-slate-800">{item.title}</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{item.text}</p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-center text-[10px] text-slate-400">
        Bases abertas de produtos e tabela oficial do Siscomex. Nenhum dado é
        enviado a servidores próprios — as consultas saem do seu navegador.
      </p>
    </div>
  );
}
