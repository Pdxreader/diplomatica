// German text for the planned bulk data license. Same keys as en.js. AI-assisted translation.
export const DE = {
  link: 'Massendaten-Lizenz',
  llms: 'Massendaten-Lizenz (geplanter Bezahltarif: weiterverkaufsfähige Dateien mit kommerziellen Rechten, Historie und festem Aktualisierungsplan; noch nicht erhältlich)',
  title: 'Massendaten-Lizenz für Länderdaten',
  h1: 'Massendaten-Lizenz',
  desc: (x) => `Geplante Jahreslizenz für die weiterverkaufsfähigen Diplomatica-Länderdaten: ${x.rows} Fakten zu ${x.places} Orten als Dateien, mit kommerziellen Rechten, Historie und festem Aktualisierungsplan.`,
  crumb: 'Massendaten-Lizenz',
  lede: 'Alle Fakten auf Diplomatica sind frei lesbar, abfragbar und zitierbar. Die Massendaten-Lizenz ist ein geplanter Jahrestarif für Teams, die den gesamten Datensatz als Dateien brauchen, mit schriftlich geregelten kommerziellen Rechten, Historie und einem zugesagten Aktualisierungsplan.',
  status: '<strong>Geplant, noch nicht erhältlich.</strong> Die Preise unten sind vorläufige Spannen, keine Angebote, und die Lizenzbedingungen werden noch ausgearbeitet. Wenn Sie auf die Interessentenliste möchten oder uns Ihren Bedarf schildern wollen, schreiben Sie an <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>.',
  imageAlt: 'Balkendiagramm der Fakten im geplanten Diplomatica-Datenpaket nach Quelle, angeführt von der letzten Ausgabe des CIA World Factbook, UCDP-Konfliktdaten, Weltbank-Indikatoren und USDA-Agrardaten, mit einem grauen Balken für Zeilen, die fehlen, weil ihre Lizenz keinen Weiterverkauf erlaubt.',
  imageCaption: 'Weiterverkaufsfähige Länderdaten nach Quelle',
  imageCredit: 'Beim Erstellen der Website aus der Lizenz jedes Fakts gezählt. Diagramm: Diplomatica, CC BY 4.0. Daten: jede Quelle unter ihrer eigenen Lizenz, unten aufgeführt.',
  heroKicker: "Länderdaten-Paket · geplant",
  ctaJoin: "Auf die Interessentenliste",
  heroAlt: "Produktbox des Diplomatica-Länderdaten-Pakets mit einer Weltkarte aus Punkten, einem goldenen Band für die kommerzielle Lizenz und den mitgelieferten Dateien: Beobachtungen als CSV, Parquet und JSON Lines, eine Änderungsdatei, Arbeitstagekalender und eine Lizenzdatei.",
  heroCredit: "Paketgestaltung: Diplomatica, CC BY 4.0. Weltkarte von Natural Earth (gemeinfrei).",
  rowsH: "So sieht eine Zeile aus",
  rowsP: "Ein Fakt pro Zeile, mit stabilen Feldschlüsseln sowie Zeitraum, Quelle und Lizenz jedes Werts. Das sind echte Zeilen aus dem Paket für Japan.",
  rowsAlt: "Tabelle mit echten Zeilen aus dem geplanten Diplomatica-Länderdaten-Paket für Japan, ein Fakt pro Zeile, jeweils mit Feldschlüssel, Wert, Einheit, Zeitraum, Quelle und Lizenz.",
  rowsCaption: "Beispielzeilen aus dem Länderdaten-Paket: Japan",
  rowsCredit: "Beim Erstellen der Website aus dem Paket erzeugt. Grafik: Diplomatica, CC BY 4.0. Daten: jede Quelle unter ihrer eigenen Lizenz.",
  onPage: 'Auf dieser Seite',

  statsH: 'Das weiterverkaufsfähige Paket heute',
  stats: { rows: 'Fakten', places: 'Länder, Gebiete und Ozeane', fields: 'Felder', sources: 'Quellen', years: 'abgedeckte Jahre' },
  statsNote: 'Beim Erstellen der Website aus ihren Daten gezählt. Jeder Fakt behält Zeitraum, Quelle, Lizenz und Link.',

  whyH: 'Wofür Sie bezahlen',
  whyP: 'Die Fakten selbst sind hier und im offenen Snapshot kostenlos. Die Lizenz bezahlt die Arbeit drumherum, die man schwer selbst leisten kann:',
  why: [
    ['Kommerzielle Klarheit', 'Ein Paket nur aus Quellen, deren Lizenz den Weiterverkauf erlaubt, mit Lizenz und Quelle in jeder Zeile und schriftlichen Bedingungen, die Ihre Rechtsabteilung freigeben kann.'],
    ['Historie', 'Alle 36 Ausgaben des CIA World Factbook von 1990 bis 2025 in einem einheitlichen Format (in Vorbereitung), dazu die Historie der Reisewarnstufen, die wir führen.'],
    ['Planbare Aktualität', 'Monatliche oder wöchentliche Dateien, eine Änderungsdatei mit allem, was sich seit der letzten Lieferung bewegt hat, und ein Aktualisierungsplan im Lizenzvertrag.'],
    ['Arbeitstagekalender', 'Arbeitstage für über 650 nationale und regionale Kalender in 38 Ländern, einschließlich der chinesischen Nachholarbeitstage, für Lohnabrechnung, Personalwesen und Logistik.'],
    ['Dateien, die in Ihr System passen', 'CSV, JSON Lines und Parquet mit stabilen Feldschlüsseln, eine Zeile pro Fakt, geliefert per Download-Link oder in Ihren Cloud-Bucket.'],
  ],

  packH: 'Quellen im Paket',
  packP: 'Nur Fakten, deren Lizenz kommerzielle Nutzung erlaubt, kommen hinein. Zeilen unter einer Namensnennungslizenz (CC BY, die britische und kanadische Open Government Licence und ähnliche) behalten ihren Zitiertext, damit Sie die Quellenangabe in Ihrem Produkt erfüllen können.',
  thSource: 'Quelle', thLicense: 'Lizenz', thRows: 'Fakten',
  openLabel: 'ohne Bedingungen',
  sample: (kb) => `Kostenlose Probe herunterladen (CSV, ${kb} KB)`,
  sampleNote: 'Alle weiterverkaufsfähigen Fakten zu Japan, Deutschland, Brasilien und Kenia, mit Lizenz- und Quellenspalten.',

  outH: 'Was fehlt, und warum',
  out: (x) => [
    `${x.thirdParty} Weltbank-Zahlen, die die Bank von anderen Herausgebern übernimmt (IWF, ITU, WHO, SIPRI und UN-Organisationen), deren eigene Bedingungen den Weiterverkauf einschränken. Wo das CIA World Factbook dasselbe Feld hat, steht stattdessen dessen gemeinfreie Zahl im Paket.`,
    `${x.wikidata} Fakten aus Wikidata (amtierende Staats- und Regierungschefs, Mitgliedschaften), bis sie stichprobenartig geprüft sind.`,
    `${x.news} aus Nachrichtenberichten wiedergegebene Fakten.`,
    'Kryptowährungskurse von CoinGecko, deren Bedingungen die Weitergabe verbieten.',
    `Quellen, die wir gar nicht führen, weil ihre Bedingungen den Weiterverkauf verbieten oder Weitergabe unter gleichen Bedingungen verlangen: ${x.notCarried}.`,
  ],

  freeH: 'Was kostenlos bleibt',
  freeP: 'Die Lizenz nimmt nichts weg. Website, JSON-API, MCP-Server für KI-Assistenten und offener Snapshot bleiben kostenlos und ohne Schlüssel. Eine bezahlte Lizenz bringt zusätzlich Rechte, Historie und eine Lieferzusage.',

  plansH: 'Tarife und vorläufige Preise',
  plansNote: 'Schätzungen zum Testen der Nachfrage, in US-Dollar pro Jahr. Keine Angebote, und noch kann nichts gekauft werden.',
  plans: {
    team: ['Team', 'Interne Nutzung durch ein Team: Forschung, Analyse, Modellbewertung, Dashboards.'],
    company: ['Unternehmen', 'Nutzung im ganzen Unternehmen, mit dem Recht, die Daten im eigenen Produkt anzuzeigen und weiterzugeben.'],
    custom: ['Individuell', 'Auszüge, zusätzliche Felder, andere Formate oder Lieferpläne nach Ihren Vorgaben.'],
  },
  perYear: 'pro Jahr',
  quote: 'Angebot auf Anfrage',

  whoH: 'Für wen',
  who: [
    'KI- und Agentenfirmen, die zitierte, lizenzierte Fakten für Grounding und Evaluierung brauchen',
    'Bildungs- und Prüfungsvorbereitungsverlage',
    'Reise-, Risiko- und Sicherheitsunternehmen',
    'Software für Lohnabrechnung, Personalwesen und Logistik, die Arbeitstagekalender braucht',
    'Forschungsteams und Bibliotheken',
  ],

  contactH: 'Sagen Sie uns, was Sie brauchen',
  contact: 'Schreiben Sie an <a href="mailto:{email}?subject=Bulk%20data%20license">{email}</a>, welche Felder, Länder, Jahre und Formate Sie brauchen, wie oft Sie Dateien möchten und wofür Sie die Daten nutzen wollen. Wir beantworten jede Nachricht, und frühe Rückmeldungen prägen die erste Version.',

  faqH: 'Kurze Antworten',
  qa: (x) => [
    ['Was ist die Diplomatica-Massendaten-Lizenz?', `Eine geplante Jahreslizenz für die weiterverkaufsfähigen Diplomatica-Länderdaten als Dateien: ${x.rows} Fakten zu ${x.places} Orten aus ${x.sources} Quellen, mit schriftlichen kommerziellen Rechten, Historie und regelmäßigen Aktualisierungen.`],
    ['Sind diese Daten nicht schon kostenlos?', 'Ja. Alle Fakten bleiben auf der Website, in der API, im MCP-Server und im offenen Snapshot kostenlos. Die Lizenz bietet kommerzielle Klarheit, Historie, einen Aktualisierungsplan und Arbeitstagekalender, geliefert als Dateien.'],
    ['Kann ich sie jetzt kaufen?', 'Noch nicht. Die Preise sind vorläufig, und die Lizenzbedingungen werden ausgearbeitet. Schreiben Sie uns, um auf die Interessentenliste zu kommen.'],
    ['Welche Formate sind geplant?', 'CSV, JSON Lines und Parquet, eine Zeile pro Fakt mit Zeitraum, Quelle, Lizenz und Link, dazu bei jeder Lieferung eine Änderungsdatei.'],
  ],
};
