# LuminaFin

Organizador financeiro pessoal executado no navegador. Os dados ficam no `localStorage` do dispositivo; não há conexão com banco ou instituição financeira.

## Funcionalidades

- **Dashboard:** capítulos Resumo, Indicadores e Tendências; saldo da conta realizado, saldo aplicado em cofrinhos, patrimônio consolidado, pendências/agendamentos separados e um primeiro estado orientado para configurar dados.
- **Lançamentos:** capítulos Movimentações e Agenda; entradas, despesas e transferências com data, categoria/subcategoria, descrição, valor, pagamento e status; busca, filtros, ordenação e paginação.
- **Saldo inicial:** registros próprios, independentes de texto em categoria ou descrição.
- **Categorias:** receitas, despesas ou ambas, subcategorias e limite mensal; categorias padrão protegidas e exclusão de categorias vinculadas bloqueada.
- **Gastos Fixos:** recorrências mensais e despesas parceladas com início/duração; as ocorrências não são duplicadas no mesmo mês e começam como pendentes ou agendadas conforme a data.
- **Cofrinhos:** capítulos Meus cofrinhos e Regras da simulação; cadastros totalmente configuráveis com meta, rendimento, teto, prazo promocional, limite de depósito e regras de uso. Aporte/resgate afeta o saldo da conta; rendimentos automáticos são lançamentos próprios do cofrinho e podem ser ajustados manualmente.
- **Relatórios:** capítulos Visão geral, Projeções e Planejamento, com subvisões para resumo, despesas, gráficos, receitas, compra, fluxo de saldo, longo prazo, metas, risco e cenários.
- **Configurações:** capítulos Preferências, Dados e segurança, Orçamentos e Ações críticas.
- **Futuro de longo prazo:** simule 1, 3, 5, 10 ou 20 anos com CDI, cenários de rendimento, inflação e aportes mensais. O saldo inicial pode partir dos cofrinhos atuais; a simulação não cria lançamentos.
- **Configurações:** tema, moeda de exibição, taxas de câmbio datadas, notificações, inflação estimada para projeções, limites, backup/restauração, editor JSON validado e lixeira.
- **PWA:** instalação no dispositivo e cache local para uso offline. Recursos externos (gráficos, ícones e fontes) podem não estar disponíveis offline.

## Regras financeiras

- Apenas lançamentos `paid` compõem os totais realizados e o saldo da conta.
- `pending` representa contas a pagar/receber; `scheduled` é usado em projeções. Nenhum dos dois altera o saldo realizado.
- O verificador de compra mostra renda realizada e compromissos pendentes/agendados/fixos separadamente. Receitas pendentes não contam como dinheiro seguro. Cofrinhos só aparecem como alternativa de resgate, com perda estimada de rendimento quando aplicável.
- Valores de lançamentos, saldos, limites, gastos fixos e cofrinhos são persistidos em centavos inteiros. A moeda-base é BRL; outras moedas exigem taxa registrada com data efetiva.
- Trocar a moeda altera a apresentação e a entrada de novos valores, não reescreve valores ou taxas históricas.
- Projeções combinam histórico realizado, pendências/agendamentos e gastos fixos futuros conhecidos; a inflação anual estimada é opcional.
- A simulação de Cofrinhos é educativa, não representa oferta bancária nem promessa de rendimento. Usa CDI anual e percentual-base configuráveis, dias úteis de segunda a sexta (sem calendário de feriados), faixas configuráveis e IR estimado por prazo médio ponderado de depósitos. IOF é desligado por padrão. Revise os parâmetros antes de usar os resultados.
- A projeção de longo prazo é uma hipótese de taxa constante, com aportes ao fim do mês; o valor real desconta inflação, mas não modela impostos, taxas futuras variáveis ou garantias de rentabilidade.

## Dados, backup e compatibilidade

O estado é persistido em `LuminaFin-v1`, com schema atual versão 5. A migração é executada automaticamente e preserva dados legados, incluindo saldos iniciais antigos, cenários e metas salvos em chaves separadas.

Backups JSON permitem escolher os módulos incluídos; todos vêm selecionados por padrão. O arquivo registra as seções exportadas. A restauração normaliza e migra backups antigos antes de validar o schema, substitui somente os módulos marcados e preserva os demais. Backups antigos sem metadados de módulos são tratados como completos.

Antes de restaurar, aplicar JSON, substituir dados ou executar uma ação destrutiva, o LuminaFin exibe o impacto quando aplicável e grava sincronamente uma cópia integral do estado em `LuminaFin-v1-pre-destructive-backup` (a sincronização usa `LuminaFin-v1-pre-sync-backup`). A ação é cancelada se essa gravação falhar. Restaurações e redefinições críticas também oferecem o arquivo de backup para download. Cofrinhos com saldo ou histórico são arquivados, não removidos.

A sincronização entre PC e celular funciona sem backend: usa pareamento WebRTC direto quando disponível ou pacote comprimido transferido por QR/arquivo. O pacote é validado antes da prévia. A mesclagem combina entidades por ID e timestamp; “Substituir tudo” mostra o comparativo por seção e mantém uma cópia local síncrona anterior à aplicação. Os dados permanecem nos navegadores dos dispositivos.

## Versão e publicação

O workflow `.github/workflows/pages.yml` executa os testes, gera o site em `dist/` e publica no GitHub Pages em cada atualização de `main`/`master` ou release publicado. O build atualiza `version.json` na raiz e em `dist/`, com versão, revisão única do build e data; a revisão também identifica o cache do Service Worker. HTML, JavaScript, CSS e metadados de versão usam estratégia network-first, com fallback para cache quando offline; recursos estáticos podem usar cache-first. Quando há uma atualização, aparece o aviso acessível “Nova versão disponível”. “Atualizar” ativa o worker aguardando e recarrega a página uma vez; “Agora não” apenas dispensa o aviso nesta sessão, e a atualização volta a ser oferecida na próxima abertura. O rodapé mantém fallback local/offline. Para ativar a publicação, selecione **GitHub Actions** como fonte do GitHub Pages nas configurações do repositório.

## Arquitetura rápida

Aplicação SPA sem framework e local-first: `index.html` contém a estrutura acessível; `style.css` concentra os estilos responsivos; `script.js` integra renderização, eventos, armazenamento e módulos. O estado financeiro validado é salvo no `localStorage`, sem conta ou API financeira.

- `src/storage/schema.js`: schema, valores padrão e migração do estado persistido.
- `src/core/finance.js`, `coffers.js`, `credit-cards.js`, `fixed-expenses.js` e `planning.js`: cálculos financeiros puros e regras de domínio.
- `src/core/backup.js`, `device-sync.js`, `destructive-actions.js` e `state-preview.js`: exportação/restauração seletiva, pacotes/mesclagem, proteção por backup síncrono e comparativos antes de aplicar.
- `src/core/month-close.js`, `missions.js`, `help.js` e `demo-data.js`: fechamento mensal, onboarding, ajuda e dados demonstrativos.
- `src/ui/navigation.js`, `shortcuts.js` e `service-worker-updates.js`: navegação, atalhos e ciclo de atualização do PWA.
- `sw.js`: precache de recursos locais, fallback offline, cache de runtime e ativação sob solicitação.
- `scripts/build.mjs`: copia os módulos para `dist/`, gera `version.json` e incorpora versão/commit no nome do cache do Service Worker.

Para desenvolver, sirva a raiz do repositório por HTTP. Para validar/publicar, `npm run build` gera a pasta `dist/`; o workflow do GitHub Pages publica essa pasta.

## Executar localmente

Requer Node.js e npm. Instale as dependências e sirva a raiz por HTTP (módulos ES e Service Worker não funcionam ao abrir o arquivo diretamente):

```sh
npm install
python -m http.server 8000
```

Abra `http://localhost:8000`.

Para testar a saída de produção localmente, gere `dist/` e sirva essa pasta:

```sh
npm run build
python -m http.server 8000 --directory dist
```

## Desenvolvimento e validação

```sh
npm test
npm run lint
npm run check
npm run build
git diff --check
```

O build gera os ícones PNG e os metadados `version.json`, e copia a aplicação e seus módulos para `dist/`.

## Smoke Check pós-atualização

Após uma publicação/atualização importante, execute manualmente estes passos numa cópia de teste dos dados:

1. Abra o app online e offline; confirme que não há erros no console, que o rodapé mostra versão/revisão e que uma nova publicação exibe o aviso do Service Worker. “Agora não” dispensa o aviso nesta sessão; “Atualizar” ativa o worker aguardando e recarrega uma única vez.
2. Importe um backup atual e um backup migrado contendo cofrinho, cartão e compra parcelada. Confira a prévia por seção, a cópia síncrona anterior à aplicação e a preservação dos dados após a restauração.
3. Faça um aporte em cofrinho e confira que o disponível na conta diminui, o saldo guardado permanece visível e o patrimônio total é a soma correta.
4. Registre uma compra no cartão e confira fatura atual/próxima; teste pagamento total e parcial e verifique saldo restante, limite liberado e lançamento de pagamento vinculado.
5. Valide um pacote de sincronização, confira a prévia de mesclagem e substituição e cancele sem alterações. Confirme que uma ação destrutiva pede confirmação, salva backup antes da mudança e cancela a ação se o armazenamento do backup falhar.
