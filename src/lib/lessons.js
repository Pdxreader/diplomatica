// Free classroom lessons (/teach/). Lesson text is written here; every figure in an
// answer key is read from the current_value view at build time, so it carries its
// source, period and license like any other fact on the site.
//
// A lesson's `table` lists the countries (rows) and fields (columns) that students
// look up. The worksheet prints it with blanks; the answer key fills it in with
// cited values. Column kinds:
//   { key }                 a field's current value
//   { key, rank: true }     that value plus its world rank among sovereign states
//   { group: 'nato' }       membership of an alliance or group (government.group_memberships)
import { getEntity, getField, getSources, getLicenses, getGroups, groupMembers, currentValue, formatNum, rankOf } from './data.js';

export const LESSON_LICENSE = { id: 'cc-by-4.0', name: 'Creative Commons Attribution 4.0 International (CC BY 4.0)', url: 'https://creativecommons.org/licenses/by/4.0/' };
export const LESSONS_DATE = '2026-12-09';

export const LEVELS = [
  {
    id: 'elementary', label: 'Elementary school', short: 'Elementary', grades: 'Grades 3 to 5', ages: 'Ages 8 to 11',
    uk: 'Key Stage 2 (years 3 to 6)', ib: 'Primary Years Programme (PYP)',
    blurb: 'Maps, flags, capitals and simple comparisons. No conflict or military content.',
    // Teacher feedback (Dec 2026): younger writers need more room. Worksheets give
    // elementary 1.75x and middle 1.5x the written lines, with wider line spacing (teach.css).
    lineScale: 1.75,
  },
  {
    id: 'middle', label: 'Middle school', short: 'Middle', grades: 'Grades 6 to 8', ages: 'Ages 11 to 14',
    uk: 'Key Stage 3', ib: 'Middle Years Programme (MYP)',
    blurb: 'Reading rankings and maps, comparing countries with evidence, and how countries work together.',
    lineScale: 1.5,
  },
  {
    id: 'high', label: 'High school', short: 'High', grades: 'Grades 9 to 12', ages: 'Ages 14 to 18',
    uk: 'Key Stage 4, GCSE and A level', ib: 'MYP years 4 to 5 and the Diploma Programme (DP)',
    blurb: 'Economic and population indicators, defence policy, and reading conflict data critically.',
    lineScale: 1,
  },
];

const C3 = 'C3 Framework for Social Studies State Standards';

export const LESSONS = [
  // ---------------------------------------------------------------- Elementary
  {
    slug: 'flags-and-what-they-mean',
    level: 'elementary',
    title: 'Flags and what they mean',
    question: 'What can a flag tell us about a country?',
    minutes: 45,
    summary: 'Students look closely at six flags, guess what the colours and shapes stand for, check their guesses on Diplomatica country pages, and then design a flag for their class.',
    objectives: [
      'Describe the colours, shapes and symbols on a flag.',
      'Explain that flag colours and symbols often stand for ideas, land or history.',
      'Use a reference website to check a guess.',
    ],
    c3: [
      ['D2.Geo.2.3-5', 'Use maps, photographs and other representations to explain relationships between places and their characteristics.'],
      ['D1.5.3-5', 'Determine the kinds of sources that will be helpful in answering a question.'],
      ['D4.2.3-5', 'Construct explanations using reasoning, examples and details.'],
    ],
    uk: 'KS2 geography: locate the world\'s countries and describe their key human features; KS2 art and design: use colour, pattern and shape.',
    ib: 'PYP transdisciplinary theme "How we express ourselves".',
    pages: [
      ['/country/japan/', 'Japan'], ['/country/kenya/', 'Kenya'], ['/country/brazil/', 'Brazil'],
      ['/country/canada/', 'Canada'], ['/country/india/', 'India'], ['/country/nepal/', 'Nepal'],
    ],
    vocabulary: [
      ['flag', 'a piece of cloth with colours and pictures that stands for a country or group'],
      ['symbol', 'a picture or shape that stands for an idea'],
      ['national', 'belonging to a whole country'],
    ],
    steps: [
      ['Hook', 5, 'Show the flag of your own country. Ask: what colours and shapes do you see? Why might a country choose them?'],
      ['Look closely', 10, 'Students work in pairs on part 1 of the worksheet. For each flag they write the colours they see and one guess about what a colour or symbol means.'],
      ['Check with a source', 15, 'Pairs open the country page for each flag on diplomatica.io (or the teacher projects it) and read the "Flag" section under Government. They tick guesses that were right and write one thing they learned.'],
      ['Design', 10, 'Each student designs a flag for the class or school in part 2 and writes what each colour or symbol stands for.'],
      ['Share', 5, 'Three or four students show their flag and explain one symbol.'],
    ],
    worksheet: [
      { flags: ['japan', 'kenya', 'brazil', 'canada', 'india', 'nepal'], prompt: 'Colours I see / My guess about what it means' },
      { q: 'Which flag is not a rectangle? Why do you think it is a different shape?', lines: 2 },
      { q: 'Design a flag for our class. Draw it in the box, then write what each colour or symbol means.', box: true, lines: 3 },
    ],
    table: { rows: ['japan', 'kenya', 'brazil', 'canada', 'india', 'nepal'], cols: [{ key: 'government.flag', label: 'What the flag shows and means', meaning: true }, { key: 'government.national_symbol_s', label: 'National symbols' }] },
    answers: [
      'Answers vary. Accept any colour list that matches the flag and any reasonable guess. The table above gives each country\'s own explanation.',
      'Nepal. Its flag is two stacked triangles (pennants). The country page explains that they first stood for the Himalaya mountains and today stand for the country\'s two main religions, Hinduism and Buddhism.',
      'Answers vary. Look for a clear link between each symbol and an idea, for example "green because our school has a big field".',
    ],
    extension: 'Ask families which flags they have seen at home, in sport or on food packaging, and add them to a class flag wall with each country\'s capital.',
    assess: 'Exit ticket: "One colour on the ___ flag stands for ___."',
  },
  {
    slug: 'capitals-and-continents',
    level: 'elementary',
    title: 'Capitals and continents',
    question: 'Where in the world is it, and what is its capital?',
    minutes: 45,
    summary: 'Students use the locator map and facts on Diplomatica country pages to find six countries on a world map, name their capital cities, and describe where each one is.',
    objectives: [
      'Find a country on a world map and name its continent.',
      'Name the capital city of six countries.',
      'Describe a country\'s location using neighbours and oceans.',
    ],
    c3: [
      ['D2.Geo.1.3-5', 'Construct maps and other graphic representations of both familiar and unfamiliar places.'],
      ['D2.Geo.3.3-5', 'Use maps of different scales to describe the locations of cultural and environmental characteristics.'],
      ['D2.Geo.2.3-5', 'Use maps and other representations to explain relationships between the locations of places.'],
    ],
    uk: 'KS2 geography: locate the world\'s countries using maps, atlases and globes, building on the continents and oceans learned earlier.',
    ib: 'PYP transdisciplinary theme "Where we are in place and time".',
    pages: [
      ['/country/egypt/', 'Egypt'], ['/country/australia/', 'Australia'], ['/country/peru/', 'Peru'],
      ['/country/france/', 'France'], ['/country/china/', 'China'], ['/country/mexico/', 'Mexico'],
    ],
    vocabulary: [
      ['continent', 'one of the seven very large areas of land on Earth'],
      ['capital', 'the city where a country\'s government meets'],
      ['border', 'the line where one country ends and another begins'],
    ],
    steps: [
      ['Warm up', 5, 'Quick quiz: students name and point to the seven continents and five oceans on a world map.'],
      ['Model', 5, 'Project the Egypt page on diplomatica.io. Show the small locator map at the top, then find "Capital" and "Location" in the facts. Fill in the first row of the table together.'],
      ['Explore', 20, 'In pairs, students complete the table for the other five countries, then colour each country on the blank world map in part 2.'],
      ['Check', 10, 'Go through the answers as a class. Ask: which two countries are on the same continent? (None in this set; each is on a different one.)'],
      ['Reflect', 5, 'Students answer the last question on their own.'],
    ],
    worksheet: [
      { table: true, extra: ['Continent'] },
      { q: 'Colour each of the six countries on a world map. Label the oceans next to them.', box: true },
      { q: 'If you could visit one of these capital cities, which one would you choose and why?', lines: 2 },
    ],
    table: { rows: ['egypt', 'australia', 'peru', 'france', 'china', 'mexico'], cols: [{ key: 'government.capital', label: 'Capital' }, { key: 'geography.location', label: 'Where it is' }] },
    answers: [
      'Continents: Egypt, Africa; Australia, Australia (Oceania); Peru, South America; France, Europe; China, Asia; Mexico, North America.',
      'Check that each country is coloured in the right place. Oceans: Egypt, Mediterranean Sea and Red Sea; Australia, Indian and South Pacific Oceans; Peru and Mexico, Pacific Ocean (Mexico also the Caribbean Sea and the Gulf of Mexico, which the US government calls the Gulf of America); France, Atlantic Ocean and Mediterranean Sea; China, the seas of the Pacific.',
      'Answers vary. Look for a reason linked to the place.',
    ],
    extension: 'Add your own country and a country where a classmate or family member has lived.',
    assess: 'Give students a blank world map and three country names. They mark the country and write the capital.',
  },
  {
    slug: 'big-and-small-countries',
    level: 'elementary',
    title: 'Big and small countries',
    question: 'Does a big country always have lots of people?',
    minutes: 50,
    summary: 'Students compare the land area and population of six countries, put them in order, and discover that the biggest countries by land are not always the ones with the most people.',
    objectives: [
      'Read and compare large numbers.',
      'Order countries by area and by population.',
      'Explain that land size and number of people are different measures.',
    ],
    c3: [
      ['D2.Geo.2.3-5', 'Use maps and other representations to explain relationships between places and their environmental characteristics.'],
      ['D2.Geo.6.3-5', 'Describe how environmental and cultural characteristics influence population distribution.'],
      ['D3.1.3-5', 'Gather relevant information from multiple sources.'],
    ],
    uk: 'KS2 geography: human geography including types of settlement; KS2 maths: read and compare numbers up to 10,000,000.',
    ib: 'PYP transdisciplinary theme "Sharing the planet"; PYP mathematics: number.',
    pages: [
      ['/rank/geography.area/', 'Countries ranked by area'], ['/rank/people.population/', 'Countries ranked by population'],
      ['/country/russia/', 'Russia'], ['/country/canada/', 'Canada'], ['/country/india/', 'India'], ['/country/monaco/', 'Monaco'],
    ],
    vocabulary: [
      ['area', 'how much land a country covers, measured in square kilometres (sq km)'],
      ['population', 'the number of people who live in a place'],
      ['rank', 'a place in a list from biggest to smallest'],
    ],
    steps: [
      ['Predict', 5, 'Show the six country names. Students guess which is biggest by land and which has the most people, and write their guesses in part 1.'],
      ['Look it up', 20, 'Pairs open each country page on diplomatica.io and copy the area and population into the table. Stronger readers can use the ranking pages instead.'],
      ['Order', 10, 'Students cut out or rewrite the six names in order of area, then in order of population, in part 3.'],
      ['Discuss', 10, 'Why does Canada have far more land than India but far fewer people? Prompt with the climate and land: much of northern Canada is very cold.'],
      ['Wrap up', 5, 'Students complete the sentence in the last question.'],
    ],
    worksheet: [
      { q: 'Before you look anything up, guess: which country is the biggest by land? Which country has the most people?', lines: 2 },
      { table: true },
      { q: 'Write the six countries in order of area, biggest first. Then write them in order of population, most people first.', lines: 4 },
      { q: 'Finish the sentence: A big country does not always have lots of people because ...', lines: 2 },
    ],
    table: { rows: ['russia', 'canada', 'china', 'india', 'japan', 'monaco'], cols: [{ key: 'geography.area', label: 'Area' }, { key: 'people.population', label: 'Population' }] },
    answers: [
      'Guesses vary; there is no wrong guess.',
      null,
      'By area: Russia, Canada, China, India, Japan, Monaco. By population: India, China, Russia, Japan, Canada, Monaco.',
      'For example: some big countries have lots of land where it is too cold, too dry or too mountainous for many people to live.',
    ],
    extension: 'Find your own country on both ranking pages and add it to the lists.',
    assess: 'Students write one true sentence comparing two of the countries, using a number from the table.',
  },
  {
    slug: 'country-fact-card',
    level: 'elementary',
    title: 'Make a country fact card',
    question: 'What makes each country special?',
    minutes: 60,
    summary: 'Each student researches one country on Diplomatica and makes a fact card with its capital, population, languages, a national holiday and a national symbol. Cards go on a class world map.',
    objectives: [
      'Find five facts about a country on a reference website.',
      'Write where each fact came from.',
      'Share what makes a country special with classmates.',
    ],
    c3: [
      ['D2.Geo.10.3-5', 'Explain why environmental characteristics vary among different world regions.'],
      ['D3.1.3-5', 'Gather relevant information from multiple sources.'],
      ['D4.2.3-5', 'Construct explanations using reasoning, examples and details with relevant information and data.'],
    ],
    uk: 'KS2 geography: understand geographical similarities and differences through the study of human geography; KS2 English: retrieve and record information from non-fiction.',
    ib: 'PYP transdisciplinary themes "Who we are" and "Where we are in place and time"; approaches to learning: research skills.',
    pages: [['/countries/', 'All countries'], ['/holidays/', 'Public holidays by country'], ['/country/kenya/', 'Example: Kenya']],
    vocabulary: [
      ['source', 'where a fact comes from'],
      ['official language', 'a language a government uses for laws and public business'],
      ['national holiday', 'a day when a whole country celebrates'],
    ],
    steps: [
      ['Model', 10, 'Project the Kenya page. Show how to find each fact on the card and point out the small source line under each fact. Explain: good researchers always write down where a fact came from.'],
      ['Choose', 5, 'Each student chooses or is given a country from the countries list.'],
      ['Research', 25, 'Students fill in the fact card in part 1, including the source for each fact.'],
      ['Decorate', 10, 'Students draw the flag and one picture that shows the country\'s land or climate.'],
      ['Gallery walk', 10, 'Pin the cards around a world map. Students find one country with the same national symbol or language as theirs.'],
    ],
    worksheet: [
      { card: ['Country', 'Capital city', 'Population', 'Languages people speak', 'A national holiday', 'A national symbol', 'What the weather is like (climate)'], q: 'My country fact card. Write the fact, then the source.' },
      { q: 'Draw the flag here.', box: true },
      { q: 'One thing that surprised me about this country:', lines: 2 },
    ],
    table: { rows: ['kenya', 'mexico', 'japan'], cols: [{ key: 'government.capital', label: 'Capital' }, { key: 'people.population', label: 'Population' }, { key: 'people.languages', label: 'Languages' }, { key: 'government.national_holiday', label: 'National holiday' }, { key: 'government.national_symbol_s', label: 'National symbols' }, { key: 'geography.climate', label: 'Climate' }] },
    answersIntro: 'Example cards for three countries, for checking the model and for students who need support.',
    answers: [
      'Check that each fact matches the country page and that each has a source written next to it (for example "World Bank, 2025" or "CIA World Factbook").',
      'Check that the flag matches the country page.',
      'Answers vary.',
    ],
    extension: 'Students write a short "welcome to my country" postcard using three facts from their card.',
    assess: 'Check that each card has five correct facts and five sources.',
  },

  // ---------------------------------------------------------------- Middle
  {
    slug: 'reading-a-ranking',
    level: 'middle',
    title: 'Reading a ranking: where do people live?',
    question: 'Which countries are the most crowded, and why?',
    minutes: 50,
    summary: 'Students read population, area and population density rankings, work out why the order changes from one ranking to the next, and explain the pattern with what they know about land and climate.',
    objectives: [
      'Read a ranked list and a world map shaded by value.',
      'Explain population density and calculate it.',
      'Use geographic reasons to explain why density differs.',
    ],
    c3: [
      ['D2.Geo.3.6-8', 'Use paper-based and electronic mapping and graphing techniques to represent and analyze spatial patterns.'],
      ['D2.Geo.8.6-8', 'Analyze how relationships between humans and environments extend or contract spatial patterns of settlement.'],
      ['D3.1.6-8', 'Gather relevant information from multiple sources, using their origin, authority and context to guide the selection.'],
    ],
    uk: 'KS3 geography: human geography, population and urbanisation; use GIS to view, analyse and interpret places and data.',
    ib: 'MYP Individuals and societies, key concept "Time, place and space"; related concept "Scale".',
    pages: [
      ['/rank/people.population/', 'Population ranking'], ['/rank/geography.area/', 'Area ranking'],
      ['/rank/derived.population_density/', 'Population density ranking'], ['/compare/', 'Compare two countries'],
    ],
    vocabulary: [
      ['population density', 'the number of people per square kilometre of land (population divided by area)'],
      ['rank', 'position in an ordered list, where 1 is the highest value'],
      ['urban', 'living in towns and cities'],
    ],
    steps: [
      ['Hook', 5, 'Ask: is India or Australia more crowded? How could we prove it?'],
      ['Read the rankings', 15, 'Students complete the table using the population, area and density ranking pages. Point out the year and source shown beside each figure.'],
      ['Calculate', 10, 'Students check one density figure themselves: population divided by area. Small differences come from rounding and from different years.'],
      ['Explain', 15, 'Using the density map, pairs write a reason for one very crowded and one very empty country (climate, deserts, mountains, cities, islands).'],
      ['Exit ticket', 5, 'Students answer the last question.'],
    ],
    worksheet: [
      { table: true },
      { q: 'Choose one country. Divide its population by its area. Does your answer match the density on the site? Why might it be a little different?', lines: 3 },
      { q: 'Singapore and Bangladesh are both very crowded, but for different reasons. Use the country pages to explain each.', lines: 4 },
      { q: 'Look at the density map. Name one large area of the world where few people live, and give a reason.', lines: 3 },
      { q: 'Why is it useful that each figure shows its year and source?', lines: 2 },
    ],
    table: { rows: ['china', 'india', 'united-states', 'bangladesh', 'singapore', 'australia'], cols: [{ key: 'people.population', label: 'Population', rank: true }, { key: 'geography.area', label: 'Area', rank: true }, { key: 'derived.population_density', label: 'People per sq km', rank: true }] },
    answers: [
      null,
      'The answer should be close to the density on the site. Differences come from rounding and because the site divides by land area of the same period, not always total area.',
      'Singapore is a small island city-state: almost everyone lives in one city. Bangladesh is a large, fertile river delta where many people farm and live in cities such as Dhaka.',
      'For example: the Sahara (hot desert), Siberia or northern Canada (very cold), central Australia (dry desert), the Amazon (dense rainforest).',
      'Numbers change over time and different sources measure in different ways, so the year and source let a reader check the figure and compare like with like.',
    ],
    extension: 'Students make a choropleth map by hand of one region, shading each country by density.',
    assess: 'A short paragraph: "The most crowded country in the table is ___ because ___. Evidence: ___ (source, year)."',
  },
  {
    slug: 'young-country-old-country',
    level: 'middle',
    title: 'Young country, old country',
    question: 'Why are some countries young and others old?',
    minutes: 55,
    summary: 'Students compare Japan and Nigeria side by side using the compare tool, then make a claim about why their populations are so different and support it with evidence and a citation.',
    objectives: [
      'Compare two countries using several indicators.',
      'Write a claim supported by evidence and reasoning.',
      'Cite a source with its year.',
    ],
    c3: [
      ['D2.Geo.10.6-8', 'Analyze the ways in which cultural and environmental characteristics vary among regions of the world.'],
      ['D3.3.6-8', 'Identify evidence that draws information from multiple sources to support claims.'],
      ['D4.1.6-8', 'Construct arguments using claims and evidence from multiple sources, noting strengths and limitations.'],
    ],
    uk: 'KS3 geography: population, international development; KS3 English: write for a range of purposes using evidence.',
    ib: 'MYP Individuals and societies, key concept "Change"; criterion B (investigating) and D (thinking critically).',
    pages: [['/compare/japan-vs-nigeria/', 'Japan vs Nigeria'], ['/rank/people.median_age/', 'Median age ranking'], ['/rank/people.fertility_rate/', 'Fertility rate ranking']],
    vocabulary: [
      ['median age', 'the age that splits the population in half: half are younger, half are older'],
      ['fertility rate', 'the average number of children born per woman'],
      ['life expectancy', 'how long a baby born now is expected to live, on average'],
      ['claim, evidence, reasoning', 'a statement, the facts that support it, and why the facts prove it'],
    ],
    steps: [
      ['Hook', 5, 'Ask: if you walked down a street in Tokyo and one in Lagos, how might the people you see be different?'],
      ['Compare', 15, 'Students open the Japan vs Nigeria comparison and complete the table.'],
      ['Spot the pattern', 10, 'Pairs answer questions 2 and 3: which numbers go together?'],
      ['Write', 20, 'Each student writes a claim, evidence and reasoning paragraph using at least two figures, each with its year and source.'],
      ['Share', 5, 'Two students read their paragraphs; the class checks each figure against the table.'],
    ],
    worksheet: [
      { table: true },
      { q: 'Which country has the higher fertility rate? Which has the higher median age? What connection do you notice?', lines: 3 },
      { q: 'Nigeria has a lower life expectancy, yet its population is growing much faster. How can both be true?', lines: 3 },
      { q: 'Claim, evidence, reasoning: Why is Japan\'s population so much older than Nigeria\'s? Use two figures from the table, each with its source and year.', lines: 8 },
      { q: 'What problems might a very old population face? What problems might a very young population face?', lines: 4 },
    ],
    table: { rows: ['japan', 'nigeria'], cols: [{ key: 'people.population', label: 'Population' }, { key: 'people.median_age', label: 'Median age' }, { key: 'people.fertility_rate', label: 'Fertility rate' }, { key: 'people.life_expectancy', label: 'Life expectancy' }, { key: 'people.population_growth', label: 'Population growth' }] },
    answers: [
      null,
      'Nigeria has the higher fertility rate; Japan has the higher median age. Countries where families have more children tend to have younger populations.',
      'Growth depends mostly on births minus deaths. Many more babies are born in Nigeria than people die each year, so the population grows even though people live shorter lives on average.',
      'Strong answers name a cause (few children per family and long lives in Japan; many children per family in Nigeria), quote two figures with source and year, and explain how those figures show the cause.',
      'Old: fewer workers to pay for pensions and care, schools closing. Young: need for many schools and jobs, pressure on health care. Accept reasoned answers.',
    ],
    extension: 'Students repeat the comparison with their own country and one neighbour.',
    assess: 'Score the paragraph with a simple rubric: claim (1), two accurate figures (2), citations with year (1), reasoning (2).',
  },
  {
    slug: 'clean-water-for-everyone',
    level: 'middle',
    title: 'Clean water for everyone?',
    question: 'Who has safe drinking water, and what makes the difference?',
    minutes: 50,
    summary: 'Students use the world map of access to basic drinking water to find patterns, compare six countries, and suggest what governments and communities can do to close the gap.',
    objectives: [
      'Describe a global pattern from a shaded map.',
      'Compare access to water with income and population.',
      'Suggest realistic actions to improve access.',
    ],
    c3: [
      ['D2.Geo.4.6-8', 'Explain how cultural patterns and economic decisions influence environments and the daily lives of people.'],
      ['D2.Geo.3.6-8', 'Use mapping and graphing techniques to represent and analyze spatial patterns.'],
      ['D2.Civ.13.6-8', 'Analyze the purposes, implementation and consequences of public policies.'],
    ],
    uk: 'KS3 geography: international development and the use of natural resources; KS3 science: water and health links.',
    ib: 'MYP Individuals and societies, global context "Globalization and sustainability"; PYP/MYP link to UN Sustainable Development Goal 6.',
    pages: [['/rank/people.drinking_water/', 'Access to basic drinking water ranking and map'], ['/rank/economy.gdp_per_capita_ppp/', 'GDP per person ranking']],
    vocabulary: [
      ['basic drinking water', 'water from a safe source that takes no more than 30 minutes to collect, there and back'],
      ['GDP per person', 'the value of everything a country produces in a year, divided by its population; a rough measure of average income'],
      ['Sustainable Development Goals', 'seventeen goals agreed by UN members in 2015, including clean water for all by 2030'],
    ],
    steps: [
      ['Hook', 5, 'Ask: how far did you walk for water today? Share that many people walk up to 30 minutes or more.'],
      ['Read the map', 10, 'Students describe the pattern on the drinking water map in their own words (question 1).'],
      ['Compare', 15, 'Students complete the table for six countries.'],
      ['Explain', 15, 'Pairs answer questions 3 and 4. Encourage more than one reason: money, conflict, dry climate, rural populations.'],
      ['Act', 5, 'Students write one action in question 5.'],
    ],
    worksheet: [
      { q: 'Look at the world map on the drinking water ranking page. Which parts of the world have the lowest access? Describe the pattern.', lines: 3 },
      { table: true },
      { q: 'Do the countries with higher GDP per person have better access to water? Is there any exception in the table?', lines: 3 },
      { q: 'Money is not the only reason. List two other things that could make it hard to provide safe water.', lines: 3 },
      { q: 'Suggest one action a government, a charity or a community could take. Who would pay for it?', lines: 3 },
    ],
    table: { rows: ['chad', 'ethiopia', 'india', 'brazil', 'mexico', 'germany'], cols: [{ key: 'people.drinking_water', label: 'Basic drinking water', rank: true }, { key: 'economy.gdp_per_capita_ppp', label: 'GDP per person (PPP)' }] },
    answers: [
      'Lowest access is mostly in parts of sub-Saharan Africa, with some low values in South and Central Asia and the Pacific. Europe, North America and much of East Asia are near 100%.',
      null,
      'Mostly yes: access rises with GDP per person. Look for students who notice smaller differences among the richer countries, where access is already close to 100%.',
      'Examples: dry climate or droughts, people spread across rural areas, conflict that damages pipes and pumps, fast population growth, weak local government.',
      'Accept realistic actions with a payer named, for example wells or pipelines paid by taxes, international aid or local fees.',
    ],
    extension: 'Find out where your town\'s water comes from and how it is cleaned.',
    assess: 'Students write a two-sentence summary of the global pattern with one cited figure.',
  },
  {
    slug: 'countries-working-together',
    level: 'middle',
    title: 'Countries working together',
    question: 'Why do countries join groups like the EU, the African Union or ASEAN?',
    minutes: 50,
    summary: 'Students explore the alliance and group pages, record which clubs six countries belong to, and debate the benefits and costs of joining.',
    objectives: [
      'Identify the purpose of several international organizations.',
      'Record the membership of countries in a matrix.',
      'Weigh the benefits and costs of membership.',
    ],
    c3: [
      ['D2.Civ.3.6-8', 'Examine the origins, purposes and impact of constitutions, laws, treaties and international agreements.'],
      ['D2.Civ.6.6-8', 'Describe the roles of political, civil and economic organizations in shaping people\'s lives.'],
      ['D2.Eco.14.6-8', 'Explain barriers to trade and how those barriers influence trade among nations.'],
    ],
    uk: 'KS3 citizenship: the UK\'s relations with Europe, the Commonwealth, the United Nations and the wider world; KS3 geography: interdependence.',
    ib: 'MYP Individuals and societies, key concepts "Global interactions" and "Systems".',
    pages: [['/groups/', 'All alliances and groups'], ['/groups/european-union/', 'European Union'], ['/groups/african-union/', 'African Union'], ['/groups/asean/', 'ASEAN'], ['/groups/g20/', 'G20'], ['/groups/commonwealth/', 'Commonwealth']],
    vocabulary: [
      ['organization', 'a group of countries that agree to work together on something'],
      ['member', 'a country that has joined a group'],
      ['trade bloc', 'a group of countries that make trade between them easier, often by removing taxes on imports'],
    ],
    steps: [
      ['Hook', 5, 'Ask: what clubs or teams do you belong to? What do you gain, and what do you have to agree to?'],
      ['Research', 15, 'Groups of three read the group pages and write one sentence on what each group is for (question 1).'],
      ['Matrix', 10, 'Students complete the membership table.'],
      ['Debate', 15, 'Half the class argues for joining a trade bloc, half against. Each side must use a fact from the group pages.'],
      ['Reflect', 5, 'Students answer the last question.'],
    ],
    worksheet: [
      { q: 'In one sentence each, what is the purpose of the European Union, the African Union, ASEAN, the G20 and the Commonwealth?', lines: 5 },
      { table: true },
      { q: 'Which country in the table belongs to the most groups? Why might that be?', lines: 2 },
      { q: 'List two benefits and two costs for a country that joins a trade bloc.', lines: 4 },
      { q: 'If you led a country, which group would you most want to join, and why?', lines: 3 },
    ],
    table: { rows: ['france', 'nigeria', 'indonesia', 'brazil', 'india', 'south-africa'], cols: [{ group: 'european-union' }, { group: 'african-union' }, { group: 'asean' }, { group: 'g20' }, { group: 'commonwealth' }] },
    answers: [
      'EU: a political and economic union of European countries with a single market. African Union: cooperation, peace and development across Africa. ASEAN: cooperation among Southeast Asian countries. G20: a forum of large economies to coordinate economic policy. Commonwealth: a voluntary association of countries, most of them once part of the British Empire. Accept answers that match the group pages.',
      null,
      'Answers depend on the table; large economies and former colonies of the UK tend to belong to more groups.',
      'Benefits: easier trade, bigger market, cheaper goods, a stronger voice. Costs: following shared rules, less control over trade policy, membership fees, competition for local businesses.',
      'Answers vary; look for a reason tied to the group\'s purpose.',
    ],
    extension: 'Students research when their own country joined one group and what changed afterwards.',
    assess: 'One paragraph: "Joining ___ helps a country because ___, but it also means ___."',
  },

  // ---------------------------------------------------------------- High
  {
    slug: 'measuring-wealth',
    level: 'high',
    title: 'Measuring wealth: GDP, GDP per person and inequality',
    question: 'Which country is "richest", and what does that even mean?',
    minutes: 60,
    summary: 'Students compare total GDP, GDP per person at market exchange rates and at purchasing power parity, and the Gini index for six countries, and see how the answer to "who is richest" changes with the measure.',
    objectives: [
      'Distinguish total GDP, GDP per person, and GDP at purchasing power parity.',
      'Interpret the Gini index as a measure of inequality.',
      'Argue which measure best answers a given question, noting its limits.',
    ],
    c3: [
      ['D2.Eco.11.9-12', 'Use economic indicators to analyze the current and future state of the economy.'],
      ['D2.Eco.13.9-12', 'Explain why advancements in technology and investments in capital goods and human capital increase economic growth and standards of living.'],
      ['D4.1.9-12', 'Construct arguments using precise claims, with evidence from multiple sources, acknowledging counterclaims and evidentiary weaknesses.'],
    ],
    uk: 'GCSE geography: the changing economic world (measuring development); A level economics: national income and inequality.',
    ib: 'DP Economics: the global economy, economic development and measuring it; DP Geography: global development; TOK: knowledge and measurement.',
    pages: [['/rank/economy.gdp_nominal/', 'GDP ranking'], ['/rank/economy.gdp_per_capita_ppp/', 'GDP per person (PPP) ranking'], ['/rank/economy.gini_index/', 'Gini index ranking'], ['/field/economy.gdp_ppp/', 'About GDP at PPP']],
    vocabulary: [
      ['GDP', 'gross domestic product: the market value of all final goods and services produced in a country in a year'],
      ['purchasing power parity (PPP)', 'an adjustment for the fact that the same money buys more in some countries than others'],
      ['Gini index', 'a measure of income or consumption inequality from 0 (everyone equal) to 100 (one person has everything)'],
    ],
    steps: [
      ['Hook', 5, 'Students rank the six countries from richest to poorest without looking anything up, then put the list away.'],
      ['Collect', 15, 'Students complete the table from the ranking pages. Point out that years differ, especially for the Gini index.'],
      ['Analyse', 20, 'Pairs answer questions 2 to 4. Draw out that China and India are huge economies but have lower GDP per person, and that PPP raises lower-income countries relative to market exchange rates.'],
      ['Argue', 15, 'Each student writes a short argument for question 5, with a counterclaim.'],
      ['Debrief', 5, 'Compare the class\'s first guesses with the data. Which measure did their guesses resemble?'],
    ],
    worksheet: [
      { table: true },
      { q: 'Rank the six countries by total GDP and then by GDP per person (PPP). Which country moves the most? Why?', lines: 4 },
      { q: 'For which countries is GDP per person at PPP much higher than at market exchange rates? What does that tell you about prices there?', lines: 4 },
      { q: 'Two countries could have the same GDP per person but very different Gini indexes. What would daily life look like in each?', lines: 4 },
      { q: 'A charity wants to know where the average person is poorest. A business wants the biggest market. Which measure should each use? Give one weakness of each measure.', lines: 6 },
      { q: 'The Gini figures in the table come from different years. How should that affect the way you use them?', lines: 3 },
    ],
    table: { rows: ['united-states', 'china', 'germany', 'india', 'brazil', 'nigeria'], cols: [{ key: 'economy.gdp_nominal', label: 'GDP', rank: true }, { key: 'economy.gdp_per_capita_nominal', label: 'GDP per person' }, { key: 'economy.gdp_per_capita_ppp', label: 'GDP per person (PPP)' }, { key: 'economy.gini_index', label: 'Gini index' }] },
    answers: [
      null,
      'China and India rank high on total GDP because of their huge populations but much lower per person. Population size explains most of the move.',
      'The gap is largest for lower-income countries such as India and Nigeria: everyday goods and services cost less there, so the same income buys more.',
      'Low Gini: income is shared more evenly, so most people live close to the average. High Gini: a wealthy minority and many people well below the average, even if the average is the same.',
      'Charity: GDP per person at PPP (or poverty rates), though averages hide inequality. Business: total GDP at market rates, though it ignores how much people can actually spend on its product.',
      'Gini surveys are not run every year. Compare with care, say which year each figure describes, and avoid claiming a precise ranking between countries whose figures are years apart.',
    ],
    extension: 'Add poverty rate and extreme poverty rate from the rankings, and discuss how they change the picture.',
    assess: 'Argument paragraph scored for accurate use of two measures, a cited figure with year, and a counterclaim.',
  },
  {
    slug: 'population-change',
    level: 'high',
    title: 'Population change and the demographic transition',
    question: 'Where is each country on its journey through the demographic transition?',
    minutes: 60,
    summary: 'Students gather birth rates, death rates, fertility, median age and life expectancy for five countries, place each on the demographic transition model, and test the model\'s limits.',
    objectives: [
      'Describe the stages of the demographic transition model.',
      'Classify countries using birth rate, death rate and fertility data.',
      'Evaluate the strengths and limits of the model.',
    ],
    c3: [
      ['D2.Geo.3.9-12', 'Use geographic data to analyze variations in the spatial patterns of cultural and environmental characteristics.'],
      ['D2.Geo.4.9-12', 'Analyze relationships and interactions within and between human and physical systems.'],
      ['D4.1.9-12', 'Construct arguments using precise claims, with evidence, acknowledging counterclaims and evidentiary weaknesses.'],
    ],
    uk: 'GCSE geography: the changing economic world, the demographic transition model; A level geography: population and the environment.',
    ib: 'DP Geography core unit "Changing population"; MYP Individuals and societies, key concept "Change".',
    pages: [['/rank/people.fertility_rate/', 'Fertility rate ranking'], ['/rank/people.birth_rate/', 'Birth rate ranking'], ['/rank/people.death_rate/', 'Death rate ranking'], ['/rank/people.median_age/', 'Median age ranking']],
    vocabulary: [
      ['birth rate', 'births per 1,000 people per year'],
      ['death rate', 'deaths per 1,000 people per year'],
      ['natural increase', 'birth rate minus death rate'],
      ['demographic transition model', 'a model of how birth and death rates fall as countries develop, in four or five stages'],
    ],
    steps: [
      ['Recall', 10, 'Sketch the demographic transition model. Students label the birth rate, death rate and population lines for each stage.'],
      ['Collect', 15, 'Students complete the table for five countries.'],
      ['Classify', 15, 'Students place each country on the model and justify the stage with two figures (question 2).'],
      ['Critique', 15, 'Pairs discuss questions 3 and 4: what does the model leave out?'],
      ['Synthesis', 5, 'Exit question 5.'],
    ],
    worksheet: [
      { table: true },
      { q: 'Place each country on the demographic transition model. For each, give the stage and the two figures that show it.', lines: 6 },
      { q: 'Japan\'s death rate is higher than Niger\'s, even though people in Japan live much longer. Explain why.', lines: 4 },
      { q: 'The model was based on the history of Western Europe. Give two reasons why today\'s countries might not follow the same path or timing.', lines: 4 },
      { q: 'What policy challenges would you expect in a stage 2 country and in a stage 5 country?', lines: 4 },
    ],
    table: { rows: ['niger', 'nigeria', 'india', 'brazil', 'japan'], cols: [{ key: 'people.birth_rate', label: 'Birth rate' }, { key: 'people.death_rate', label: 'Death rate' }, { key: 'people.fertility_rate', label: 'Fertility rate' }, { key: 'people.median_age', label: 'Median age' }, { key: 'people.life_expectancy', label: 'Life expectancy' }] },
    answers: [
      null,
      'Typical placements: Niger and Nigeria late stage 2 or early stage 3 (high birth rate, falling death rate); India late stage 3 (birth rate falling, fertility near replacement); Brazil stage 4 (low birth and death rates); Japan stage 5 (death rate above birth rate, shrinking population). Accept other stages that are justified with the figures.',
      'Death rates count deaths per 1,000 people. Japan has many more old people, so more people die each year as a share of the population, even though each person lives longer. Niger\'s population is very young.',
      'Examples: medicine and vaccines spread much faster today, so death rates fell faster; family planning, education for girls, migration, government policy (such as China\'s former one-child policy) and religion or culture.',
      'Stage 2: schools, jobs, food and housing for a fast-growing young population. Stage 5: pensions, health care for the elderly, labour shortages, immigration policy.',
    ],
    extension: 'Use the Population page of one country to sketch its population pyramid from the age structure field, then compare.',
    assess: 'Short written response: classify one new country (teacher\'s choice) with two cited figures.',
  },
  {
    slug: 'military-service-and-alliances',
    level: 'high',
    title: 'Defence choices: military service, spending and alliances',
    question: 'Why do countries make such different choices about defence?',
    minutes: 60,
    sensitive: true,
    summary: 'Students compare how six countries organise their defence: whether they have mandatory military service, how much of their economy they spend on the military, and whether they belong to NATO. They explain the choices from each country\'s own point of view.',
    objectives: [
      'Describe the main ways countries organise national defence.',
      'Read a world map of conscription and a spending ranking.',
      'Explain a country\'s choices from its own geographic and historical perspective, without judging them.',
    ],
    c3: [
      ['D2.Civ.1.9-12', 'Distinguish the powers and responsibilities of local, state, tribal, national and international civic and political institutions.'],
      ['D2.Civ.3.9-12', 'Analyze the impact of constitutions, laws, treaties and international agreements.'],
      ['D2.Civ.10.9-12', 'Analyze the impact and appropriate roles of personal interests and perspectives.'],
    ],
    uk: 'KS4 citizenship: the UK\'s role in the world, including NATO and the United Nations; A level politics: global politics and security.',
    ib: 'DP Global Politics: power, sovereignty and international relations; MYP Individuals and societies, key concept "Global interactions".',
    pages: [['/military-service/', 'Mandatory military service: map and list'], ['/rank/military.expenditure_pct_gdp/', 'Military spending (% of GDP) ranking'], ['/groups/nato/', 'NATO members'], ['/groups/', 'All alliances and groups']],
    vocabulary: [
      ['conscription', 'a law that requires people of a certain age to serve in the armed forces'],
      ['military spending as a share of GDP', 'how much a country spends on its armed forces, compared with the size of its economy'],
      ['collective defence', 'an agreement that an attack on one member is treated as an attack on all'],
      ['neutrality', 'a policy of not joining military alliances or taking sides in wars'],
    ],
    teacherNote: 'Keep the discussion about choices and reasons, not about which country is right. Some students may have family in the armed forces or may come from countries in the table; invite them to share only if they want to. The site describes laws and figures; it does not rate them.',
    steps: [
      ['Hook', 5, 'Ask: should young people in our country have to do military or national service? Take a quick, anonymous show of hands and put the result aside.'],
      ['Map', 10, 'Students study the military service map and note the regions where conscription is common (question 1).'],
      ['Collect', 15, 'Students complete the table for six countries.'],
      ['Perspectives', 20, 'Groups each take one country and explain its choices from its point of view: neighbours, history, size of population, alliances (question 3). Each group shares in two minutes.'],
      ['Reflect', 10, 'Return to the opening question. Has anyone\'s view changed? Students answer question 5.'],
    ],
    worksheet: [
      { q: 'Look at the military service map. In which regions is compulsory service most common? Suggest one reason.', lines: 3 },
      { table: true },
      { q: 'Choose one country. Using its country page, explain its defence choices from its own point of view (neighbours, history, population, alliances).', lines: 6 },
      { q: 'Switzerland is neutral but has compulsory service; Germany is in NATO but has suspended conscription. What does this tell you about the link between alliances and conscription?', lines: 4 },
      { q: 'What are the arguments for and against compulsory national service in your own country? Give one of each.', lines: 4 },
    ],
    table: { rows: ['israel', 'south-korea', 'switzerland', 'finland', 'germany', 'united-states'], cols: [{ key: 'military.conscription', label: 'Military service' }, { key: 'military.conscription_months', label: 'Length of service' }, { key: 'military.expenditure_pct_gdp', label: 'Military spending (% of GDP)' }, { group: 'nato' }] },
    answers: [
      'Compulsory service is common in parts of Eastern Europe and the former Soviet Union, the Middle East, East Asia and parts of Africa. Reasons include long land borders with rivals, unresolved disputes, small populations relative to neighbours, and tradition.',
      null,
      'Look for at least two reasons drawn from the country page, presented as that country sees them, for example South Korea\'s unresolved war with North Korea, Finland\'s long border with Russia, or US reliance on a large volunteer force.',
      'Alliances and conscription answer different questions. A neutral country may rely on its own citizens for defence, while alliance members may share the burden and rely on professional forces.',
      'For: shared civic duty, larger reserves, skills. Against: individual freedom, cost to the economy and careers, and professional forces may be more effective. Accept balanced answers.',
    ],
    extension: 'Students research a country that changed its policy recently (for example Sweden or Latvia reintroducing conscription) and explain why.',
    assess: 'A perspective paragraph scored for accuracy, at least one cited figure with year, and a neutral tone.',
  },
  {
    slug: 'reading-conflict-data',
    level: 'high',
    title: 'Counting the cost of conflict: reading the data carefully',
    question: 'How do we know how many people die in armed conflict, and how sure can we be?',
    minutes: 60,
    sensitive: true,
    summary: 'Students examine how researchers count deaths in organised violence, compare figures for five countries, and evaluate why different sources give different numbers. The focus is on data literacy and source evaluation, not on taking sides.',
    objectives: [
      'Explain how conflict deaths are defined and counted by a research programme.',
      'Distinguish state-based, non-state and one-sided violence.',
      'Evaluate why estimates differ and how to report them responsibly.',
    ],
    c3: [
      ['D3.1.9-12', 'Gather relevant information from multiple sources representing a wide range of views, using the origin, authority, structure, context and corroborative value of the sources.'],
      ['D3.2.9-12', 'Evaluate the credibility of a source by examining how experts value the source.'],
      ['D2.Geo.12.9-12', 'Evaluate the consequences of human-made and natural catastrophes on global trade, politics and human migration.'],
    ],
    uk: 'A level politics and geography: global governance, conflict and security; KS4 citizenship: evaluate evidence and sources.',
    ib: 'DP Global Politics: peace and conflict; TOK: how do we know, and the role of measurement; Extended Essay research skills.',
    pages: [['/conflicts/', 'Armed conflicts and deaths'], ['/risk/', 'Country risk snapshot'], ['/rank/conflict.deaths_total/', 'Deaths in organized violence ranking'], ['/methodology/', 'How Diplomatica handles sources']],
    vocabulary: [
      ['organized violence', 'deaths caused by armed groups or governments, as counted by the Uppsala Conflict Data Program (UCDP)'],
      ['state-based conflict', 'fighting in which at least one side is a government'],
      ['non-state conflict', 'fighting between armed groups, none of them a government'],
      ['one-sided violence', 'deliberate killing of civilians by a government or armed group'],
      ['estimate', 'a careful calculation of a number that cannot be counted exactly'],
    ],
    teacherNote: 'This topic can be upsetting, and some students may have direct experience of conflict. Tell the class in advance, allow students to step out, and keep the focus on how the numbers are made. Present each conflict neutrally: the figures do not say who is right. The site shows counts from a named research programme with its definitions; remind students that every figure is a lower bound of human loss, not a score.',
    steps: [
      ['Frame', 5, 'Explain the lesson\'s purpose: learning how to read difficult numbers carefully. Agree on norms for respectful discussion.'],
      ['Definitions', 10, 'Read the definitions on the conflicts page. Students summarise the three types of violence in their own words (question 1).'],
      ['Collect', 15, 'Students complete the table.'],
      ['Evaluate', 20, 'Pairs answer questions 3 and 4 using the methodology page and the estimates section of the conflicts page, where different organisations give different totals.'],
      ['Report', 10, 'Students write a two-sentence news summary of one figure that a reader could check (question 5).'],
    ],
    worksheet: [
      { q: 'In your own words, define state-based conflict, non-state conflict and one-sided violence. Give the counting rule the source uses.', lines: 5 },
      { table: true },
      { q: 'For one country in the table, which type of violence caused the most deaths? What does that suggest about the kind of conflict there?', lines: 3 },
      { q: 'Why might two respected organisations publish very different death tolls for the same war? List at least three reasons.', lines: 5 },
      { q: 'Write a two-sentence summary of one figure for a news website. Include the source, the year and what the figure does and does not count.', lines: 4 },
    ],
    table: { rows: ['ukraine', 'sudan', 'burma', 'mexico', 'nigeria'], cols: [{ key: 'conflict.deaths_total', label: 'All organized violence' }, { key: 'conflict.battle_deaths', label: 'State-based' }, { key: 'conflict.non_state_deaths', label: 'Non-state' }, { key: 'conflict.one_sided_deaths', label: 'One-sided' }] },
    answers: [
      'State-based: armed conflict where at least one side is a government. Non-state: fighting between organised armed groups, none of them a government. One-sided: deliberate killing of civilians by a government or formal armed group. UCDP counts a conflict-year only when it reaches at least 25 deaths, and reports best estimates.',
      null,
      'Answers depend on the table. For example, in Mexico most deaths are in non-state violence between criminal groups; in Ukraine most are in state-based fighting between governments.',
      'Different definitions (combatants only, or civilians too; direct or indirect deaths), different time periods, access to the area, reliance on official or opposing government claims, verification rules, and political interest in higher or lower figures.',
      'A strong answer names UCDP, the year, the type of violence, and says the count is a careful estimate of direct deaths that may be revised.',
    ],
    extension: 'Students compare one figure with a news report and identify which definition the reporter used.',
    assess: 'Score the news summary for accuracy, source and year, and a clear statement of what the figure measures.',
  },
];

export const lessonsByLevel = (level) => LESSONS.filter((l) => l.level === level);
export const getLesson = (slug) => LESSONS.find((l) => l.slug === slug);
export const levelOf = (lesson) => LEVELS.find((l) => l.id === lesson.level);
export const pdfPath = (lesson) => `/teach/pdf/diplomatica-${lesson.slug}.pdf`;
export const packPath = (level) => `/teach/pdf/diplomatica-${level.id ?? level}-lessons.pdf`;

// ---- Answer keys from the data ----

const strip = (s) => String(s ?? '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// A short plain-text value for a table cell.
function cellText(obs, key, col) {
  const f = getField(key);
  if (obs.value_num != null && key !== 'military.conscription') return formatNum(obs, f);
  const v = obs.value;
  if (key === 'government.capital') return obs.value_text ?? strip(v?.items?.[0]?.text);
  if (key === 'military.conscription') return v?.text ?? '';
  if (col?.meaning && v?.text) {
    // Flag fields read "description: ... meaning: ...": keep both, labelled.
    const t = strip(v.text);
    return t.replace(/^description:\s*/i, '').replace(/\s*meaning:\s*/i, ' Meaning: ').replace(/\s*history:.*$/i, '');
  }
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (v?.text) return firstSentences(strip(v.text));
  if (v?.items?.length) return firstSentences(strip(v.items[0].text));
  if (Array.isArray(v?.list)) return v.list.slice(0, 3).map(strip).join('; ');
  return obs.value_text ?? '';
}
function firstSentences(t, max = 240) {
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const i = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf('. '), cut.lastIndexOf(', '));
  return `${cut.slice(0, i > 80 ? i : max).trim()} …`;
}

export const srcName = (s) => (s?.id === 'cia-factbook-final' ? 'CIA World Factbook, final edition' : s ? `${s.short_name ?? s.publisher}, ${s.dataset}` : '');
// Some Factbook text fields carry a year from inside the text (a holiday's founding year),
// which is not the period the fact describes: those show the edition date instead.
const EDITION_DATED = new Set(['government.national_holiday', 'government.independence']);
export const periodText = (obs) => (EDITION_DATED.has(obs.field_key) ? null : obs.period) ?? (obs.as_of ? `as of ${obs.as_of}` : null);

// The answer-key table: rows of cells, each with its text and a reference number, plus
// the numbered references (source, period, license).
export function answerKey(lesson) {
  const refs = [];
  const refIndex = new Map();
  const ref = (obs) => {
    const src = getSources().get(obs.source_id);
    const lic = getLicenses().get(obs.license_id);
    const id = `${obs.source_id}|${periodText(obs)}|${obs.license_id}`;
    if (!refIndex.has(id)) {
      refs.push({ n: refs.length + 1, source: srcName(src), source_url: src?.url, period: periodText(obs), license: lic?.name ?? obs.license_id, license_url: lic?.url });
      refIndex.set(id, refs.length);
    }
    return refIndex.get(id);
  };
  const groups = new Map(getGroups().map((g) => [g.slug, g]));
  const cols = lesson.table.cols.map((c) => ({ ...c, label: c.label ?? groups.get(c.group)?.name ?? c.group }));
  const rows = lesson.table.rows.map((id) => {
    const e = getEntity(id);
    const cells = cols.map((c) => {
      if (c.group) {
        const obs = currentValue(id, 'government.group_memberships');
        const it = obs?.value?.items?.find((x) => x.slug === c.group);
        // No memberships recorded at all: still "No", cited to the same membership dataset.
        if (!obs) { const any = groupMembers(c.group)[0]?.obs; return { text: 'No', ref: any ? ref(any) : undefined, obs: any ?? null }; }
        return { text: it ? (it.since ? `Yes, since ${it.since.slice(0, 4)}` : 'Yes') : 'No', ref: ref(obs), obs };
      }
      const obs = currentValue(id, c.key);
      if (!obs) return { text: c.key === 'military.conscription_months' ? 'Not given' : 'No data', missing: true, obs: null };
      let text = cellText(obs, c.key, c);
      if (c.rank) { const r = rankOf(id, c.key); if (r) text += ` (rank ${r.rank} of ${r.of})`; }
      return { text, ref: ref(obs), obs };
    });
    return { entity: e, cells };
  });
  return { cols, rows, refs };
}

// One citation for an observation: source, period and license, as the answer keys show them.
export function citeOf(obs) {
  const src = getSources().get(obs.source_id);
  const lic = getLicenses().get(obs.license_id);
  return { source: srcName(src), source_url: src?.url ?? null, period: periodText(obs), license: lic?.name ?? obs.license_id, license_url: lic?.url ?? null, source_id: obs.source_id, license_id: obs.license_id };
}
