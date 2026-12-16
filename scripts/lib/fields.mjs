// Field key rules from the data scope spec (Part 4):
// keys are `category.field_name` in snake case and never change once published.

import { slugify } from './text.mjs';

export const CATEGORY_BY_SECTION = {
  'Introduction': 'intro',
  'Geography': 'geography',
  'People and Society': 'people',
  'Environment': 'environment',
  'Government': 'government',
  'Economy': 'economy',
  'Energy': 'energy',
  'Communications': 'communications',
  'Transportation': 'transportation',
  'Military and Security': 'military',
  'Space': 'space',
  'Terrorism': 'terrorism',
  'Transnational Issues': 'transnational',
};

export const CATEGORIES = [
  { id: 'intro', title: 'Introduction' },
  { id: 'geography', title: 'Geography' },
  { id: 'people', title: 'People and society' },
  { id: 'environment', title: 'Environment' },
  { id: 'government', title: 'Government' },
  { id: 'economy', title: 'Economy' },
  { id: 'energy', title: 'Energy' },
  { id: 'communications', title: 'Communications' },
  { id: 'transportation', title: 'Transportation' },
  { id: 'military', title: 'Military and security' },
  { id: 'conflict', title: 'Armed conflict' },
  { id: 'sanctions', title: 'Sanctions' },
  { id: 'space', title: 'Space' },
  { id: 'terrorism', title: 'Terrorism' },
  { id: 'transnational', title: 'Transnational issues' },
  // Categories added beyond the Factbook.
  { id: 'governance', title: 'Governance' },
  { id: 'risk', title: 'Risk' },
  { id: 'climate', title: 'Climate' },
  { id: 'sanctions', title: 'Sanctions' },
  { id: 'agriculture', title: 'Crops and food trade' },
  { id: 'travel', title: 'Travel' },
  { id: 'codes', title: 'Codes and identifiers' },
  { id: 'derived', title: 'Rankings and indicators' },
];

// Short, stable keys for the headline indicators. Everything else gets
// category + snake_case of the Factbook name, e.g. geography.map_references.
const FACTBOOK_KEY_OVERRIDES = {
  'people:Population': 'people.population',
  'geography:Area': 'geography.area',
  'government:Capital': 'government.capital',
  'economy:Real GDP (purchasing power parity)': 'economy.gdp_ppp',
  'economy:Real GDP per capita': 'economy.gdp_per_capita_ppp',
  'economy:Real GDP growth rate': 'economy.gdp_growth_real',
  'economy:GDP (official exchange rate)': 'economy.gdp_nominal',
  'economy:Inflation rate (consumer prices)': 'economy.inflation_cpi',
  'economy:Unemployment rate': 'economy.unemployment_rate',
  'economy:Public debt': 'economy.public_debt',
  'economy:Population below poverty line': 'economy.poverty_rate',
  'economy:Gini Index coefficient - distribution of family income': 'economy.gini_index',
  'people:Life expectancy at birth': 'people.life_expectancy',
  'people:Median age': 'people.median_age',
  'people:Population growth rate': 'people.population_growth',
  'people:Birth rate': 'people.birth_rate',
  'people:Death rate': 'people.death_rate',
  'people:Infant mortality rate': 'people.infant_mortality',
  'people:Maternal mortality ratio': 'people.maternal_mortality',
  'people:Total fertility rate': 'people.fertility_rate',
  'people:Obesity - adult prevalence rate': 'people.obesity_rate',
  'people:Physician density': 'people.physician_density',
  'communications:Internet users': 'communications.internet_users',
  'energy:Energy consumption per capita': 'energy.consumption_per_capita',
  'environment:Carbon dioxide emissions': 'environment.co2_emissions',
  'military:Military expenditures': 'military.expenditures',
};

// Shorter keys for long auto-generated ones (kept under ~40 characters, no units or years).
// Set before launch, so they need no aliases.
const SHORT_KEYS = {
  'geography.major_watersheds_area_sq_km': 'geography.major_watersheds',
  'geography.major_rivers_by_length_in_km': 'geography.major_rivers',
  'geography.major_lakes_area_sq_km': 'geography.major_lakes',
  'people.children_under_the_age_of_5_years_underweight': 'people.child_underweight',
  'people.currently_married_women_ages_15_49': 'people.married_women',
  'people.school_life_expectancy_primary_to_tertiary_education': 'people.school_life_expectancy',
  'people.hiv_aids_people_living_with_hiv_aids': 'people.hiv_living_with',
  'environment.international_environmental_agreements': 'environment.intl_agreements',
  'environment.total_renewable_water_resources': 'environment.renewable_water',
  'government.international_law_organization_participation': 'government.intl_law_participation',
  'government.international_organization_participation': 'government.intl_org_participation',
  'government.legislative_branch_lower_chamber': 'government.legislature_lower',
  'government.legislative_branch_upper_chamber': 'government.legislature_upper',
  'government.diplomatic_representation_in_the_us': 'government.diplomats_in_us',
  'government.diplomatic_representation_from_the_us': 'government.diplomats_from_us',
  'economy.gdp_composition_by_sector_of_origin': 'economy.gdp_by_sector',
  'economy.gdp_composition_by_end_use': 'economy.gdp_by_end_use',
  'economy.industrial_production_growth_rate': 'economy.industrial_growth',
  'economy.youth_unemployment_rate_ages_15_24': 'economy.youth_unemployment_rate',
  'economy.reserves_of_foreign_exchange_and_gold': 'economy.fx_reserves',
  'economy.household_income_or_consumption_by_percentage_share': 'economy.household_income_shares',
  'economy.ease_of_doing_business_index_scores': 'economy.ease_of_doing_business',
  'communications.telephones_mobile_cellular': 'communications.mobile_phones',
  'communications.telephones_fixed_lines': 'communications.fixed_phones',
  'communications.broadband_fixed_subscriptions': 'communications.broadband_subscriptions',
  'transportation.civil_aircraft_registration_country_code_prefix': 'transportation.aircraft_reg_prefix',
  'transportation.airports_with_paved_runways': 'transportation.airports_paved',
  'transportation.airports_with_unpaved_runways': 'transportation.airports_unpaved',
  'military.military_and_security_forces': 'military.forces',
  'military.military_and_security_service_personnel_strengths': 'military.personnel_strengths',
  'military.military_equipment_inventories_and_acquisitions': 'military.equipment_inventories',
  'military.military_service_age_and_obligation': 'military.service_age_and_obligation',
  'military.military_deployments': 'military.deployments',
  'military.military_note': 'military.note',
  'transnational.refugees_and_internally_displaced_persons': 'transnational.refugees_and_idps',
  'energy.electricity_installed_generating_capacity': 'energy.generating_capacity',
  'energy.electricity_from_hydroelectric_plants': 'energy.electricity_from_hydro',
  'energy.electricity_from_other_renewable_sources': 'energy.electricity_from_other_renewables',
  'energy.refined_petroleum_products_production': 'energy.refined_petroleum_production',
  'energy.refined_petroleum_products_consumption': 'energy.refined_petroleum_consumption',
  'energy.refined_petroleum_products_exports': 'energy.refined_petroleum_exports',
  'energy.refined_petroleum_products_imports': 'energy.refined_petroleum_imports',
  'energy.carbon_dioxide_emissions_from_consumption_of_energy': 'energy.co2_emissions_from_energy',
};

// Keys renamed after launch go here as { newKey: [oldKey, ...] }. The site and API
// resolve old keys to new ones, so a rename is a redirect, not a breaking change.
export const FIELD_ALIASES = {};

export function fieldKeyFor(category, factbookName) {
  const o = FACTBOOK_KEY_OVERRIDES[`${category}:${factbookName.trim()}`];
  if (o) return o;
  const auto = `${category}.${slugify(factbookName).replace(/-/g, '_')}`;
  return SHORT_KEYS[auto] ?? auto;
}

export const METHODS = ['reported', 'estimate', 'forecast', 'derived', 'factbook_final'];

// Labels, units and ranking direction for headline fields.
export const CURATED_FIELDS = {
  'people.population': { label: 'Population', unit: 'people', rankable: true, higher_is: 'neutral' },
  'geography.area': { label: 'Area', unit: 'sq km', rankable: true, higher_is: 'neutral' },
  'government.capital': { label: 'Capital' },
  'economy.gdp_ppp': { label: 'GDP (purchasing power parity)', unit: 'USD', rankable: true, higher_is: 'better', description: 'Real GDP at purchasing power parity, in constant dollars.' },
  'economy.gdp_per_capita_ppp': { label: 'GDP per person (PPP)', unit: 'USD', rankable: true, higher_is: 'better' },
  'economy.gdp_growth_real': { label: 'Real GDP growth rate', unit: 'percent', rankable: true, higher_is: 'better' },
  'economy.gdp_nominal': { label: 'GDP (official exchange rate)', unit: 'USD', rankable: true, higher_is: 'better' },
  'economy.inflation_cpi': { label: 'Inflation rate (consumer prices)', unit: 'percent', rankable: true, higher_is: 'worse' },
  'economy.unemployment_rate': { label: 'Unemployment rate', unit: 'percent', rankable: true, higher_is: 'worse' },
  'economy.public_debt': { label: 'Public debt', unit: 'percent of GDP', rankable: true, higher_is: 'worse' },
  'economy.poverty_rate': { label: 'Population below poverty line', unit: 'percent', rankable: true, higher_is: 'worse' },
  'economy.gini_index': { label: 'Gini index', unit: 'index', rankable: true, higher_is: 'worse' },
  'people.life_expectancy': { label: 'Life expectancy at birth', unit: 'years', rankable: true, higher_is: 'better' },
  'people.median_age': { label: 'Median age', unit: 'years', rankable: true, higher_is: 'neutral' },
  'people.population_growth': { label: 'Population growth rate', unit: 'percent', rankable: true, higher_is: 'neutral' },
  'people.birth_rate': { label: 'Birth rate', unit: 'births per 1,000 people', rankable: true, higher_is: 'neutral' },
  'people.death_rate': { label: 'Death rate', unit: 'deaths per 1,000 people', rankable: true, higher_is: 'neutral' },
  'people.infant_mortality': { label: 'Infant mortality rate', unit: 'deaths per 1,000 live births', rankable: true, higher_is: 'worse' },
  'people.maternal_mortality': { label: 'Maternal mortality ratio', unit: 'deaths per 100,000 live births', rankable: true, higher_is: 'worse' },
  'people.fertility_rate': { label: 'Total fertility rate', unit: 'children per woman', rankable: true, higher_is: 'neutral' },
  'people.obesity_rate': { label: 'Adult obesity rate', unit: 'percent', rankable: true, higher_is: 'worse' },
  'people.physician_density': { label: 'Physician density', unit: 'physicians per 1,000 people', rankable: true, higher_is: 'better' },
  'communications.internet_users': { label: 'Internet users', unit: 'percent of population', rankable: true, higher_is: 'better' },
  'energy.consumption_per_capita': { label: 'Energy consumption per person', unit: 'Btu', rankable: true, higher_is: 'neutral' },
  'environment.co2_emissions': { label: 'Carbon dioxide emissions', unit: 'metric tonnes', rankable: true, higher_is: 'worse' },
  'military.expenditures': { label: 'Military spending', unit: 'percent of GDP', rankable: true, higher_is: 'neutral' },
};
