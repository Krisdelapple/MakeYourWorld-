import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio/Studio";

export const Route = createFileRoute("/studio")({
  head: () => ({ meta: [
    { title: "Criar imagem — Make Your World" },
    { name: "description", content: "Monte infográficos com seus mapas, gráficos, textos e imagens." },
    { property: "og:title", content: "Criar imagem — Make Your World" },
    { property: "og:description", content: "Crie composições com mapas personalizados, gráficos, textos e imagens no estúdio Make Your World." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Studio,
});
