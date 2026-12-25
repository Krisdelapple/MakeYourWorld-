# Make Your World — beta Android / offline

## O que esta cópia contém

- `public/sw.js`: cache do app shell, páginas principais e arquivos de mapa; a navegação tenta a rede e usa a última cópia salva quando estiver offline.
- `public/manifest.webmanifest`: metadados instaláveis do site.
- `public/app-version.json`: versão publicada usada para avisar sobre atualizações.
- `src/components/OfflineUpdateManager.tsx`: registra o Service Worker e apresenta aviso de atualização.
- `capacitor.config.ts`: usa os arquivos locais empacotados em `dist` por padrão. Um endereço remoto só é usado se `CAPACITOR_SERVER_URL` for definido deliberadamente no ambiente de build.
- O botão de tela cheia continua disponível no site web e é ocultado quando o app está rodando em um WebView nativo do Capacitor.

## Hospedagem

A configuração de implantação está preparada para TanStack Start + Nitro na Vercel (`vite.config.ts` e `vercel.json`). A conexão com o GitHub pode publicar automaticamente os commits da branch de produção.

Marcas inseridas pela hospedagem são controladas pela própria plataforma, não pelo layout do aplicativo. Esta cópia não inclui componentes de selo ou marca de hospedagem.

## O que ainda precisa ser validado

1. Conectar o repositório à hospedagem e concluir uma implantação de prévia antes de trocar o domínio público.
2. Confirmar que o build de produção e as rotas SSR funcionam na hospedagem escolhida.
3. Abrir o site online no dispositivo para instalar o Service Worker e preencher o cache. O primeiro acesso não pode ser offline.
4. Gerar a pasta Android com Capacitor em um ambiente com Android SDK e testar no aparelho real.
5. Testar mapas, Estúdio, exportação, importação e salvamento sem rede. Recursos externos, como fontes remotas e dados carregados de outros domínios, podem exigir tratamento adicional.

## Atualizações do site

- Atualize o código e publique normalmente pela integração com o GitHub.
- Altere `version` em `public/app-version.json` para a nova versão.
- Para mudanças no próprio comportamento de cache, incremente `CACHE_NAME` em `public/sw.js`.
- O app precisa de internet para buscar e baixar uma atualização; depois de armazenada, a versão em cache pode ser usada offline.

## Gerar o projeto Android

Em um ambiente com Node.js e Android SDK:

```bash
npm install
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npx cap add android
npx cap sync android
npx cap open android
```

**Importante:** esta cópia ainda não foi compilada nem testada como APK. A configuração local do Capacitor também precisa ser conferida contra a saída real do build antes de gerar o aplicativo. Não considere o funcionamento offline garantido até concluir os testes em um dispositivo.
