# Windoor CRM — projeto final migrado para Supabase

Este é o CRM já migrado e montado como projeto Vite + React completo.
Layout, componentes, dashboards, pipeline, menus e regras de negócio são
os mesmos do CRM aprovado — só a camada de dados foi trocada de
`window.storage` para Supabase (Postgres + Auth + Storage).

## ⚠️ Limitação deste ambiente de geração
Este arquivo foi montado em um sandbox sem acesso à internet, então não
foi possível rodar `npm install` nem conectar no seu Supabase real para
testar ao vivo. O código foi revisado e teve sua sintaxe verificada
(via esbuild), mas o teste funcional de ponta a ponta (login, pipeline,
upload de PDF, fechamento de venda, RLS multiusuário) precisa ser feito
no seu ambiente, apontando para o seu projeto Supabase real.

## Como rodar
```bash
npm install
npm run dev
```
Abra o endereço que o Vite mostrar no terminal (normalmente
`http://localhost:5173`).

## O que foi migrado (resumo)
- **Login** → Supabase Auth (`signInWithPassword`), sessão persistente via
  `getSession()`/`onAuthStateChange()`. Botão "Redefinir dados de
  demonstração" foi removido.
- **Novo lead** → grava em `clients` (reaproveitando por telefone),
  `opportunities`, `works` e `timeline`.
- **Modal da oportunidade** → edição, comentários, atividades e
  orçamentos gravam direto no Supabase; PDFs vão para o bucket privado
  `orcamentos` (nunca Base64/DataURL) e são abertos via signed URL.
- **Pipeline (drag-and-drop)** → grava a etapa no Supabase de forma
  otimista (UI atualiza na hora, desfaz se a gravação falhar).
- **Fechar venda / perda** → chamam as RPCs `close_opportunity_as_sale`
  e `close_opportunity_as_loss` (ver `sql/schema_additions.sql`), que
  atualizam `opportunities`, `sales`/`losses` e `timeline` numa única
  transação.
- **Parceiros** → tabela `partners`, com exclusão lógica/restauração.
- **Usuários** → tabela `profiles`; criação de usuário chama a Edge
  Function `create-user` (a única forma segura de criar em `auth.users`
  sem expor `service_role` no navegador). Exclusão física de usuário foi
  substituída por "Desativar" (ver pendências abaixo).
- **Lixeira (Excluídos)** → soft-delete/restore/hard-delete reais via
  Supabase para oportunidades e parceiros.
- **Configurações (metas)** → grava direto em `profiles.meta`.
- **Realtime** → mudanças em `opportunities` feitas por outro usuário
  aparecem automaticamente (sem F5), via `supabase.channel(...)`.

## Estrutura
```
src/
  main.jsx              → entry point (novo, necessário para o Vite)
  App.jsx                → o CRM inteiro, já migrado
  lib/
    supabaseClient.js
    adapters.js          → converte linhas do Supabase para o formato que a UI já usava
  services/
    authService.js
    profilesService.js
    clientsService.js
    worksService.js
    opportunitiesService.js
    quotesService.js
    partnersService.js
    timelineService.js
    storageService.js
    salesService.js
    lossesService.js
    serviceUtils.js
supabase/
  functions/create-user/index.ts   → Edge Function para criar usuários
sql/
  schema_additions.sql             → só o que é NOVO (RPCs), + seções opcionais/idempotentes
.env.local                         → já preenchido com as credenciais fornecidas
.gitignore                         → já ignora .env.local
package.json                       → já inclui @supabase/supabase-js
vite.config.js, index.html         → scaffold padrão do Vite (novo, necessário para rodar)
```

## Sobre o `sql/schema_additions.sql`
Como você indicou que o schema principal **já existe**, este arquivo foi
reorganizado em três seções:
- **Seção A (rode esta):** as duas RPCs transacionais (`close_opportunity_as_sale`
  e `close_opportunity_as_loss`) que o app chama para fechar venda/perda.
  Sem elas, esses botões vão falhar. Inclui também a criação (idempotente,
  via `pg_constraint`) das constraints `unique(opportunity_id)` em
  `sales`/`losses`, necessárias para os `upsert` funcionarem.
- **Seção B (opcional/idempotente):** `add column if not exists` para
  `deleted`/`deleted_at`/`deleted_by_id` (lixeira) e
  `permissions`/`meta`/`active` em `profiles`. Se essas colunas já
  existem no seu schema, pule esta seção ou rode mesmo assim — é seguro,
  vira no-op.
- **Seção C (referência, comentada):** esqueleto de policy de RLS por
  papel — **não está descomentada**; revise e adapte antes de aplicar,
  já que você disse que o RLS já está habilitado e pode já ter políticas
  equivalentes.

## Confirmação: nenhum código de produção usa mais...
Busquei no `src/App.jsx` final por cada um destes termos:
- `window.storage` → só aparece 1x, dentro de um comentário de cabeçalho
  descritivo (não é código executável).
- `buildSeed`, `loadDB`, `persistDB`, `resetDemoData` → **zero ocorrências**.
- `admin123`, `super123`, `venda123` → **zero ocorrências**.
- `dataUrl`, `fileToDataURL`, `readPdfAttachments` (Base64) → **zero ocorrências**.

O Supabase é a única fonte de verdade para dados no app.

## Deploy da Edge Function
```bash
supabase login
supabase link --project-ref mbrksuurqzuouaqbaiei
supabase functions deploy create-user
```

## Como criar o primeiro administrador
1. No painel do Supabase → Authentication → Users → "Add user", crie o
   e-mail/senha do primeiro admin.
2. No SQL editor, rode:
   ```sql
   insert into public.profiles (id, name, email, role, active, permissions)
   values (
     '<uuid do usuário criado no passo 1>',
     'Seu Nome',
     'seu.email@windoor.com',
     'admin',
     true,
     array['view_dashboard','view_pipeline','view_agenda','view_clientes',
           'view_parceiros','view_orcamentos','anexar_orcamentos','view_vendas',
           'view_relatorios','view_equipe','manage_users','manage_settings',
           'delete_records']
   );
   ```
3. Faça login pela tela do CRM com esse e-mail/senha.

## Pendências (não incluídas por padrão)
- Edge Function de **excluir usuário definitivamente** e de **resetar
  senha de usuário existente** — hoje a tela de Usuários só permite
  ativar/desativar (que já impede login). Se quiser essas duas ações,
  replique o padrão de `create-user` em `delete-user`/`reset-password`.
- **Validação de nomes de coluna reais** — os services assumem os nomes
  citados no seu briefing original. Se seu schema usa nomes diferentes,
  ajuste apenas os `.eq()`/`.select()`/campos de insert dentro de
  `src/services/*.js` (a UI e o restante do app não precisam mudar).
- **Teste de ponta a ponta no seu ambiente** — login, criação de lead,
  upload/download de PDF, fechamento de venda/perda, e dois usuários
  simultâneos (para validar RLS) — não pude executar nada ao vivo aqui.
