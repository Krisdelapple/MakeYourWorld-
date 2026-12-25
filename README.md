# Make Your World

Aplicação de mapas interativos e estúdio de imagens, construída com React, TanStack Start e Vite.

## Desenvolvimento

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Hospedagem

O projeto está configurado para implantação do TanStack Start na Vercel por meio do Nitro. Ao importar o repositório, confirme o preset **TanStack Start** e mantenha o comando de build `npm run build`.

As implantações podem ser conectadas ao GitHub para publicar automaticamente os commits da branch de produção e gerar prévias para pull requests.

## Aplicativo Android

A configuração do Capacitor usa os arquivos locais da pasta `dist` por padrão. `CAPACITOR_SERVER_URL` é opcional e só deve ser definida quando for desejado criar um invólucro que carregue uma versão hospedada remotamente.
