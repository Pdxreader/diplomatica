// Spanish text for the planned bulk data license. Same keys as en.js. AI-assisted translation.
export const ES = {
  link: 'Licencia de datos masivos',
  llms: 'Licencia de datos masivos (plan de pago previsto: archivos aptos para reventa con derechos comerciales, historial y calendario de actualizaciones; aún no está a la venta)',
  title: 'Licencia de datos masivos de países',
  h1: 'Licencia de datos masivos',
  desc: (x) => `Licencia anual prevista para los datos de Diplomatica aptos para reventa: ${x.rows} datos sobre ${x.places} lugares en archivos, con derechos comerciales, historial y actualizaciones programadas.`,
  crumb: 'Licencia de datos masivos',
  lede: 'Todos los datos de Diplomatica se pueden leer, consultar y citar gratis. La licencia de datos masivos es un plan anual previsto para equipos que necesitan todo el conjunto en archivos, con derechos comerciales por escrito, historial y un calendario de actualizaciones garantizado.',
  status: '<strong>Previsto, aún no está a la venta.</strong> Los precios son rangos provisionales, no presupuestos, y los términos de la licencia todavía se están redactando. Para entrar en la lista de interesados o contarnos lo que necesita, escriba a <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>.',
  imageAlt: 'Gráfico de barras de los datos del paquete masivo previsto de Diplomatica por fuente, encabezado por la edición final del CIA World Factbook, los datos de conflictos de UCDP, los indicadores del Banco Mundial y los datos agrícolas del USDA, con una barra gris para las filas excluidas porque su licencia no permite la reventa.',
  imageCaption: 'Datos de países aptos para reventa, por fuente',
  imageCredit: 'Contado a partir de la licencia de cada dato al generar el sitio. Gráfico: Diplomatica, CC BY 4.0. Datos: cada fuente con su propia licencia, indicada abajo.',
  heroKicker: "Paquete de datos de países · previsto",
  ctaJoin: "Unirse a la lista de interesados",
  heroAlt: "Caja del paquete de datos de países de Diplomatica con un mapamundi de puntos, una franja dorada de licencia comercial y los archivos que incluye: observaciones en CSV, Parquet y JSON Lines, un archivo de cambios, calendarios laborables y un archivo de licencias.",
  heroCredit: "Diseño del paquete: Diplomatica, CC BY 4.0. Mapamundi de Natural Earth (dominio público).",
  rowsH: "Así es una fila",
  rowsP: "Un dato por fila, con claves de campo estables y el periodo, la fuente y la licencia de cada valor. Son filas reales del paquete para Japón.",
  rowsAlt: "Tabla con filas reales del paquete de datos de países previsto de Diplomatica para Japón, un dato por fila, cada uno con su clave de campo, valor, unidad, periodo, fuente y licencia.",
  rowsCaption: "Filas de muestra del paquete de datos de países: Japón",
  rowsCredit: "Generado a partir del paquete al crear el sitio. Gráfico: Diplomatica, CC BY 4.0. Datos: cada fuente con su propia licencia.",
  onPage: 'En esta página',

  statsH: 'El paquete apto para reventa hoy',
  stats: { rows: 'datos', places: 'países, territorios y océanos', fields: 'campos', sources: 'fuentes', years: 'años cubiertos' },
  statsNote: 'Contado a partir de los datos de este sitio al generarlo. Cada dato conserva su periodo, fuente, licencia y enlace.',

  whyH: 'Qué se paga',
  whyP: 'Los datos en sí son gratuitos aquí y en la instantánea abierta. La licencia cubre el trabajo que los rodea y que es difícil hacer por cuenta propia:',
  why: [
    ['Claridad comercial', 'Un paquete formado solo por fuentes cuya licencia permite la reventa, con licencia y fuente en cada fila, y términos por escrito que su equipo legal pueda aprobar.'],
    ['Historial', 'Las 36 ediciones del CIA World Factbook de 1990 a 2025, unificadas en un solo formato (en preparación), más el historial de niveles de alerta de viaje que conservamos.'],
    ['Actualizaciones con fecha', 'Archivos mensuales o semanales, un archivo de cambios que muestra qué varió desde la última entrega y un calendario de actualizaciones incluido en la licencia.'],
    ['Calendarios laborables', 'Días hábiles de más de 650 calendarios nacionales y regionales en 38 países, incluidos los días laborables de recuperación de China, para nóminas, RR. HH. y logística.'],
    ['Archivos listos para su sistema', 'CSV, JSON Lines y Parquet con claves de campo estables, una fila por dato, entregados por enlace de descarga o en su bucket en la nube.'],
  ],

  packH: 'Fuentes del paquete',
  packP: 'Solo entran los datos cuya licencia permite el uso comercial. Las filas con licencia de atribución (CC BY, las licencias de gobierno abierto del Reino Unido y Canadá y similares) conservan su texto de cita, para que pueda cumplir el requisito de crédito en su producto.',
  thSource: 'Fuente', thLicense: 'Licencia', thRows: 'Datos',
  openLabel: 'sin condiciones',
  sample: (kb) => `Descargar una muestra gratuita (CSV, ${kb} KB)`,
  sampleNote: 'Todos los datos aptos para reventa de Japón, Alemania, Brasil y Kenia, con columnas de licencia y fuente.',

  outH: 'Qué queda fuera y por qué',
  out: (x) => [
    `${x.thirdParty} cifras del Banco Mundial que este recopila de otros editores (FMI, UIT, OMS, SIPRI y agencias de la ONU) cuyas condiciones limitan la reventa. Cuando el CIA World Factbook tiene el mismo campo, su cifra de dominio público entra en su lugar.`,
    `${x.wikidata} datos de Wikidata (gobernantes actuales, pertenencia a grupos) hasta que se verifiquen por muestreo.`,
    `${x.news} datos reformulados a partir de noticias.`,
    'Precios de criptomonedas de CoinGecko, cuyas condiciones prohíben la redistribución.',
    `Fuentes que no usamos porque sus condiciones prohíben la reventa o exigen compartir igual: ${x.notCarried}.`,
  ],

  freeH: 'Lo que sigue siendo gratis',
  freeP: 'La licencia no quita nada. El sitio web, la API JSON, el servidor MCP para asistentes de IA y la instantánea abierta siguen siendo gratuitos y sin clave. Una licencia de pago añade derechos, historial y un compromiso de entrega.',

  plansH: 'Planes y precios provisionales',
  plansNote: 'Estimaciones para medir la demanda, en dólares estadounidenses al año. No son presupuestos y todavía no se puede comprar nada.',
  plans: {
    team: ['Equipo', 'Uso interno de un equipo: investigación, análisis, evaluación de modelos, paneles.'],
    company: ['Empresa', 'Uso en toda la empresa, con derecho a mostrar y redistribuir los datos dentro de su propio producto.'],
    custom: ['A medida', 'Extracciones, campos adicionales, otros formatos o calendarios de entrega según sus especificaciones.'],
  },
  perYear: 'al año',
  quote: 'Presupuesto a petición',

  whoH: 'Para quién es',
  who: [
    'Empresas de IA y de agentes que necesitan datos citados y con licencia para fundamentar y evaluar modelos',
    'Editoriales educativas y de preparación de exámenes',
    'Empresas de viajes, riesgo y seguridad',
    'Software de nóminas, RR. HH. y logística que necesita calendarios laborables',
    'Equipos de investigación y bibliotecas',
  ],

  contactH: 'Cuéntenos qué necesita',
  contact: 'Escriba a <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a> con los campos, países, años y formatos que necesita, con qué frecuencia quiere los archivos y cómo piensa usar los datos. Respondemos a todos los mensajes, y las primeras respuestas darán forma a la primera versión.',

  faqH: 'Respuestas rápidas',
  qa: (x) => [
    ['¿Qué es la licencia de datos masivos de Diplomatica?', `Una licencia anual prevista para los datos de países de Diplomatica aptos para reventa, en archivos: ${x.rows} datos sobre ${x.places} lugares de ${x.sources} fuentes, con derechos comerciales por escrito, historial y actualizaciones periódicas.`],
    ['¿Estos datos no son ya gratuitos?', 'Sí. Todos los datos siguen siendo gratuitos en el sitio web, la API, el servidor MCP y la instantánea abierta. La licencia aporta claridad comercial, historial, un calendario de actualizaciones y calendarios laborables, entregados en archivos.'],
    ['¿Se puede comprar ya?', 'Todavía no. Los precios son provisionales y los términos de la licencia se están redactando. Escríbanos para entrar en la lista de interesados.'],
    ['¿Qué formatos están previstos?', 'CSV, JSON Lines y Parquet, una fila por dato con su periodo, fuente, licencia y enlace, más un archivo de cambios en cada entrega.'],
  ],
};
