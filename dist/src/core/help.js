export const HELP_TOPICS = [
  {
    id: 'start',
    level: 'essential',
    title: 'Por onde começar em 3 minutos',
    intro: 'Você não precisa configurar tudo antes de usar. Com o saldo inicial e um lançamento, o LuminaFin já mostra uma visão útil.',
    blocks: [
      { title: 'O mínimo para começar', items: ['1. Informe quanto há na conta em Saldo inicial.', '2. Registre uma entrada ou saída recente em Lançamentos.', '3. Confira o saldo e os indicadores no Dashboard.', 'Categorias, gastos fixos, cartão e cofrinhos podem ser configurados depois.'] },
      { title: 'Quer explorar primeiro?', items: ['Carregue dados de demonstração para conhecer gráficos, faturas e cofrinhos.', 'A demonstração substitui os dados atuais após criar um backup automático.', 'Use “Limpar demonstração e começar do zero” quando quiser remover o exemplo com segurança.'] }
    ]
  },
  {
    id: 'overview',
    level: 'essential',
    title: 'Visão geral',
    intro: 'O LuminaFin é um organizador financeiro pessoal local. Ele ajuda a registrar entradas e saídas e acompanhar sua conta, sem executar operações bancárias.',
    blocks: [
      { title: 'Como usar', items: ['Comece pelo saldo inicial e pelos lançamentos do período.', 'Use categorias para separar receitas e despesas.', 'Revise o Dashboard e os relatórios após registrar dados.'] },
      { title: 'Limitação importante', items: ['Os dados ficam no navegador deste dispositivo.', 'Não há ligação bancária, cartão real, investimento ou envio de dinheiro.', 'Salve backups antes de limpar dados ou trocar de navegador.'] }
    ]
  },
  {
    id: 'installation',
    level: 'essential',
    title: 'Instalar o app',
    intro: 'A instalação depende do suporte do navegador e pode não aparecer como botão.',
    blocks: [
      {
        title: 'Instalação manual',
        items: [
          'Chrome ou Edge (Android e desktop): abra o menu ⋮ e escolha “Instalar LuminaFin” ou “Adicionar à tela inicial”.',
          'iPhone ou iPad: abra esta página no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”.',
          'Se a opção não estiver disponível, continue usando o site no navegador; o LuminaFin permanece gratuito e seus dados ficam neste dispositivo.'
        ]
      }
    ]
  },
  {
    id: 'navigation',
    level: 'essential',
    title: 'Navegação',
    intro: 'O menu lateral concentra as áreas principais. Em telas menores, use o botão de menu para abrir e fechar a navegação.',
    blocks: [
      { title: 'Áreas disponíveis', items: ['Dashboard: saldo, receitas, despesas e visão do período.', 'Lançamentos: registre e consulte entradas e saídas.', 'Cartões: acompanhe compras e faturas.', 'Cofrinhos: organize reservas e acompanhe valores guardados.', 'Gastos Fixos: gerencie despesas recorrentes.', 'Categorias: classifique movimentos e defina limites mensais.', 'Relatórios: consulte análises financeiras.', 'Tenho Dúvida: busque respostas e orientações.', 'Configurações: ajuste moeda, aparência e backup.'] }
    ]
  },
  {
    id: 'balances',
    level: 'essential',
    title: 'Saldo e status',
    intro: 'A conta realizada usa o saldo inicial próprio e apenas lançamentos que efetivamente impactam a conta.',
    blocks: [
      { title: 'Paid — pago', items: ['Entra no saldo realizado da conta.', 'Usa o impacto informado pelo lançamento ou pelo resgate/pagamento realizado.'] },
      { title: 'Pending — pendente', items: ['Representa uma obrigação ou entrada ainda não concluída.', 'Não entra no saldo realizado, mas pode aparecer em pendências e previsões.'] },
      { title: 'Scheduled — agendado', items: ['Representa um movimento planejado para o futuro.', 'Não entra no saldo realizado até ser convertido ou registrado como pago.'] },
      { title: 'Conta, cofrinhos e cartões', items: ['Aportes de cofrinho reduzem a conta quando pagos.', 'Resgates para a conta aumentam o saldo realizado pelo valor líquido informado.', 'Compras no cartão não reduzem a conta no ato da compra.', 'Pagar uma fatura cria uma saída paid na conta ou resgata o valor selecionado no cofrinho.'] }
    ]
  },
  {
    id: 'modules',
    level: 'essential',
    title: 'Módulos',
    intro: 'Cada módulo resolve uma etapa do planejamento pessoal.',
    blocks: [
      { title: 'Dashboard', items: ['Mostra o saldo da conta, receitas, despesas e posição dos cofrinhos.', 'Os filtros de ano e mês alteram a visão sem mudar os dados registrados.'] },
      { title: 'Lançamentos', items: ['Permite registrar uma entrada ou saída e escolher a categoria correspondente.', 'As sugestões rápidas aplicam um perfil editável antes do salvamento.'] },
      { title: 'Categorias', items: ['Categorias classificam entradas e despesas e podem ter subcategorias e limite mensal.'] },
      { title: 'Gastos fixos avançados', level: 'complete', items: ['Gastos fixos indefinidos se repetem; gastos variáveis terminam após a duração informada.', 'Aplicar gastos do mês gera ocorrências pendentes ou agendadas sem duplicar o mês.'] },
      { title: 'Cofrinhos', items: ['Use um cofrinho para separar uma reserva do saldo da conta.', 'Aportes transferem dinheiro da conta para a reserva; resgates devolvem o valor para a conta.'] },
      { title: 'Cartões e faturas', items: ['Compras no cartão aparecem na fatura e não reduzem o saldo da conta no momento da compra.', 'Consulte a fatura na área Cartões e registre o pagamento quando ele ocorrer.'] },
      { title: 'Regras avançadas de cofrinhos', level: 'complete', items: ['Principal e rendimento são apresentados separadamente.', 'Taxa, teto, prazo, limite de depósito, uso em pagamentos e rendimento por dias úteis ou corridos são configuráveis.', 'Rendimentos automáticos podem ser ajustados manualmente por lançamento.'] },
      { title: 'Regras avançadas de cartões', level: 'complete', items: ['Compras podem ser parceladas de 1x a 24x e cada parcela entra na fatura correspondente.', 'O limite fica comprometido pelo total das parcelas até cada pagamento.', 'A aba Faturas filtra o cartão e o ciclo e detalha compra, parcela e saldo.'] }
    ]
  },
  {
    id: 'planning',
    level: 'complete',
    title: 'Metas e planejamento',
    intro: 'Metas, cenários e verificações ajudam a testar decisões antes de executar gastos.',
    blocks: [
      { title: 'Metas', items: ['Crie um objetivo com nome, valor e cor.', 'Os presets são exemplos editáveis e não exigem uma modalidade específica.', 'O progresso usa a posição atual da conta ou da estratégia configurada, conforme o recurso exibido.'] },
      { title: 'Cenários', items: ['Cenários salvam uma fotografia local para comparação futura.', 'Carregar um cenário pode alterar a visão utilizada nas projeções.', 'Eles não substituem os lançamentos reais.'] },
      { title: 'Cabe no bolso?', items: ['Informe o valor e o parcelamento para estimar o impacto mensal.', 'A análise considera saldo atual, posição mensal e cofrinhos disponíveis.', 'A sugestão é uma estimativa local, não uma recomendação financeira automática.'] },
      { title: 'Relatórios', items: ['Revisão geral, gráficos, projeções e análise de risco usam os dados registrados.', 'Compras no cartão aparecem uma vez no histórico de despesas sem abatimento adicional no caixa.'] }
    ]
  },
  {
    id: 'faq',
    level: 'essential',
    title: 'FAQ prático',
    intro: 'Respostas rápidas para as dúvidas mais comuns durante o uso.',
    blocks: [
      { title: 'Pago, pendente e agendado', items: ['Pago altera o saldo realizado quando afeta a conta.', 'Pendente ainda não foi concluído; aparece como compromisso, sem alterar o saldo realizado.', 'Agendado é uma previsão futura e também não altera o saldo realizado.'] },
      { title: 'Cartão e cofrinhos', items: ['Uma compra no crédito aparece na fatura e não reduz a conta na hora.', 'Aporte é uma transferência da conta para um cofrinho, não uma despesa de consumo.'] },
      { title: 'Rendimento de cofrinhos', level: 'complete', items: ['O rendimento do cofrinho é uma estimativa local e pode ser ajustado para corresponder ao valor observado.'] },
      { title: 'Backup', items: ['Exporte um backup regularmente em Configurações e guarde o arquivo fora do navegador.'] },
      { title: 'Offline e sincronização', level: 'complete', items: ['Depois de carregar, o app pode funcionar offline neste navegador; recursos externos podem depender de internet.', 'Sincronize por pareamento local ou pacote. Antes de aplicar, o app valida e salva um backup no dispositivo.', 'Não há sincronização bancária nem nuvem automática.'] }
    ]
  },
  {
    id: 'daily',
    level: 'essential',
    title: 'Uso diário',
    intro: 'Fluxos recomendados para manter os dados consistentes.',
    blocks: [
      { title: 'Rotina curta', items: ['Registre o movimento no dia em que ocorreu.', 'Use description clara e subcategoria específica.', 'Revise pendências e faturas em aberto.', 'Faça conferência mensal antes de fechar o período.'] },
      { title: 'Presets e atalhos', level: 'complete', items: ['Presets podem ser aplicados com um clique e todos os campos permanecem editáveis.', 'Shift+N abre novo lançamento.', 'Shift+C abre nova categoria.', 'Shift+F abre novo gasto fixo.', 'Ctrl+K ou Cmd+K abre o comando de busca rápido.'] }
    ]
  },
  {
    id: 'data',
    level: 'essential',
    title: 'Dados e segurança',
    intro: 'A persistência é local e deve ser tratada como responsável pelo usuário.',
    blocks: [
      { title: 'localStorage', level: 'complete', items: ['O estado, tema e preferências são armazenados no navegador.', 'Limpar dados do navegador remove o histórico salvo.', 'Dados em um navegador não aparecem automaticamente em outros dispositivos.'] },
      { title: 'Onde ficam seus dados', items: ['Seus dados ficam salvos neste navegador e não são enviados automaticamente para uma conta na nuvem.', 'Faça backups periódicos para poder recuperar seus dados.'] },
      { title: 'Backup', items: ['Crie backups periodicamente pela seção Configurações e guarde o arquivo em um local seguro.', 'Um lembrete avisa quando o backup está antigo ou quando há alterações posteriores; você pode adiá-lo.'] },
      { title: 'Importação e restauração', level: 'complete', items: ['Todos os módulos vêm selecionados por padrão e você pode escolher o que exportar.', 'Ao restaurar, somente os módulos marcados são substituídos; vínculos necessários podem incluir categorias relacionadas.', 'Antes de importar, o estado atual é baixado como backup síncrono. O arquivo recebido é validado antes de gravar, e formatos antigos continuam aceitos.'] },
      { title: 'Sincronização P2P e pacote', level: 'complete', items: ['O pareamento peer-to-peer (P2P) usa WebRTC para transferir dados diretamente entre dois navegadores; não usa servidor de dados ou conta em nuvem.', 'Sem um serviço de sinalização, a oferta e a resposta precisam ser trocadas por QR Code ou cópia de texto, e os dispositivos devem estar na mesma rede local.', 'O pacote offline pode ser comprimido, exportado como arquivo único ou lido por QR quando couber.', 'Ao receber dados, escolha mesclar por IDs e timestamps ou substituir tudo. O estado atual recebe um backup local síncrono antes da gravação, e o pacote é validado pelo schema completo.', 'A mesclagem resolve conflitos pelo updatedAt, versão e exclusão mais recente; faça um backup externo antes de mudanças importantes.'] },
      { title: 'JSON, lixeira e ações críticas', level: 'complete', items: ['O editor JSON é avançado: alterações podem invalidar regras ou vínculos.', 'A lixeira permite recuperar alguns itens excluídos conforme a ação disponível.', 'Limpar categorias, lançamentos ou todos os dados exige confirmações explícitas.'] },
      { title: 'Tema e PWA', level: 'complete', items: ['Tema claro e escuro podem ser configurados por preferência e cores.', 'O PWA pode instalar o LuminaFin no dispositivo quando o navegador suportar.', 'Uma instalação não cria sincronização bancária ou em nuvem.'] }
    ]
  },
  {
    id: 'limitations',
    level: 'complete',
    title: 'Observações',
    intro: 'Entender as limitações evita interpretações incorretas das projeções.',
    blocks: [
      { title: 'Pontos de atenção', items: ['Rendimentos são simulações locais e não representam oferta ou garantia.', 'A moeda pode ser convertida para visualização, mas valores-base são preservados em BRL.', 'Dias úteis não incluem calendário completo de feriados.', 'Projeções usam premissas configuradas e podem divergir da realidade.', 'O sistema não substitui banco, contabilidade ou assessor financeiro.'] }
    ]
  }
];

export function getHelpTopicsForMode(topics, mode = 'complete') {
  const visibleTopics = mode === 'essential'
    ? topics.filter((topic) => topic.level === 'essential')
    : topics;
  return visibleTopics.map((topic) => ({
    ...topic,
    blocks: mode === 'essential'
      ? topic.blocks.filter((block) => block.level !== 'complete')
      : topic.blocks
  }));
}

export function filterHelpTopics(topics, query, mode = 'complete') {
  const modeTopics = getHelpTopicsForMode(topics, mode);
  const search = String(query || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  if (!search) return modeTopics;
  return modeTopics.filter((topic) => {
    const text = [
      topic.title,
      topic.intro,
      ...topic.blocks.flatMap((block) => [block.title, ...block.items])
    ].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    return text.includes(search);
  });
}
