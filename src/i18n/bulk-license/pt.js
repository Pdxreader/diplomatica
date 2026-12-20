// Portuguese (Brazil) text for the planned bulk data license. Same keys as en.js. AI-assisted translation.
export const PT = {
  link: 'Licença de dados em massa',
  llms: 'Licença de dados em massa (plano pago previsto: arquivos liberados para revenda com direitos comerciais, histórico e cronograma de atualização; ainda não está à venda)',
  title: 'Licença de dados em massa sobre países',
  h1: 'Licença de dados em massa',
  desc: (x) => `Licença anual prevista para os dados da Diplomatica liberados para revenda: ${x.rows} fatos sobre ${x.places} lugares em arquivos, com direitos comerciais, histórico e atualizações programadas.`,
  crumb: 'Licença de dados em massa',
  lede: 'Todos os fatos da Diplomatica podem ser lidos, consultados e citados de graça. A licença de dados em massa é um plano anual previsto para equipes que precisam do conjunto completo em arquivos, com direitos comerciais por escrito, histórico e um cronograma de atualização garantido.',
  status: '<strong>Previsto, ainda não está à venda.</strong> Os preços abaixo são faixas provisórias, não orçamentos, e os termos da licença ainda estão sendo redigidos. Para entrar na lista de interessados ou nos contar do que precisa, escreva para <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>.',
  imageAlt: 'Gráfico de barras dos fatos do pacote de dados previsto da Diplomatica por fonte, liderado pela edição final do CIA World Factbook, dados de conflitos da UCDP, indicadores do Banco Mundial e dados agrícolas do USDA, com uma barra cinza para as linhas excluídas porque a licença não permite revenda.',
  imageCaption: 'Dados de países liberados para revenda, por fonte',
  imageCredit: 'Contado a partir da licença de cada fato quando o site é gerado. Gráfico: Diplomatica, CC BY 4.0. Dados: cada fonte com sua própria licença, listada abaixo.',
  heroKicker: "Pacote de dados de países · previsto",
  ctaJoin: "Entrar na lista de interessados",
  heroAlt: "Caixa do pacote de dados de países da Diplomatica com um mapa-múndi de pontos, uma faixa dourada de licença comercial e os arquivos incluídos: observações em CSV, Parquet e JSON Lines, um arquivo de mudanças, calendários de dias úteis e um arquivo de licenças.",
  heroCredit: "Arte do pacote: Diplomatica, CC BY 4.0. Mapa-múndi do Natural Earth (domínio público).",
  rowsH: "Como é uma linha",
  rowsP: "Um fato por linha, com chaves de campo estáveis e o período, a fonte e a licença de cada valor. Estas são linhas reais do pacote para o Japão.",
  rowsAlt: "Tabela com linhas reais do pacote de dados de países previsto da Diplomatica para o Japão, um fato por linha, cada um com chave de campo, valor, unidade, período, fonte e licença.",
  rowsCaption: "Linhas de exemplo do pacote de dados de países: Japão",
  rowsCredit: "Gerado a partir do pacote quando o site é criado. Gráfico: Diplomatica, CC BY 4.0. Dados: cada fonte com sua própria licença.",
  onPage: 'Nesta página',

  statsH: 'O pacote liberado para revenda hoje',
  stats: { rows: 'fatos', places: 'países, territórios e oceanos', fields: 'campos', sources: 'fontes', years: 'anos cobertos' },
  statsNote: 'Contado a partir dos dados deste site quando ele foi gerado. Cada fato mantém seu período, fonte, licença e link.',

  whyH: 'O que você paga',
  whyP: 'Os fatos em si são gratuitos aqui e no snapshot aberto. A licença cobre o trabalho em volta deles, difícil de fazer por conta própria:',
  why: [
    ['Clareza comercial', 'Um pacote formado só por fontes cuja licença permite revenda, com licença e fonte em cada linha, e termos por escrito que seu jurídico pode aprovar.'],
    ['Histórico', 'As 36 edições do CIA World Factbook de 1990 a 2025, padronizadas em um único formato (em preparação), mais o histórico de níveis de alerta de viagem que mantemos.'],
    ['Atualização com data marcada', 'Arquivos mensais ou semanais, um arquivo de mudanças que mostra o que mudou desde a última entrega e um cronograma de atualização previsto na licença.'],
    ['Calendários de dias úteis', 'Dias úteis de mais de 650 calendários nacionais e regionais em 38 países, incluindo os dias de trabalho compensatórios da China, para folha de pagamento, RH e logística.'],
    ['Arquivos prontos para o seu sistema', 'CSV, JSON Lines e Parquet com chaves de campo estáveis, uma linha por fato, entregues por link de download ou no seu bucket na nuvem.'],
  ],

  packH: 'Fontes do pacote',
  packP: 'Só entram fatos cuja licença permite uso comercial. Linhas sob licença de atribuição (CC BY, as licenças de governo aberto do Reino Unido e do Canadá e similares) mantêm o texto de citação, para que você cumpra a exigência de crédito no seu produto.',
  thSource: 'Fonte', thLicense: 'Licença', thRows: 'Fatos',
  openLabel: 'sem condições',
  sample: (kb) => `Baixar uma amostra gratuita (CSV, ${kb} KB)`,
  sampleNote: 'Todos os fatos liberados para revenda do Japão, Alemanha, Brasil e Quênia, com colunas de licença e fonte.',

  outH: 'O que fica de fora, e por quê',
  out: (x) => [
    `${x.thirdParty} números que o Banco Mundial compila de outros editores (FMI, UIT, OMS, SIPRI e agências da ONU) cujos termos limitam a revenda. Quando o CIA World Factbook tem o mesmo campo, o número dele, de domínio público, entra no lugar.`,
    `${x.wikidata} fatos do Wikidata (governantes atuais, participação em grupos) até serem verificados por amostragem.`,
    `${x.news} fatos reescritos a partir de notícias.`,
    'Preços de criptomoedas da CoinGecko, cujos termos proíbem a redistribuição.',
    `Fontes que não usamos porque os termos proíbem revenda ou exigem compartilhamento pela mesma licença: ${x.notCarried}.`,
  ],

  freeH: 'O que continua gratuito',
  freeP: 'A licença não tira nada. O site, a API JSON, o servidor MCP para assistentes de IA e o snapshot aberto continuam gratuitos e sem chave. Uma licença paga acrescenta direitos, histórico e um compromisso de entrega.',

  plansH: 'Planos e preços provisórios',
  plansNote: 'Estimativas para testar a demanda, em dólares americanos por ano. Não são orçamentos, e ainda não é possível comprar nada.',
  plans: {
    team: ['Equipe', 'Uso interno por uma equipe: pesquisa, análise, avaliação de modelos, painéis.'],
    company: ['Empresa', 'Uso em toda a empresa, com direito de exibir e redistribuir os dados dentro do seu próprio produto.'],
    custom: ['Sob medida', 'Extrações, campos extras, outros formatos ou cronogramas de entrega conforme sua especificação.'],
  },
  perYear: 'por ano',
  quote: 'Orçamento sob consulta',

  whoH: 'Para quem é',
  who: [
    'Empresas de IA e de agentes que precisam de fatos citados e licenciados para embasar e avaliar modelos',
    'Editoras educacionais e de preparação para provas',
    'Empresas de viagem, risco e segurança',
    'Software de folha de pagamento, RH e logística que precisa de calendários de dias úteis',
    'Equipes de pesquisa e bibliotecas',
  ],

  contactH: 'Conte o que você precisa',
  contact: 'Escreva para <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a> com os campos, países, anos e formatos de que precisa, a frequência dos arquivos e como pretende usar os dados. Respondemos a todas as mensagens, e as primeiras respostas vão moldar a primeira versão.',

  faqH: 'Respostas rápidas',
  qa: (x) => [
    ['O que é a licença de dados em massa da Diplomatica?', `Uma licença anual prevista para os dados de países da Diplomatica liberados para revenda, em arquivos: ${x.rows} fatos sobre ${x.places} lugares de ${x.sources} fontes, com direitos comerciais por escrito, histórico e atualizações regulares.`],
    ['Esses dados já não são gratuitos?', 'Sim. Todos os fatos continuam gratuitos no site, na API, no servidor MCP e no snapshot aberto. A licença traz clareza comercial, histórico, um cronograma de atualização e calendários de dias úteis, entregues em arquivos.'],
    ['Posso comprar agora?', 'Ainda não. Os preços são provisórios e os termos da licença estão sendo redigidos. Escreva para entrar na lista de interessados.'],
    ['Quais formatos estão previstos?', 'CSV, JSON Lines e Parquet, uma linha por fato com período, fonte, licença e link, mais um arquivo de mudanças em cada entrega.'],
  ],
};
