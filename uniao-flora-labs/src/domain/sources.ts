// Referências bibliográficas e regulatórias. Data de acesso/revisão registrada (especificação §20).
export type Source = { id: string; title: string; url: string; accessed: string };

export const REVIEW_DATE = '2026-11-14';

export const SOURCES: Record<string, Source> = {
  'nice-ng246': {
    id: 'nice-ng246',
    title: 'NICE NG246 — Overweight and obesity management: identifying and assessing overweight, obesity and central adiposity (2025)',
    url: 'https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity',
    accessed: REVIEW_DATE,
  },
  'woolcott-2018': {
    id: 'woolcott-2018',
    title: 'Woolcott OO, Bergman RN. Relative fat mass (RFM) as a new estimator of whole-body fat percentage. Sci Rep. 2018;8:10980',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30030479/',
    accessed: REVIEW_DATE,
  },
  'mifflin-1990': {
    id: 'mifflin-1990',
    title: 'Mifflin MD, St Jeor ST et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241-7',
    url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/',
    accessed: REVIEW_DATE,
  },
  'niddk-energy': {
    id: 'niddk-energy',
    title: 'NIDDK/NIH (Endotext) — contexto sobre estimativa de gasto energético e fatores de atividade',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK278991/',
    accessed: REVIEW_DATE,
  },
  'iom-macro-2005': {
    id: 'iom-macro-2005',
    title: 'Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids (2005) — RDA de proteína 0,8 g/kg/dia para adultos',
    url: 'https://nap.nationalacademies.org/catalog/10490',
    accessed: REVIEW_DATE,
  },
  'issn-protein-2017': {
    id: 'issn-protein-2017',
    title: 'Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports Nutr. 2017;14:20',
    url: 'https://pubmed.ncbi.nlm.nih.gov/28642676/',
    accessed: REVIEW_DATE,
  },
  'iom-water-2004': {
    id: 'iom-water-2004',
    title: 'Institute of Medicine. Dietary Reference Intakes for Water, Potassium, Sodium, Chloride, and Sulfate (2004) — AI de água total',
    url: 'https://nap.nationalacademies.org/catalog/10925',
    accessed: REVIEW_DATE,
  },
  'efsa-water-2010': {
    id: 'efsa-water-2010',
    title: 'EFSA Panel on Dietetic Products, Nutrition and Allergies. Scientific Opinion on Dietary Reference Values for water. EFSA Journal 2010;8(3):1459',
    url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1459',
    accessed: REVIEW_DATE,
  },
  'who-activity': {
    id: 'who-activity',
    title: 'OMS — Atividade física (fact sheet)',
    url: 'https://www.who.int/europe/news-room/fact-sheets/item/physical-activity',
    accessed: REVIEW_DATE,
  },
  'nist-units': {
    id: 'nist-units',
    title: 'NIST Special Publication 811 — definições exatas: 1 in = 2,54 cm; 1 lb = 0,45359237 kg',
    url: 'https://www.nist.gov/pml/special-publication-811',
    accessed: REVIEW_DATE,
  },
  'atwater': {
    id: 'atwater',
    title: 'FAO. Food energy — methods of analysis and conversion factors (2003): fatores gerais de Atwater 4/4/9 kcal/g',
    url: 'https://www.fao.org/4/y5022e/y5022e00.htm',
    accessed: REVIEW_DATE,
  },
};
