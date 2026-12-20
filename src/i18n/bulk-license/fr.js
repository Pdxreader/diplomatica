// French text for the planned bulk data license. Same keys as en.js. AI-assisted translation.
export const FR = {
  link: 'Licence de données en masse',
  llms: 'Licence de données en masse (offre payante prévue : fichiers revendables avec droits commerciaux, historique et calendrier de mise à jour ; pas encore en vente)',
  title: 'Licence de données en masse sur les pays',
  h1: 'Licence de données en masse',
  desc: (x) => `Licence annuelle prévue pour les données Diplomatica revendables : ${x.rows} faits sur ${x.places} lieux en fichiers, avec droits commerciaux, historique et mises à jour planifiées.`,
  crumb: 'Licence de données en masse',
  lede: 'Toutes les données de Diplomatica sont libres de lecture, d’interrogation et de citation. La licence de données en masse est une offre annuelle prévue pour les équipes qui ont besoin de tout le jeu de données en fichiers, avec des droits commerciaux écrits, l’historique et un calendrier de mise à jour garanti.',
  status: '<strong>Prévue, pas encore en vente.</strong> Les prix ci-dessous sont des fourchettes provisoires, pas des devis, et les conditions de la licence sont en cours de rédaction. Pour rejoindre la liste d’attente ou nous dire ce dont vous avez besoin, écrivez à <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>.',
  imageAlt: 'Diagramme en barres des faits du paquet de données prévu par Diplomatica, par source : en tête l’édition finale du CIA World Factbook, les données de conflits UCDP, les indicateurs de la Banque mondiale et les données agricoles de l’USDA, avec une barre grise pour les lignes exclues parce que leur licence n’autorise pas la revente.',
  imageCaption: 'Données pays revendables, par source',
  imageCredit: 'Compté à partir de la licence de chaque fait lors de la génération du site. Graphique : Diplomatica, CC BY 4.0. Données : chaque source sous sa propre licence, indiquée ci-dessous.',
  heroKicker: "Paquet de données pays · prévu",
  ctaJoin: "Rejoindre la liste d’attente",
  heroAlt: "Boîte du paquet de données pays de Diplomatica avec une carte du monde en points, un bandeau doré de licence commerciale et les fichiers livrés : observations en CSV, Parquet et JSON Lines, un fichier des changements, des calendriers des jours ouvrés et un fichier de licences.",
  heroCredit: "Visuel du paquet : Diplomatica, CC BY 4.0. Carte du monde de Natural Earth (domaine public).",
  rowsH: "À quoi ressemble une ligne",
  rowsP: "Un fait par ligne, avec des clés de champ stables et la période, la source et la licence de chaque valeur. Ce sont de vraies lignes du paquet pour le Japon.",
  rowsAlt: "Tableau de vraies lignes du paquet de données pays prévu par Diplomatica pour le Japon, un fait par ligne, chacun avec sa clé de champ, sa valeur, son unité, sa période, sa source et sa licence.",
  rowsCaption: "Lignes d’exemple du paquet de données pays : Japon",
  rowsCredit: "Généré à partir du paquet lors de la création du site. Graphique : Diplomatica, CC BY 4.0. Données : chaque source sous sa propre licence.",
  onPage: 'Sur cette page',

  statsH: 'Le paquet revendable aujourd’hui',
  stats: { rows: 'faits', places: 'pays, territoires et océans', fields: 'champs', sources: 'sources', years: 'années couvertes' },
  statsNote: 'Compté à partir des données de ce site lors de sa génération. Chaque fait garde sa période, sa source, sa licence et son lien.',

  whyH: 'Ce que vous payez',
  whyP: 'Les faits eux-mêmes sont gratuits ici et dans l’instantané ouvert. La licence rémunère le travail autour, difficile à refaire soi-même :',
  why: [
    ['Clarté commerciale', 'Un paquet composé uniquement de sources dont la licence autorise la revente, une licence et une source sur chaque ligne, et des conditions écrites que vos juristes peuvent valider.'],
    ['Historique', 'Les 36 éditions du CIA World Factbook de 1990 à 2025, harmonisées dans un seul format (en préparation), ainsi que l’historique des niveaux de conseils aux voyageurs que nous conservons.'],
    ['Une fraîcheur planifiable', 'Des fichiers mensuels ou hebdomadaires, un fichier des changements depuis la dernière livraison et un calendrier de mise à jour inscrit dans la licence.'],
    ['Calendriers des jours ouvrés', 'Les jours ouvrés de plus de 650 calendriers nationaux et régionaux dans 38 pays, y compris les jours de travail de compensation en Chine, pour la paie, les RH et la logistique.'],
    ['Des fichiers prêts à l’emploi', 'CSV, JSON Lines et Parquet avec des clés de champ stables, une ligne par fait, livrés par lien de téléchargement ou dans votre bucket cloud.'],
  ],

  packH: 'Sources du paquet',
  packP: 'Seuls les faits dont la licence autorise l’usage commercial y figurent. Les lignes sous licence d’attribution (CC BY, licences de gouvernement ouvert du Royaume-Uni et du Canada, etc.) gardent leur texte de citation, pour que vous puissiez créditer la source dans votre produit.',
  thSource: 'Source', thLicense: 'Licence', thRows: 'Faits',
  openLabel: 'sans condition',
  sample: (kb) => `Télécharger un échantillon gratuit (CSV, ${kb} Ko)`,
  sampleNote: 'Tous les faits revendables pour le Japon, l’Allemagne, le Brésil et le Kenya, avec colonnes de licence et de source.',

  outH: 'Ce qui est exclu, et pourquoi',
  out: (x) => [
    `${x.thirdParty} chiffres que la Banque mondiale compile auprès d’autres éditeurs (FMI, UIT, OMS, SIPRI et agences de l’ONU) dont les conditions limitent la revente. Quand le CIA World Factbook a le même champ, son chiffre du domaine public figure à la place.`,
    `${x.wikidata} faits issus de Wikidata (dirigeants actuels, appartenance à des groupes), en attendant une vérification par sondage.`,
    `${x.news} faits reformulés à partir d’articles de presse.`,
    'Les cours des cryptomonnaies de CoinGecko, dont les conditions interdisent la redistribution.',
    `Les sources que nous n’utilisons pas du tout parce que leurs conditions interdisent la revente ou imposent le partage à l’identique : ${x.notCarried}.`,
  ],

  freeH: 'Ce qui reste gratuit',
  freeP: 'La licence ne retire rien. Le site, l’API JSON, le serveur MCP pour assistants IA et l’instantané ouvert restent gratuits, sans clé. Une licence payante ajoute des droits, l’historique et un engagement de livraison.',

  plansH: 'Offres et prix provisoires',
  plansNote: 'Estimations pour tester la demande, en dollars américains par an. Ce ne sont pas des devis, et rien n’est encore en vente.',
  plans: {
    team: ['Équipe', 'Usage interne par une équipe : recherche, analyse, évaluation de modèles, tableaux de bord.'],
    company: ['Entreprise', 'Usage dans toute l’entreprise, avec le droit d’afficher et de redistribuer les données dans votre propre produit.'],
    custom: ['Sur mesure', 'Extraits, champs supplémentaires, autres formats ou calendriers de livraison selon votre cahier des charges.'],
  },
  perYear: 'par an',
  quote: 'Devis sur demande',

  whoH: 'Pour qui',
  who: [
    'Les entreprises d’IA et d’agents qui ont besoin de faits cités et sous licence pour l’ancrage et l’évaluation',
    'Les éditeurs scolaires et de préparation aux examens',
    'Les entreprises de voyage, de gestion des risques et de sécurité',
    'Les logiciels de paie, de RH et de logistique qui ont besoin de calendriers des jours ouvrés',
    'Les équipes de recherche et les bibliothèques',
  ],

  contactH: 'Dites-nous ce dont vous avez besoin',
  contact: 'Écrivez à <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a> en précisant les champs, pays, années et formats souhaités, la fréquence des fichiers et l’usage prévu des données. Nous répondons à chaque message, et les premières réponses orienteront la première version.',

  faqH: 'Réponses rapides',
  qa: (x) => [
    ['Qu’est-ce que la licence de données en masse de Diplomatica ?', `Une licence annuelle prévue pour les données pays revendables de Diplomatica, en fichiers : ${x.rows} faits sur ${x.places} lieux issus de ${x.sources} sources, avec des droits commerciaux écrits, l’historique et des mises à jour régulières.`],
    ['Ces données ne sont-elles pas déjà gratuites ?', 'Si. Tous les faits restent gratuits sur le site, l’API, le serveur MCP et l’instantané ouvert. La licence apporte la clarté commerciale, l’historique, un calendrier de mise à jour et les calendriers des jours ouvrés, livrés en fichiers.'],
    ['Peut-on l’acheter maintenant ?', 'Pas encore. Les prix sont provisoires et les conditions de la licence sont en cours de rédaction. Écrivez-nous pour rejoindre la liste d’attente.'],
    ['Quels formats sont prévus ?', 'CSV, JSON Lines et Parquet, une ligne par fait avec sa période, sa source, sa licence et son lien, plus un fichier des changements à chaque livraison.'],
  ],
};
