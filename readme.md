# Corrida em Família — setup

App com autenticação, onboarding que gera plano personalizado, diário de treinos com foto, e feed compartilhado da família.

## Arquivos

- `index.html` — telas (login, onboarding, plano, diário, família)
- `app.js` — toda a lógica (auth, onboarding, leitura/escrita no Supabase)
- `plan-generator.js` — gera o plano de treino (roda no navegador, sem custo de IA)
- `config.js` — **precisa ser preenchido** com as chaves do seu projeto Supabase
- `schema.sql` — script para criar as tabelas e permissões no Supabase
- `manifest.json` / `sw.js` — deixam o app instalável no celular (PWA)

## Passo a passo

1. **Criar projeto no Supabase** (supabase.com) — plano free serve.
2. **Rodar o `schema.sql`** no SQL Editor do projeto.
3. Em Storage, **criar o bucket `workout-photos`** (marcar como público) e aplicar as duas policies comentadas no final do `schema.sql`.
4. Em Project Settings → API, copiar **Project URL** e **anon public key** e colar no `config.js`.
5. Em Authentication → Providers, deixar **Email** habilitado (já vem por padrão). Se quiser pular a confirmação por email pra facilitar o teste com a família, desative "Confirm email" em Authentication → Settings.
6. **Publicar os arquivos** (Netlify, Vercel, GitHub Pages, ou qualquer hospedagem estática) — é só subir a pasta inteira.
7. Compartilhar o link com a família. Cada pessoa cria a própria conta (email + senha) e responde o questionário inicial.

## Observações

- O plano é gerado uma única vez, no onboarding. Se quiser permitir refazer o questionário depois (por exemplo, depois de uma prova), dá pra adicionar um botão "recalcular plano" que roda `generatePlan` de novo e faz `update` no perfil.
- Hoje todo mundo autenticado vê o perfil e os treinos de todo mundo (pensado pra uma família só). Se no futuro quiser múltiplas famílias isoladas, adicionar uma coluna `family_id` e ajustar as policies do `schema.sql`.
- As zonas de pace do plano "bloco de 6 semanas" são estimadas a partir do pace médio que a pessoa informar — não é tão preciso quanto usar um tempo de prova real, mas serve como ponto de partida. Vale recalibrar depois da primeira prova de cada um.
