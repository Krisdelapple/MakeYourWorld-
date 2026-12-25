import { describe, expect, it } from "vitest";
import { hasTranslation, tr, getLang, setLang } from "@/lib/translation";
import { PRESET_GROUPS } from "@/lib/map-state";
import { THEMES, CONTINENTS } from "@/lib/world";
import { TEXTURES, LINE_KINDS, NOTE_KINDS, SUIT_KINDS, FACE_KINDS, PICKER_TEXTURES, textureName, DEFAULT_TEXTURE } from "@/lib/textures";
import { SHAPES } from "@/lib/shapes";
import { TOUR_ORDERS } from "@/lib/tour";
import { CHART_TYPES } from "@/lib/stats";
import { CHART_WHEN } from "@/lib/video-chart";

const INTERFACE_STRINGS = [
  "Redimensionar largura", "Redimensionar altura",
  "Padrão", "Padrão de território", "Estúdio", "Estúdio de Imagens", "Modo", "Criar imagem",
  "Adicionadas miniaturas aos mapas salvos.", "Adicionado um novo Estúdio para a criação e exportação de imagens.",
  "Novas ferramentas e opções de personalização para vídeos e imagens baixados.", "Melhorias na interface de exportação de mapas.",
  "Ampliar miniatura de {name}", "Abrir mapa", "Seus mapas", "Gráficos", "Projeto do estúdio salvo",
  "Sem espaço no navegador. Remova imagens grandes ou projetos antigos.", "Nome do projeto", "Projeto sem título",
  "Projetos do estúdio", "Salvar projeto", "Exportar PNG", "Ferramentas do estúdio", "Redimensionar",
  "Adicione mapas, gráficos, textos e imagens", "Novo projeto", "Nenhum projeto salvo ainda.", "{n} elementos",
  "Excluir projeto", "Nenhum mapa salvo ainda. Salve um mapa no editor para usá-lo aqui.",
  "Cada mapa entra como uma cópia: o mapa original não muda.", "Gráfico", "Gráfico deste mapa",
  "Escolha o mapa com os dados do gráfico:", "Importar imagem", "Não foi possível abrir a imagem.", "Importar do dispositivo",
  "Propriedades", "Duplicar", "Excluir elemento", "Larg.", "Alt.",
  "Cópia de “{name}”. Arraste o canto para redimensionar; Shift libera a proporção.",
  "Título", "Subtítulo", "Caixa de texto", "Fonte", "Cor do texto", "Fundo do texto", "Alinhar à esquerda",
  "Centralizar", "Alinhar à direita", "Negrito", "Itálico", "Sem fundo", "Branco", "Cinza claro",
  "Cantos arredondados", "Composição", "Proporção", "Largura (px)", "Altura (px)", "Cor de fundo",
  "Toque em um elemento para editá-lo. Arraste para mover e use o círculo no canto para redimensionar.",
  "Camadas", "Trazer para frente", "Subir camada", "Descer camada", "Enviar para trás", "Imagem", "Vídeo",
  "Gráfico do vídeo", "Dados apresentados", "Territórios já apresentados (atualiza durante o vídeo)",
  "Mapa inteiro desde o início", "Ocultar não coloridos", "Ocultar outras cores e padrões", "Ocultar categorias vazias",
  "Mostrar título do gráfico", "Título do gráfico", "Arraste o gráfico na prévia para movê-lo e puxe o canto para mudar o tamanho.",
  "Mover gráfico", "Tamanho", "Tamanho do gráfico", "Aparência", "Claro", "Escuro", "Opacidade",
  "Quando aparece", "Todo o vídeo", "Só no final", "Intervalo personalizado", "Ver prévia do gráfico", "Prévia do gráfico",
];

describe("interface translations", () => {
  it.each(INTERFACE_STRINGS)("has English and Spanish entries for %s", (key) => {
    expect(hasTranslation(key)).toBe(true);
    expect(tr(key, undefined, "en")).toBeTruthy();
    expect(tr(key, undefined, "es")).toBeTruthy();
  });

  it("distinguishes the standard export mode from a territory pattern", () => {
    expect(tr("Padrão", undefined, "en")).toBe("Standard");
    expect(tr("Padrão", undefined, "es")).toBe("Estándar");
    expect(tr("Padrão de território", undefined, "en")).toBe("Pattern");
    expect(tr("Padrão de território", undefined, "es")).toBe("Patrón");
  });

  it("translates new errors and confirmations", () => {
    expect(tr("Projeto do estúdio salvo", undefined, "en")).toBe("Studio project saved");
    expect(tr("Não foi possível abrir a imagem.", undefined, "es")).toBe("No se pudo abrir la imagen.");
  });
});

describe("complete interface catalogues", () => {
  const keys = [...new Set([
    ...[...PRESET_GROUPS, ...THEMES, ...TEXTURES, ...LINE_KINDS, ...NOTE_KINDS, ...SUIT_KINDS, ...FACE_KINDS, ...PICKER_TEXTURES, ...SHAPES, ...TOUR_ORDERS, ...CHART_TYPES, ...CHART_WHEN].map((item) => item.name),
    ...Object.values(CONTINENTS), "Salvar", "Cancelar", "Início", "Fim", "Melhorias na Interface", "Correções e Melhorias na Interface.",
  ])];
  it.each(keys)("provides both translations for %s", (key) => {
    expect(hasTranslation(key)).toBe(true);
    expect(tr(key, undefined, "en").trim()).not.toBe("");
    expect(tr(key, undefined, "es").trim()).not.toBe("");
  });
  it.each([
    ["pt", "Linhas (Vertical)", "Estrelas, contorno", "Texto “Meu texto”"],
    ["en", "Lines (Vertical)", "Stars, outline", "Text “Meu texto”"],
    ["es", "Líneas (Vertical)", "Estrellas, contorno", "Texto «Meu texto»"],
  ] as const)("translates composite patterns in %s without translating user text", (lang, line, star, text) => {
    const previous = getLang();
    try {
      setLang(lang);
      expect(textureName({ ...DEFAULT_TEXTURE, kind: "vert" })).toBe(line);
      expect(textureName({ ...DEFAULT_TEXTURE, kind: "star", outline: true })).toBe(star);
      expect(textureName({ ...DEFAULT_TEXTURE, kind: "text", text: "Meu texto" })).toBe(text);
    } finally { setLang(previous); }
  });
});

describe("second round translations", () => {
  it.each(["Configurações", "Acessibilidade", "Ativar D-pad", "Controle direcional", "Mover mapa para cima", "Mover mapa para baixo", "Mover mapa para esquerda", "Mover mapa para direita", "Use as setas no controle direcional; no controle remoto, navegue até uma seta e pressione OK.", "Pesquisa de legendas", "Pesquisar legendas, cores e territórios", "Territórios não pintados", "Outras cores disponíveis", "Nenhum território com esta cor.", "Nenhum resultado para esta pesquisa.", "Linha Única (100%)", "Fundo transparente", "Melhorias na interface.", "Melhorias de Uso Universal."])("translates %s", (key) => { expect(hasTranslation(key)).toBe(true); expect(tr(key, undefined, "en")).not.toBe(key); expect(tr(key, undefined, "es")).not.toBe(key); });
});
