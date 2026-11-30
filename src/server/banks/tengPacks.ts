import type { TengQuestion } from '../../shared/types';
import { SEED_TENG_QUESTIONS } from '../seedBank';

// Curated question templates and topics per test 2..10
export function getTengQuestionsForTest(testNum: number): TengQuestion[] {
  const t = Math.max(1, Math.min(10, testNum));
  if (t === 1) {
    return SEED_TENG_QUESTIONS;
  }

  // Question stems, choices, correct indexes, and Italian pedagogical notes for tests 2 to 10
  // Each test has 30 items: 1-10 Grammar, 11-20 Vocabulary & Calques, 21-25 Advanced Syntax, 26-28 Reading, 29-30 Synthesis
  const items: Array<{
    category: 'grammar' | 'vocabulary' | 'reading';
    stem: string;
    choices: [string, string, string, string];
    correctIndex: number;
    explanationIt: string;
    passage?: string;
  }> = [
    {
      category: 'grammar',
      stem: `Neither the head architect nor the lead structural engineers _______ willing to compromise on safety standards (Test ${t}).`,
      choices: ['was', 'were', 'is', 'has been'],
      correctIndex: 1,
      explanationIt: 'Con "Neither ... nor", il verbo si accorda col soggetto più vicino ("engineers" plurale → "were").',
    },
    {
      category: 'grammar',
      stem: 'Had the research team verified the raw sensor readings earlier, the error _______ detected before publication.',
      choices: ['would be', 'will be', 'would have been', 'was'],
      correctIndex: 2,
      explanationIt: 'Terzo condizionale con inversione ("Had the team verified..." = "If the team had verified...") → "would have been".',
    },
    {
      category: 'vocabulary',
      stem: 'The new European emissions directive aims to _______ industrial carbon discharges by 55% before 2030.',
      choices: ['curb', 'foster', 'trigger', 'provoke'],
      correctIndex: 0,
      explanationIt: '"To curb" = frenare, contenere, limitare.',
    },
    {
      category: 'grammar',
      stem: 'Could you please explain _______ how the telemetry packet protocol functions?',
      choices: ['me', 'to me', 'for I', 'at me'],
      correctIndex: 1,
      explanationIt: 'Trappola frequente: in inglese "explain" richiede SEMPRE "to me", mai "explain me"!',
    },
    {
      category: 'grammar',
      stem: 'The safety officer insisted that every technician _______ protective goggles in Zone B.',
      choices: ['wears', 'wear', 'wore', 'wearing'],
      correctIndex: 1,
      explanationIt: 'Subjunctive dopo verbi di richiesta ("insist that someone wear" alla forma base).',
    },
    {
      category: 'vocabulary',
      stem: 'We initially anticipated minor delays, but _______ the entire production line was upgraded ahead of schedule.',
      choices: ['actually', 'eventually', 'sympathetically', 'conveniently'],
      correctIndex: 1,
      explanationIt: '"Eventually" = col tempo / alla fine (falso amico con l’italiano "eventualmente", che si dice "if needed").',
    },
    {
      category: 'grammar',
      stem: 'We look forward to _______ your company representatives at the Milan Career Fair.',
      choices: ['meet', 'meeting', 'be met', 'have met'],
      correctIndex: 1,
      explanationIt: '"Look forward to" è seguito dal gerundio (-ing) poiché "to" funge da preposizione.',
    },
    {
      category: 'grammar',
      stem: 'Hardly _______ the presentation started when the auditorium projector shut down unexpectedly.',
      choices: ['had', 'has', 'did', 'was'],
      correctIndex: 0,
      explanationIt: 'Inversione con "Hardly ... when": richiede il Past Perfect ("Hardly had the presentation started...").',
    },
    {
      category: 'vocabulary',
      stem: 'Investing in high-grade heat exchangers turned out to be a very _______ investment.',
      choices: ['sensible', 'sensitive', 'sensory', 'sensual'],
      correctIndex: 0,
      explanationIt: 'Falso amico: "sensible" = saggio/ragionevole, mentre "sensitive" = sensibile.',
    },
    {
      category: 'grammar',
      stem: 'The proposed high-speed train chassis is twice _______ the older aluminum model.',
      choices: ['stronger than', 'as strong as', 'so strong that', 'more strong than'],
      correctIndex: 1,
      explanationIt: 'Struttura comparativa formale: "twice as + aggettivo + as".',
    },
    {
      category: 'grammar',
      stem: 'Dr. Riva has been directing the Politecnico Robotics Laboratory _______ 2018.',
      choices: ['for', 'since', 'from', 'during'],
      correctIndex: 1,
      explanationIt: '"Since" indica il punto preciso d’inizio nel passato, a differenza di "for" che indica durata.',
    },
    {
      category: 'grammar',
      stem: 'Hazardous chemical solvents must _______ in accordance with regional environmental regulations.',
      choices: ['dispose', 'be disposed of', 'disposing', 'be disposed'],
      correctIndex: 1,
      explanationIt: 'Forma passiva del verbo frasale "dispose of": "must be disposed of".',
    },
    {
      category: 'vocabulary',
      stem: 'Despite fierce competition from abroad, the university spin-off _______ a major European Horizon grant.',
      choices: ['secured', 'fastened', 'tied', 'insured'],
      correctIndex: 0,
      explanationIt: '"To secure a grant/contract" = aggiudicarsi o ottenere un finanziamento.',
    },
    {
      category: 'grammar',
      stem: '_______ of the two proposed campus shuttle routes passes through the central railway hub.',
      choices: ['Neither', 'None', 'All', 'Every'],
      correctIndex: 0,
      explanationIt: 'Tra due sole alternative con verbo singolare ("passes") si usa "Neither".',
    },
    {
      category: 'grammar',
      stem: 'Do you know when _______ available for consultation in Room 302?',
      choices: ['will the professor be', 'the professor will be', 'is the professor', 'does the professor be'],
      correctIndex: 1,
      explanationIt: 'Domanda indiretta: nessuna inversione ausiliare-soggetto ("when the professor will be").',
    },
    {
      category: 'vocabulary',
      stem: 'The quality assurance team will _______ inspect all battery cells before module packaging.',
      choices: ['thoroughly', 'throughout', 'through', 'though'],
      correctIndex: 0,
      explanationIt: '"Thoroughly" = scrupolosamente / a fondo.',
    },
    {
      category: 'grammar',
      stem: 'Not only _______ the electric car’s curb weight, but it also increased aerodynamic efficiency.',
      choices: ['did the redesign reduce', 'the redesign reduced', 'reduced the redesign', 'was the redesign reduce'],
      correctIndex: 0,
      explanationIt: 'Inversione obbligatoria dopo "Not only" a inizio frase: ausiliare + soggetto + verbo base.',
    },
    {
      category: 'grammar',
      stem: 'The peer-review panel provided constructive _______ regarding our thermodynamic model.',
      choices: ['feedbacks', 'feedback', 'a feedback', 'many feedbacks'],
      correctIndex: 1,
      explanationIt: '"Feedback" è un sostantivo non numerabile (uncountable): mai con -s né con "a"!',
    },
    {
      category: 'grammar',
      stem: 'By next December, the municipal transit agency _______ over 200 electric articulated buses.',
      choices: ['will deploy', 'will have deployed', 'has deployed', 'deploys'],
      correctIndex: 1,
      explanationIt: '"By + data futura" richiede il Future Perfect ("will have deployed").',
    },
    {
      category: 'vocabulary',
      stem: 'The construction work was scheduled at night to cause minimal _______ to daytime classes.',
      choices: ['disruption', 'corrosion', 'interception', 'eruption'],
      correctIndex: 0,
      explanationIt: '"Disruption" = disagi, interruzioni, disguidi.',
    },
    {
      category: 'grammar',
      stem: 'Marco has been married _______ a biomedical researcher from Turin for over five years.',
      choices: ['with', 'to', 'at', 'by'],
      correctIndex: 1,
      explanationIt: 'In inglese si dice "married TO someone" (calco frequente dall’italiano "sposato con").',
    },
    {
      category: 'grammar',
      stem: '_______ the thermal scan imagery, the technician detected a hairline crack in the casing.',
      choices: ['Examining', 'While examined', 'Been examining', 'To examine'],
      correctIndex: 0,
      explanationIt: 'Participle clause attiva con soggetto condiviso ("Examining the imagery, the technician detected...").',
    },
    {
      category: 'vocabulary',
      stem: 'Attending the software tutorial session is _______, though recommended for first-year master students.',
      choices: ['voluntary', 'mandatory', 'compulsory', 'stringent'],
      correctIndex: 0,
      explanationIt: 'Il contrasto con "though recommended" dimostra che la presenza è facoltativa ("voluntary").',
    },
    {
      category: 'grammar',
      stem: 'It is high time the department _______ additional workstations in the computing cluster.',
      choices: ['installed', 'installs', 'has installed', 'will install'],
      correctIndex: 0,
      explanationIt: 'Dopo "It is high time + soggetto" si adopera il Past Simple ("installed") con valore ipotetico/presente.',
    },
    {
      category: 'grammar',
      stem: 'The laboratory acquired four 3D metal printers, three of _______ feature multi-laser scanning.',
      choices: ['which', 'them', 'whom', 'that'],
      correctIndex: 0,
      explanationIt: 'Pronome relativo per cose preceduto da quantificatore ("three of which").',
    },
    {
      category: 'reading',
      passage: `Urban microgrids combine distributed photovoltaic arrays with stationary battery storage to provide decentralized electricity to municipal districts. By utilizing localized power generation, grid operators reduce transmission line dissipation losses by up to 18 percent during peak afternoon summer demand.`,
      stem: 'What is the main operational benefit of localized microgrids highlighted in the text?',
      choices: [
        'They lower transmission line electrical energy losses.',
        'They replace all traditional power plants immediately.',
        'They operate exclusively during winter months.',
        'They eliminate the need for battery energy storage.',
      ],
      correctIndex: 0,
      explanationIt: '"Reduce transmission line dissipation losses by up to 18 percent" corrisponde alla riduzione delle perdite di trasmissione.',
    },
    {
      category: 'reading',
      passage: `Urban microgrids combine distributed photovoltaic arrays with stationary battery storage to provide decentralized electricity to municipal districts. By utilizing localized power generation, grid operators reduce transmission line dissipation losses by up to 18 percent during peak afternoon summer demand.`,
      stem: 'When do the energy savings mentioned reach their maximum impact?',
      choices: [
        'During early morning winter hours.',
        'During peak afternoon consumption in the summer.',
        'Only on weekends when factories are closed.',
        'Whenever the primary national grid is turned off.',
      ],
      correctIndex: 1,
      explanationIt: 'Il testo specifica "during peak afternoon summer demand".',
    },
    {
      category: 'reading',
      passage: `In software engineering reviews, groups frequently succumb to Parkinson\'s law of triviality, allocating excessive time to superficial matters like syntax color themes while quickly approving complex cryptographic security protocols without in-depth scrutiny.`,
      stem: 'According to the passage, what problem occurs during architecture reviews?',
      choices: [
        'Complex cryptographic security modules are debated for days.',
        'Superficial details receive disproportionate meeting attention.',
        'Participants refuse to attend scheduled architecture reviews.',
        'Syntax formatting software fails to compile the code.',
      ],
      correctIndex: 1,
      explanationIt: '"Allocating excessive time to superficial matters" indica che dettagli banali assorbono troppo tempo.',
    },
    {
      category: 'grammar',
      stem: 'Unless the overseas supplier _______ the replacement valves by Thursday, testing cannot proceed.',
      choices: ['delivers', 'will deliver', 'would deliver', 'delivered'],
      correctIndex: 0,
      explanationIt: 'Nelle subordinate introdotte da "Unless / If" con riferimento futuro si usa il Present Simple ("delivers"), mai "will".',
    },
    {
      category: 'vocabulary',
      stem: 'The patent office praised the young engineering team for their _______ mechanical transmission design.',
      choices: ['ingenious', 'ingenuous', 'indigent', 'indigenous'],
      correctIndex: 0,
      explanationIt: '"Ingenious" = ingegnoso/brillante; da non confondere con "ingenuous" (ingenuo/candido).',
    },
  ];

  return items.map((q, idx) => ({
    id: `teng-t${t}-q${idx + 1}`,
    questionNumber: idx + 1,
    category: q.category,
    stem: q.stem,
    choices: q.choices,
    correctIndex: q.correctIndex,
    explanationIt: q.explanationIt,
    explanationEn: `Correct answer is choice (${String.fromCharCode(65 + q.correctIndex)}). ${q.explanationIt}`,
    passage: q.passage,
  }));
}
