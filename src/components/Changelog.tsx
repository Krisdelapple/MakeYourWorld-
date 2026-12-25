import { tr, useLang } from "@/lib/translation";
import { X, Terminal } from "lucide-react";

const VERSIONS: { v: string; title: string; items: string[] }[] = [
  { v: "1.9.5", title: "Melhorias na Interface", items: ["Correções e Melhorias na Interface.", "Melhorias na interface.", "Melhorias de Uso Universal."] },
  { v: "1.9", title: "Rework na interface", items: ["Adicionada uma tela inicial.", "Adicionado a opção de adicionar formas ao estúdio.", "Novos botões para os mapas salvos.", "Correções de bugs."] },
  { v: "1.8", title: "Estúdio de Imagens", items: ["Adicionadas miniaturas aos mapas salvos.", "Adicionado um novo Estúdio para a criação e exportação de imagens.", "Novas ferramentas e opções de personalização para vídeos e imagens baixados.", "Melhorias na interface de exportação de mapas."] },
  { v: "1.7.5", title: "Refinamento e Correção", items: ["Correção das microinterações", "Reorganização da personalização", "Opção de exibir o nome dos territórios", "Aumento do limite máximo de zoom"] },
  { v: "1.7", title: "Interface de cara nova", items: ["Melhoria na intuitividade da interface", "Melhoria no desempenho", "Adição de microinterações"] },
  { v: "1.6.5", title: "Correções batidas", items: ["Corrigido bugs de atualizações passadas"] },
  { v: "1.6", title: "Acessibilidade a três", items: ["Nova base para as legendas", "Melhoria visual nos ícones", "Melhoria massiva no vídeo que pode ser baixado", "Correções geográficas"] },
  { v: "1.5", title: "Melhorias no uso geral", items: ["Corrigido falhas na interface e textos", "Mudanças de como a interface se parecia", "Opção de personalização do mapa", "Melhoria na ferramenta de pesquisa e no balde de tinta", "Revisão e Alterações no changelog"] },
  { v: "1.4", title: "Correções e Dados", items: ["Corrigidos alguns padrões e suas visualizações na interface", "Adicionadas mais opções de gráficos", "Correções de bugs"] },
  { v: "1.3", title: "Melhorias na interface e novas ferramentas", items: ["Adicionada ferramenta para escrever descrições nos países.", "Adicionada ferramenta para inspecionar informações de um país.", "Melhorias e correções na interface"] },
  { v: "1.2", title: "Melhorias e Correções", items: ["Adicionado novos padrões semelhantes aos emojis", "Melhorias Visuais", "Melhora na interface", "Expansão das funcionalidades dos padrões", "Correções de bugs"] },
  { v: "1.1.5", title: "Melhorias e Resolução de bugs", items: ["Melhoria nos padrões e suas configurações", "Melhoria na interface", "Correções de bugs"] },
  { v: "1.1", title: "Dados e Melhorias", items: ["Opção de favoritar mapas salvos", "Melhorias e correções da última atualização", "Adicionadas novas texturas", "Adição do Conta-gotas", "Melhorias na Interface"] },
  { v: "1.0", title: "Padrões e cores para o Mundo", items: ["Adição das texturas", "Adicionados sons de clique", "Correção de bugs"] },
  { v: "0.9", title: "Personalização Geográfica", items: ["Temas ao mapa", "Correções geográficas e melhorias visuais", "Adição do botão HSV no seletor de cores personalizado", "Mudanças no changelog"] },
  { v: "0.8.5", title: "Correções de bugs e melhoria na interface", items: ["Melhoria na interface", "Volta à alguns recursos visuais antigos"] },
  { v: "0.8", title: "Grandes melhorias e correções", items: ["Melhor organização e mais cores", "Melhorias na interface", "Adicionada a opção de resetar o mapa", "Adição das opções de desfazer e refazer ações", "Melhoria da qualidade do download"] },
  { v: "0.7", title: "Mais cores e imersão", items: ["Expansão da paleta de cores para 256, adicionando mais variedade de cores", "Adição do balde de cor, que pinta países e territórios com um só clique", "Adição do changelog"] },
  { v: "0.6", title: "Organização e refinamento", items: ["Adição da opção de copiar a lista de países não coloridos", "Melhoria na organização do seletor de cores", "Revisão da lista de países e territórios"] },
  { v: "0.5", title: "Aprimoramento geral", items: ["Adição da opção de visualizar países ainda não coloridos", "Melhorias na interface", "Revisão e aprimoramento dos textos"] },
  { v: "0.4", title: "Melhorias na Praticidade", items: ["Adição das opções de importação e exportação de legendas, poupando o seu tempo", "Aprimoramento dos textos exibidos em caixas vazias"] },
  { v: "0.3.5", title: "Correções geográficas", items: ["Correção de erros na identificação do continente ao qual cada país pertence"] },
  { v: "0.3", title: "Expansão nas funcionalidades", items: ["Adição da opção de baixar mapas no dispositivo", "Implementação da função de salvar mapas no site", "Melhorias gerais na interface", "Aumento do limite de zoom"] },
  { v: "0.2", title: "Aprimoramentos na interface", items: ["Maior liberdade na movimentação da câmera", "Tradução do nome dos países", "Melhorias na identificação e exibição dos nomes dos países"] },
  { v: "0.1.5", title: "Correções e Ampliação do zoom", items: ["Aumento do limite de zoom", "Correção de bugs"] },
  { v: "0.1", title: "Criação do site", items: ["Implementação do mapa com projeção Equal Earth", "Adição dos países e territórios ao mapa", "Implementação da pintura individual dos países", "Adição do zoom"] },
];

export function Changelog({ onClose }: { onClose: () => void }) {
  useLang();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={tr("Changelog")} className="panel flex h-[85dvh] w-full max-w-md flex-col p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <Terminal size={18} className="text-primary" />
          <h2 className="flex-1 font-display text-lg font-semibold">{tr("Changelog")}</h2>
          <button aria-label={tr("Fechar changelog")} className="tool-btn !h-8 !min-w-8 !px-0" onClick={onClose}><X size={18} /></button>
        </div>
        <ol className="min-h-0 flex-1 space-y-4 overflow-auto pr-1">
          {VERSIONS.map((r) => (
            <li key={r.v} className="border-l-2 border-primary pl-3">
              <p className="text-sm font-semibold"><span className="font-mono text-primary">v{r.v}</span> — {tr(r.title)}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                {r.items.map((i) => <li key={i}>{tr(i)}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
