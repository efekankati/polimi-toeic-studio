import type { TengQuestion } from '../../shared/types';
import { SEED_TENG_QUESTIONS } from '../seedBank';
import { EXTRA_TENG_GV_POOL, EXTRA_TENG_READING_POOL } from './tengExpandedPool';

// Curated question templates and topics per test 2..10
export function getTengQuestionsForTest(testNum: number): TengQuestion[] {
  const t = Math.max(1, Math.min(10, testNum));
  if (t === 1) {
    return SEED_TENG_QUESTIONS;
  }

  // Curated pool of 60+ Polimi TENG items (Grammar, Vocabulary & Calques, Reading)
  // Tests 2..10 each draw a distinct rotated/strided 30-question slice so no two tests are identical.
  const grammarVocabPool: Array<{
    category: 'grammar' | 'vocabulary';
    stem: string;
    choices: [string, string, string, string];
    correctIndex: number;
    explanationIt: string;
  }> = [
    {
      category: 'grammar',
      stem: 'Neither the head architect nor the lead structural engineers _______ willing to compromise on safety standards.',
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
    {
      category: 'grammar',
      stem: 'Scarcely _______ the wind-tunnel calibration finished when the power grid experienced a brief dip.',
      choices: ['had', 'has', 'did', 'was'],
      correctIndex: 0,
      explanationIt: 'Inversione formale con "Scarcely ... when": richiede "had + soggetto + participio".',
    },
    {
      category: 'vocabulary',
      stem: 'The board decided to _______ the launch of the electric scooter until battery safety tests conclude.',
      choices: ['defer', 'refer', 'infer', 'confer'],
      correctIndex: 0,
      explanationIt: '"To defer" = rinviare/posticipare.',
    },
    {
      category: 'grammar',
      stem: 'Every student enrolled in the Aerospace Master’s program _______ required to pass the CAD exam.',
      choices: ['is', 'are', 'were', 'have been'],
      correctIndex: 0,
      explanationIt: 'Con "Every + sostantivo singolare", il verbo è sempre singolare ("is").',
    },
    {
      category: 'vocabulary',
      stem: 'Before signing the nondisclosure agreement, please _______ all clauses with the legal department.',
      choices: ['verify', 'verity', 'falsify', 'notify'],
      correctIndex: 0,
      explanationIt: '"Verify" = verificare/controllare.',
    },
    {
      category: 'grammar',
      stem: 'I would rather you _______ the updated telemetry spreadsheet before tomorrow morning’s briefing.',
      choices: ['sent', 'send', 'will send', 'have sent'],
      correctIndex: 0,
      explanationIt: '"Would rather + soggetto diverso" richiede il Past Simple ("sent") per esprimere una preferenza presente/futura.',
    },
    {
      category: 'vocabulary',
      stem: 'The new composite fuselage is _______ lighter than conventional aluminum alloy frames.',
      choices: ['substantially', 'substantial', 'substance', 'substantiate'],
      correctIndex: 0,
      explanationIt: 'Avverbio "substantially" per modificare l’aggettivo comparativo "lighter".',
    },
    {
      category: 'grammar',
      stem: 'Little _______ the researchers realize that the anomaly would lead to a breakthrough patent.',
      choices: ['did', 'had', 'were', 'do'],
      correctIndex: 0,
      explanationIt: 'Inversione negativa a inizio frase ("Little did the researchers realize...").',
    },
    {
      category: 'vocabulary',
      stem: 'Due to _______ weather conditions over the Alps, all cargo flights were rerouted via Genoa.',
      choices: ['adverse', 'averse', 'diverse', 'reverse'],
      correctIndex: 0,
      explanationIt: '"Adverse weather conditions" = condizioni meteorologiche avverse.',
    },
    {
      category: 'grammar',
      stem: 'The prototype drone is capable _______ carrying a four-kilogram LiDAR payload for 45 minutes.',
      choices: ['of', 'to', 'for', 'with'],
      correctIndex: 0,
      explanationIt: 'Reggenza fissa: "capable OF + -ing".',
    },
    {
      category: 'vocabulary',
      stem: 'Although the simulation looked _______ on screen, physical wind-tunnel tests revealed turbulence.',
      choices: ['promising', 'promised', 'promise', 'promisingly'],
      correctIndex: 0,
      explanationIt: 'Dopo il verbo copulativo "look" si usa l’aggettivo ("promising").',
    },
    {
      category: 'grammar',
      stem: '_______ having limited funding, the student team built a competitive solar-powered racing car.',
      choices: ['Despite', 'Although', 'Even though', 'Whereas'],
      correctIndex: 0,
      explanationIt: '"Despite" + forma in -ing ("Despite having..."); "Although" richiede una frase finita.',
    },
    {
      category: 'vocabulary',
      stem: 'The maintenance manual provides _______ instructions on replacing the high-pressure seals.',
      choices: ['explicit', 'implicit', 'complicit', 'elicit'],
      correctIndex: 0,
      explanationIt: '"Explicit instructions" = istruzioni chiare e dettagliate.',
    },
    {
      category: 'grammar',
      stem: 'Had the concrete cured for another forty-eight hours, surface micro-cracking _______ avoided.',
      choices: ['could have been', 'can be', 'will have been', 'was'],
      correctIndex: 0,
      explanationIt: 'Terzo condizionale passivo con modale: "could have been avoided".',
    },
    {
      category: 'vocabulary',
      stem: 'The municipality imposed temporary water _______ following three dry winter months.',
      choices: ['restrictions', 'constrictions', 'contradictions', 'jurisdictions'],
      correctIndex: 0,
      explanationIt: '"Water restrictions" = restrizioni sull’uso idrico.',
    },
    {
      category: 'grammar',
      stem: 'Neither of the two redundant power feeds _______ interrupted during Saturday’s storm.',
      choices: ['was', 'were', 'have', 'are'],
      correctIndex: 0,
      explanationIt: '"Neither of..." regge il verbo singolare in inglese formale ("was interrupted").',
    },
    {
      category: 'vocabulary',
      stem: 'Our new ultrasonic flowmeter requires virtually no routine _______.',
      choices: ['upkeep', 'uptake', 'uproar', 'upshot'],
      correctIndex: 0,
      explanationIt: '"Upkeep" = manutenzione ordinaria ("uptake" = adozione/assorbimento, "upshot" = risultato finale).',
    },
    {
      category: 'grammar',
      stem: 'The upshot of the three-month pilot study _______ that rail freight saved eleven percent.',
      choices: ['was', 'were', 'have been', 'being'],
      correctIndex: 0,
      explanationIt: 'Il nucleo del soggetto è "The upshot" (singolare) → "was".',
    },
    {
      category: 'vocabulary',
      stem: 'Rapid _______ of heat-pump technology across northern Europe has strained installer capacity.',
      choices: ['uptake', 'upkeep', 'upheaval', 'upright'],
      correctIndex: 0,
      explanationIt: '"Rapid uptake" = rapida adozione/diffusione sul mercato.',
    },
    {
      category: 'grammar',
      stem: 'Under no circumstances should liquid nitrogen Dewar flasks _______ transported in passenger elevators.',
      choices: ['be', 'being', 'been', 'to be'],
      correctIndex: 0,
      explanationIt: 'Dopo il modale invertito "should [soggetto]" serve l’infinito passivo "be transported".',
    },
    {
      category: 'vocabulary',
      stem: 'The startup’s modular electrolyzer design is easily _______ from 1 MW to 50 MW plants.',
      choices: ['scalable', 'scaly', 'scathing', 'scarce'],
      correctIndex: 0,
      explanationIt: '"Scalable" = scalabile su taglie industriali crescenti.',
    },
    {
      category: 'grammar',
      stem: 'We look forward to _______ your abstract for the European Propulsion Symposium.',
      choices: ['receiving', 'receive', 'be received', 'received'],
      correctIndex: 0,
      explanationIt: '"Look forward to + -ing" ("receiving").',
    },
    {
      category: 'vocabulary',
      stem: 'Excessive rotor imbalance can induce _______ vibrations throughout the helicopter airframe.',
      choices: ['detrimental', 'departmental', 'deferential', 'developmental'],
      correctIndex: 0,
      explanationIt: '"Detrimental" = dannoso / nocivo.',
    },
    {
      category: 'grammar',
      stem: 'Only by cross-checking three independent satellites _______ resolve centimeter-level GNSS positioning.',
      choices: ['can the receiver', 'the receiver can', 'does the receiver can', 'can'],
      correctIndex: 0,
      explanationIt: '"Only by..." in apertura → inversione modale-soggetto ("can the receiver resolve").',
    },
    {
      category: 'vocabulary',
      stem: 'Please verify that the emergency eyewash station remains _______ at all times.',
      choices: ['unobstructed', 'uninstructed', 'unconstructed', 'undisturbed'],
      correctIndex: 0,
      explanationIt: '"Unobstructed" = libero da ostacoli / facilmente accessibile.',
    },
    {
      category: 'grammar',
      stem: 'The visiting robotics team brought six lidars, none of _______ failed during the rain test.',
      choices: ['which', 'them', 'whom', 'that'],
      correctIndex: 0,
      explanationIt: 'Proposizione relativa subordinata: "none of which failed".',
    },
    {
      category: 'vocabulary',
      stem: 'To reduce plastic waste, campus cafeterias provide _______ stainless-steel cutlery.',
      choices: ['reusable', 'refusal', 'reducible', 'reputable'],
      correctIndex: 0,
      explanationIt: '"Reusable" = riutilizzabile.',
    },
    {
      category: 'grammar',
      stem: 'Suppose the optical fiber _______ severed by roadwork—would traffic reroute via Turin automatically?',
      choices: ['were', 'is', 'will be', 'has been'],
      correctIndex: 0,
      explanationIt: 'Secondo condizionale ipotetico con "Suppose ... — would ...?" → "were severed".',
    },
    {
      category: 'vocabulary',
      stem: 'Our quality lab collaborates with an _______ testing institute in Zurich for CE marking.',
      choices: ['accredited', 'credited', 'credulous', 'creditable'],
      correctIndex: 0,
      explanationIt: '"Accredited testing institute" = ente di prova ufficialmente accreditato.',
    },
    {
      category: 'grammar',
      stem: 'Hardly had the calibration routine started _______ the lab UPS switched to battery backup.',
      choices: ['when', 'than', 'then', 'that'],
      correctIndex: 0,
      explanationIt: '"Hardly ... when".',
    },
    {
      category: 'vocabulary',
      stem: 'Replacing pneumatic actuators with electric servos cut compressed-air energy waste _______.',
      choices: ['dramatically', 'dramatic', 'dramatics', 'dramatize'],
      correctIndex: 0,
      explanationIt: 'Avverbio "dramatically" per modificare il verbo "cut".',
    },
    {
      category: 'grammar',
      stem: 'Students enrolled in Fluid Mechanics are expected _______ familiar with vector calculus.',
      choices: ['to be', 'being', 'be', 'been'],
      correctIndex: 0,
      explanationIt: '"Be expected TO be".',
    },
    {
      category: 'vocabulary',
      stem: 'The new silicone potting compound protects outdoor circuit boards against moisture _______.',
      choices: ['ingress', 'egress', 'congress', 'progress'],
      correctIndex: 0,
      explanationIt: 'Termine tecnico IP: "moisture ingress" = infiltrazione/ingresso di umidità ("egress" = uscita).',
    },
    {
      category: 'grammar',
      stem: 'Emergency stairwells must provide safe _______ from all laboratory levels during a fire.',
      choices: ['egress', 'ingress', 'regress', 'digress'],
      correctIndex: 0,
      explanationIt: '"Safe egress" = via d’esodo / uscita di sicurezza.',
    },
    {
      category: 'vocabulary',
      stem: 'A two-hour grid blackout highlighted the hospital’s _______ on aging backup generators.',
      choices: ['reliance', 'appliance', 'compliance', 'alliance'],
      correctIndex: 0,
      explanationIt: '"Reliance on" = dipendenza operativa da.',
    },
    {
      category: 'grammar',
      stem: 'Full _______ with ISO-27001 security controls is verified annually by external auditors.',
      choices: ['compliance', 'reliance', 'appliance', 'defiance'],
      correctIndex: 0,
      explanationIt: '"Compliance with" = conformità normativa a.',
    },
    {
      category: 'vocabulary',
      stem: 'Despite harsh Alpine winters, the photovoltaic array’s degradation rate remained within _______ limits.',
      choices: ['acceptable', 'receptive', 'deceptive', 'susceptible'],
      correctIndex: 0,
      explanationIt: '"Within acceptable limits" = entro limiti accettabili.',
    },
    {
      category: 'grammar',
      stem: 'Unshielded sensor cables are highly _______ to electromagnetic interference near welders.',
      choices: ['susceptible', 'acceptable', 'perceptible', 'compatible'],
      correctIndex: 0,
      explanationIt: '"Susceptible to" = suscettibile / vulnerabile ai disturbi elettromagnetici.',
    },
    {
      category: 'vocabulary',
      stem: 'Please check that your USB-C power adapter is _______ with 20-volt PD charging.',
      choices: ['compatible', 'comparable', 'compassionate', 'compulsory'],
      correctIndex: 0,
      explanationIt: '"Compatible with" = tecnicamente compatibile con.',
    },
    {
      category: 'grammar',
      stem: 'Not only _______ assembly time, but snap-fit polymer clips also simplify end-of-life disassembly.',
      choices: ['do they shorten', 'they shorten', 'shorten they', 'are they shorten'],
      correctIndex: 0,
      explanationIt: '"Not only" a inizio frase → inversione "do they shorten".',
    },
    {
      category: 'vocabulary',
      stem: 'The municipality published a _______ feasibility study before approving the tramway extension.',
      choices: ['thorough', 'through', 'though', 'thought'],
      correctIndex: 0,
      explanationIt: 'Aggettivo "thorough" = approfondito/scrupoloso.',
    },
    {
      category: 'grammar',
      stem: 'All pressurized gas lines must be leak-tested prior to _______ into active service.',
      choices: ['being placed', 'place', 'be placed', 'placing of'],
      correctIndex: 0,
      explanationIt: '"Prior to" (preposizione) + gerundio passivo ("being placed").',
    },
    {
      category: 'vocabulary',
      stem: 'High-altitude drone propellers require wider chords to compensate for _______ air density.',
      choices: ['diminished', 'demolished', 'polished', 'abolished'],
      correctIndex: 0,
      explanationIt: '"Diminished air density" = ridotta densità dell’aria in quota.',
    },
    {
      category: 'grammar',
      stem: 'Seldom _______ witness such seamless coordination between civil and electrical contractors.',
      choices: ['does one', 'one does', 'is one', 'do one'],
      correctIndex: 0,
      explanationIt: 'Inversione con pronome impersonale singolare "one": "Seldom does one witness...".',
    },
    {
      category: 'vocabulary',
      stem: 'To prevent thermal distortion, laser-welded battery tabs undergo automated optical _______.',
      choices: ['scrutiny', 'mutiny', 'destiny', 'irony'],
      correctIndex: 0,
      explanationIt: '"Scrutiny" = esame minuzioso / ispezione accurata.',
    },
    ...EXTRA_TENG_GV_POOL,
  ];

  const readingPool: Array<{
    passage: string;
    stem: string;
    choices: [string, string, string, string];
    correctIndex: number;
    explanationIt: string;
  }> = [
    {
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
      passage: `In software engineering reviews, groups frequently succumb to Parkinson's law of triviality, allocating excessive time to superficial matters like syntax color themes while quickly approving complex cryptographic security protocols without in-depth scrutiny.`,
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
      passage: `Regenerative braking systems on modern electric commuter trains convert kinetic energy during deceleration back into electrical energy fed into the overhead catenary wire, cutting net traction power demand by roughly 25 percent on hilly regional routes.`,
      stem: 'What happens to the kinetic energy captured during train braking?',
      choices: [
        'It is dissipated purely as heat in brake pads.',
        'It is converted into electricity and returned to the overhead wire.',
        'It is stored exclusively in diesel fuel tanks.',
        'It is used only to power station lighting.',
      ],
      correctIndex: 1,
      explanationIt: 'Viene convertita in energia elettrica e reimmessa nella linea aerea.',
    },
    {
      passage: `Additive manufacturing of titanium aerospace brackets allows engineers to consolidate twelve separate bolted components into a single topology-optimized part, reducing assembly weight by 38 percent while eliminating fastener fatigue failure points.`,
      stem: 'Why does topology-optimized 3D printing improve aerospace brackets?',
      choices: [
        'It doubles the number of bolts required.',
        'It reduces weight and removes fastener failure points.',
        'It replaces titanium with soft plastic.',
        'It slows down aircraft assembly.',
      ],
      correctIndex: 1,
      explanationIt: 'Riduce il peso del 38% ed elimina i punti di rottura legati ai bulloni.',
    },
    {
      passage: `To prevent thermal runaway in high-density lithium-ion battery packs, automotive engineers embed phase-change cooling plates between cell modules, absorbing sudden heat spikes before active liquid cooling loops ramp up.`,
      stem: 'What role do phase-change cooling plates play in battery packs?',
      choices: [
        'They increase cell voltage during charging.',
        'They absorb sudden heat spikes to prevent thermal runaway.',
        'They replace the electric motor.',
        'They insulate the passenger cabin from road noise.',
      ],
      correctIndex: 1,
      explanationIt: 'Assorbono i picchi improvvisi di calore per prevenire il thermal runaway.',
    },
    ...EXTRA_TENG_READING_POOL,
  ];

  // Deduplicate stems against Test 1 seed questions so all 10 tests (300 Q) are 100% disjoint
  const seedStems = new Set(SEED_TENG_QUESTIONS.map((s) => s.stem));
  const seenStems = new Set<string>(seedStems);
  const uniqueGv = grammarVocabPool.filter((item) => {
    if (seenStems.has(item.stem)) return false;
    seenStems.add(item.stem);
    return true;
  });
  const uniqueReading = readingPool.filter((item) => {
    if (seenStems.has(item.stem)) return false;
    seenStems.add(item.stem);
    return true;
  });

  // Strictly disjoint slices for Tests 2..10: 27 GV + 3 Reading = 30 unique items per test!
  const startOffset = (t - 2) * 27;
  const selectedGv = Array.from({ length: 27 }, (_, i) => uniqueGv[(startOffset + i) % uniqueGv.length]);

  const rOffset = (t - 2) * 3;
  const selectedReading = [0, 1, 2].map((i) => ({
    category: 'reading' as const,
    ...uniqueReading[(rOffset + i) % uniqueReading.length],
  }));

  const combined = [...selectedGv, ...selectedReading];

  // Deterministically rotate choices so correct answers distribute evenly across A, B, C, D
  return combined.map((q, idx) => {
    const shift = (t * 3 + idx * 7) % 4;
    const origChoices = q.choices;
    const rotatedChoices: [string, string, string, string] = [
      origChoices[(0 + shift) % 4],
      origChoices[(1 + shift) % 4],
      origChoices[(2 + shift) % 4],
      origChoices[(3 + shift) % 4],
    ];
    const newCorrectIndex = (q.correctIndex - shift + 4) % 4;

    return {
      id: `teng-t${t}-q${idx + 1}`,
      questionNumber: idx + 1,
      category: q.category,
      stem: q.stem,
      choices: rotatedChoices,
      correctIndex: newCorrectIndex,
      explanationIt: q.explanationIt,
      explanationEn: `Correct answer is choice (${String.fromCharCode(65 + newCorrectIndex)}). ${q.explanationIt}`,
      passage: 'passage' in q ? q.passage : undefined,
    };
  });
}
