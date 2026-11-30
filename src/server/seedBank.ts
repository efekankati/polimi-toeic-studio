import type {
  LRStimulusGroup,
  SpeakingTaskSpec,
  WritingTaskSpec,
  TengQuestion,
} from '../shared/types';

// Crisp inline SVG workplace illustrations so every Part 1, Speaking Q3-4, and Writing Q1-5 works 100% offline at $0
const SVG_BOARDROOM = `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="360" fill="#F1F5F9"/>
  <rect x="60" y="36" width="300" height="165" rx="12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="4"/>
  <rect x="85" y="65" width="90" height="16" rx="4" fill="#007AFF"/>
  <rect x="85" y="95" width="45" height="75" rx="4" fill="#34C759"/>
  <rect x="145" y="75" width="45" height="95" rx="4" fill="#007AFF"/>
  <rect x="205" y="55" width="45" height="115" rx="4" fill="#5856D6"/>
  <line x1="275" y1="75" x2="335" y2="75" stroke="#CBD5E1" stroke-width="6"/>
  <line x1="275" y1="100" x2="325" y2="100" stroke="#CBD5E1" stroke-width="6"/>
  <!-- Standing presenter pointing at chart -->
  <circle cx="415" cy="115" r="24" fill="#334155"/>
  <path d="M380 235 C380 165 450 165 450 235 Z" fill="#0F172A"/>
  <line x1="390" y1="175" x2="330" y2="130" stroke="#0F172A" stroke-width="10" stroke-linecap="round"/>
  <!-- Conference table & seated colleagues with laptops -->
  <rect x="90" y="250" width="470" height="28" rx="8" fill="#64748B"/>
  <rect x="135" y="278" width="14" height="65" fill="#475569"/>
  <rect x="500" y="278" width="14" height="65" fill="#475569"/>
  <circle cx="170" cy="198" r="20" fill="#475569"/>
  <path d="M140 250 C140 218 200 218 200 250 Z" fill="#1E293B"/>
  <polygon points="195,250 235,250 245,222 205,222" fill="#94A3B8"/>
  <circle cx="305" cy="198" r="20" fill="#475569"/>
  <path d="M275 250 C275 218 335 218 335 250 Z" fill="#334155"/>
  <circle cx="515" cy="198" r="20" fill="#475569"/>
  <path d="M485 250 C485 218 545 218 545 250 Z" fill="#1E293B"/>
  <rect x="455" y="232" width="22" height="18" rx="3" fill="#F59E0B"/>
</svg>`;

const SVG_WAREHOUSE = `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="360" fill="#E2E8F0"/>
  <rect x="0" y="285" width="640" height="75" fill="#94A3B8"/>
  <!-- Shelving racks with boxes -->
  <rect x="45" y="45" width="12" height="240" fill="#475569"/>
  <rect x="235" y="45" width="12" height="240" fill="#475569"/>
  <rect x="45" y="115" width="202" height="10" fill="#475569"/>
  <rect x="45" y="195" width="202" height="10" fill="#475569"/>
  <rect x="70" y="65" width="55" height="50" rx="4" fill="#D97706"/>
  <rect x="140" y="72" width="65" height="43" rx="4" fill="#B45309"/>
  <rect x="70" y="140" width="65" height="55" rx="4" fill="#D97706"/>
  <rect x="150" y="148" width="55" height="47" rx="4" fill="#F59E0B"/>
  <!-- Worker with hard hat & clipboard inspecting pallet -->
  <circle cx="355" cy="138" r="22" fill="#334155"/>
  <path d="M330 132 Q355 104 380 132 Z" fill="#FACC15"/>
  <rect x="332" y="162" width="46" height="82" rx="10" fill="#0284C7"/>
  <line x1="342" y1="244" x2="342" y2="288" stroke="#1E293B" stroke-width="12"/>
  <line x1="368" y1="244" x2="368" y2="288" stroke="#1E293B" stroke-width="12"/>
  <rect x="385" y="178" width="28" height="36" rx="3" fill="#FFFFFF" stroke="#334155" stroke-width="3"/>
  <!-- Pallet of boxes on right -->
  <rect x="455" y="272" width="140" height="14" fill="#78350F"/>
  <rect x="468" y="210" width="56" height="62" rx="4" fill="#D97706"/>
  <rect x="528" y="218" width="54" height="54" rx="4" fill="#B45309"/>
  <rect x="492" y="158" width="60" height="52" rx="4" fill="#F59E0B"/>
</svg>`;

const SVG_CAFE_COWORK = `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="360" fill="#F8FAFC"/>
  <!-- Large window overlooking trees -->
  <rect x="45" y="32" width="340" height="150" rx="10" fill="#DBEAFE" stroke="#94A3B8" stroke-width="5"/>
  <circle cx="130" cy="130" r="38" fill="#86EFAC"/>
  <circle cx="270" cy="122" r="46" fill="#4ADE80"/>
  <!-- Hanging lamps -->
  <line x1="480" y1="0" x2="480" y2="75" stroke="#475569" stroke-width="4"/>
  <path d="M452 95 L508 95 L494 72 L466 72 Z" fill="#F59E0B"/>
  <!-- Two people collaborating over laptop & coffee -->
  <rect x="160" y="248" width="290" height="20" rx="6" fill="#78350F"/>
  <rect x="295" y="268" width="20" height="75" fill="#451A03"/>
  <circle cx="215" cy="182" r="22" fill="#1E293B"/>
  <path d="M182 248 C182 208 248 208 248 248 Z" fill="#0EA5E9"/>
  <circle cx="395" cy="182" r="22" fill="#334155"/>
  <path d="M362 248 C362 208 428 208 428 248 Z" fill="#6366F1"/>
  <polygon points="268,248 332,248 342,214 278,214" fill="#475569"/>
  <rect x="352" y="228" width="18" height="20" rx="3" fill="#EF4444"/>
  <!-- Potted plant -->
  <rect x="530" y="265" width="52" height="65" rx="8" fill="#B45309"/>
  <ellipse cx="556" cy="235" rx="36" ry="42" fill="#22C55E"/>
</svg>`;

const SVG_STATION_PLATFORM = `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="245" fill="#E0F2FE"/>
  <rect y="245" width="640" height="115" fill="#CBD5E1"/>
  <line x1="0" y1="265" x2="640" y2="265" stroke="#FACC15" stroke-width="6" stroke-dasharray="18 10"/>
  <!-- High speed train -->
  <rect x="35" y="118" width="415" height="115" rx="28" fill="#FFFFFF" stroke="#0284C7" stroke-width="5"/>
  <rect x="65" y="146" width="78" height="42" rx="8" fill="#1E293B"/>
  <rect x="165" y="146" width="78" height="42" rx="8" fill="#1E293B"/>
  <rect x="265" y="146" width="78" height="42" rx="8" fill="#1E293B"/>
  <rect x="368" y="138" width="46" height="92" rx="4" fill="#0284C7"/>
  <!-- Commuters waiting with rolling suitcase -->
  <circle cx="515" cy="168" r="20" fill="#1E293B"/>
  <rect x="495" y="192" width="40" height="68" rx="8" fill="#334155"/>
  <rect x="546" y="218" width="34" height="46" rx="5" fill="#EF4444"/>
  <line x1="552" y1="196" x2="552" y2="218" stroke="#475569" stroke-width="4"/>
  <!-- Digital departure board -->
  <rect x="445" y="38" width="155" height="58" rx="6" fill="#0F172A"/>
  <text x="522" y="64" font-family="monospace" font-size="14" fill="#FACC15" text-anchor="middle">MILANO C. 09:15</text>
  <text x="522" y="84" font-family="monospace" font-size="12" fill="#4ADE80" text-anchor="middle">ON TIME - PLAT 4</text>
</svg>`;

export const SEED_LR_GROUPS: LRStimulusGroup[] = [
  // PART 1: Photographs
  {
    id: 'lr-p1-g1',
    part: 1,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'US',
    svgScene: SVG_BOARDROOM,
    audioScript:
      '(A) A man is pointing at a chart on the wall. (B) All of the chairs around the table are unoccupied. (C) A presenter is hanging a picture frame. (D) People are packing laptops into briefcases.',
    questions: [
      {
        id: 'lr-p1-q1',
        groupId: 'lr-p1-g1',
        part: 1,
        section: 'listening',
        questionNumber: 1,
        stem: 'Look at the photograph and select the statement that best describes what you see.',
        choices: [
          '(A) A man is pointing at a chart on the wall.',
          '(B) All of the chairs around the table are unoccupied.',
          '(C) A presenter is hanging a picture frame.',
          '(D) People are packing laptops into briefcases.',
        ],
        correctIndex: 0,
        explanationEn:
          'The standing presenter is gesturing directly toward the bar chart displayed on the screen while colleagues sit at the conference table.',
        explanationIt:
          'Il relatore in piedi sta indicando il grafico a barre sullo schermo mentre i colleghi sono seduti al tavolo. Attenzione a "unoccupied" (libere/vuote) in (B)!',
        italianTrapNote:
          'Part 1 trap: Present Continuous passive/action verbs ("is hanging" vs "is hanging on the wall").',
        grammarTag: 'Part 1 • Workplace Action',
      },
    ],
  },
  {
    id: 'lr-p1-g2',
    part: 1,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'UK',
    svgScene: SVG_WAREHOUSE,
    audioScript:
      '(A) A worker is driving a delivery truck out of the garage. (B) Boxes have been stacked on storage shelves. (C) Safety helmets are lined up on the floor. (D) Two employees are lifting a wooden crate together.',
    questions: [
      {
        id: 'lr-p1-q2',
        groupId: 'lr-p1-g2',
        part: 1,
        section: 'listening',
        questionNumber: 2,
        stem: 'Look at the photograph and select the statement that best describes what you see.',
        choices: [
          '(A) A worker is driving a delivery truck out of the garage.',
          '(B) Boxes have been stacked on storage shelves.',
          '(C) Safety helmets are lined up on the floor.',
          '(D) Two employees are lifting a wooden crate together.',
        ],
        correctIndex: 1,
        explanationEn:
          '"Have been stacked" (Present Perfect Passive) accurately describes the completed state of the cardboard boxes arranged on the warehouse racks.',
        explanationIt:
          '"Have been stacked" descrive lo stato risultante delle scatole impilate sugli scaffali. Molto frequente nel TOEIC Part 1 per oggetti inanimati!',
        italianTrapNote:
          'Distinguish "are being stacked" (qualcuno le sta impilando ora) from "have been stacked" (sono già impilate).',
        grammarTag: 'Part 1 • Passive State',
      },
    ],
  },

  // PART 2: Question-Response (3 choices!)
  {
    id: 'lr-p2-g1',
    part: 2,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'AU',
    audioScript:
      'Question: When is the revised budget proposal due? (A) Actually, Ms. Conti extended the deadline to Friday. (B) At the regional branch in Turin. (C) Yes, the budget was approved.',
    questions: [
      {
        id: 'lr-p2-q3',
        groupId: 'lr-p2-g1',
        part: 2,
        section: 'listening',
        questionNumber: 3,
        stem: 'Listen to the question and three responses. Choose the best response.',
        choices: [
          '(A) Actually, Ms. Conti extended the deadline to Friday.',
          '(B) At the regional branch in Turin.',
          '(C) Yes, the budget was approved.',
        ],
        correctIndex: 0,
        explanationEn:
          'A "When" question cannot be answered with "Yes/No" (eliminating C) or a location (eliminating B). "Actually..." introduces an indirect time update ("Friday").',
        explanationIt:
          'Risposta indiretta classica ETS! Nota il falso amico "Actually" = "In realtà / A dire il vero" (NON "attualmente", che in inglese si dice "currently"!).',
        italianTrapNote: 'False friend alert: "Actually" = in realtà (NOT "attualmente").',
        grammarTag: 'Part 2 • Indirect Time Response',
      },
    ],
  },
  {
    id: 'lr-p2-g2',
    part: 2,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'CA',
    audioScript:
      'Question: Would Tuesday afternoon be convenient for the client demonstration? (A) For twenty minutes. (B) Let me check Dr. Ferri’s calendar first. (C) It’s a very cheap software package.',
    questions: [
      {
        id: 'lr-p2-q4',
        groupId: 'lr-p2-g2',
        part: 2,
        section: 'listening',
        questionNumber: 4,
        stem: 'Listen to the question and three responses. Choose the best response.',
        choices: [
          '(A) For twenty minutes.',
          '(B) Let me check Dr. Ferri’s calendar first.',
          '(C) It’s a very cheap software package.',
        ],
        correctIndex: 1,
        explanationEn:
          '"Convenient" in English means suitable/practical for one’s schedule, not inexpensive! Choice (C) is a classic false-friend distractor.',
        explanationIt:
          'Trappola d’oro per italiani! In inglese "convenient" significa "comodo / pratico per gli orari", MAI "economico / conveniente di prezzo" (per cui si usa affordable / good value — ecco perché (C) è un distrattore!).',
        italianTrapNote: 'False friend: "convenient" = comodo/pratico, NOT economico.',
        grammarTag: 'Part 2 • Scheduling & False Friends',
      },
    ],
  },
  {
    id: 'lr-p2-g3',
    part: 2,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'US',
    audioScript:
      'Question: Why didn’t the shipment leave the Milan depot this morning? (A) By express courier. (B) Customs documentation was still pending. (C) Next to loading bay four.',
    questions: [
      {
        id: 'lr-p2-q5',
        groupId: 'lr-p2-g3',
        part: 2,
        section: 'listening',
        questionNumber: 5,
        stem: 'Listen to the question and three responses. Choose the best response.',
        choices: [
          '(A) By express courier.',
          '(B) Customs documentation was still pending.',
          '(C) Next to loading bay four.',
        ],
        correctIndex: 1,
        explanationEn:
          'ETS frequently answers "Why" questions without starting with "Because", stating the cause directly.',
        explanationIt:
          'Nel TOEIC Part 2 quasi nessuna risposta giusta a "Why...?" inizia con "Because": viene enunciata direttamente la causa ("La documentazione doganale era ancora in sospeso").',
        grammarTag: 'Part 2 • Causal Question',
      },
    ],
  },

  // PART 3: Multi-Speaker Conversation + Visual Graphic Question
  {
    id: 'lr-p3-g1',
    part: 3,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'UK',
    audioScript:
      'Woman (UK): Hi Marco, we just received the attendee numbers for Thursday’s Clean-Energy Symposium. Over 140 engineers have registered, so the Newton Room won’t be large enough.\nMan (US): Good catch, Elena. Let’s look at the venue directory. We still need dual-screen projection, and our catering budget is capped at 1,800 euros.\nWoman (UK): Right—the Volta Hall holds 220 people, has dual projectors, and falls within our budget. The Marconi Auditorium is way over budget.\nMan (US): Perfect. Could you call the facilities desk to switch our booking before noon?',
    visualGraphic: {
      title: ' Bovisa Conference Center — Room Directory',
      headers: ['Room Name', 'Capacity', 'AV Equipment', 'Full-Day Rate'],
      rows: [
        ['Galileo Suite', '90', 'Single Projector', '€950'],
        ['Newton Room', '120', 'Dual Projectors', '€1,300'],
        ['Volta Hall', '220', 'Dual Projectors', '€1,750'],
        ['Marconi Auditorium', '350', 'LED Stage Wall', '€2,600'],
      ],
    },
    questions: [
      {
        id: 'lr-p3-q6',
        groupId: 'lr-p3-g1',
        part: 3,
        section: 'listening',
        questionNumber: 6,
        stem: 'Why do the speakers need to change their room reservation?',
        choices: [
          '(A) A projector in the original room is broken.',
          '(B) Registration exceeded the room’s seating capacity.',
          '(C) The symposium date was moved to Friday.',
          '(D) The catering vendor canceled an order.',
        ],
        correctIndex: 1,
        explanationEn:
          'The woman states that over 140 engineers registered, making the 120-seat Newton Room too small.',
        explanationIt:
          'Oltre 140 ingegneri si sono iscritti, superando la capienza della Newton Room (120 posti).',
        grammarTag: 'Part 3 • Detail & Cause',
      },
      {
        id: 'lr-p3-q7',
        groupId: 'lr-p3-g1',
        part: 3,
        section: 'listening',
        questionNumber: 7,
        stem: 'Look at the graphic. How much will the speakers pay for the newly selected room?',
        choices: ['(A) €950', '(B) €1,300', '(C) €1,750', '(D) €2,600'],
        correctIndex: 2,
        explanationEn:
          'They choose Volta Hall (capacity 220, dual projectors, under €1,800), which costs €1,750 in the table.',
        explanationIt:
          'Incrociando l’audio ("Volta Hall") con la tabella visiva, la tariffa giornaliera corrispondente è €1,750.',
        grammarTag: 'Part 3 • Graphic Integration',
      },
      {
        id: 'lr-p3-q8',
        groupId: 'lr-p3-g1',
        part: 3,
        section: 'listening',
        questionNumber: 8,
        stem: 'What will the woman most likely do next?',
        choices: [
          '(A) Print name badges for attendees.',
          '(B) Contact the facilities desk to update the booking.',
          '(C) Request an increase in the catering budget.',
          '(D) Send slides to the keynote speaker.',
        ],
        correctIndex: 1,
        explanationEn:
          'At the end of the conversation, the man asks her to call the facilities desk before noon.',
        explanationIt:
          'Le domande su "What will X do next?" trovano quasi sempre risposta nell’ultima battuta del dialogo.',
        grammarTag: 'Part 3 • Next Action',
      },
    ],
  },

  // PART 4: Monologue Talk + Visual Schedule
  {
    id: 'lr-p4-g1',
    part: 4,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'US',
    audioScript:
      'Attention all R&D staff at Solari Robotics. Starting Monday, shuttle bus routes from Milano Porta Garibaldi will follow our summer timetable. Please note that while the 8:00 and 8:30 shuttles will run as usual, the 9:00 express bus is temporarily suspended due to roadwork along Viale Fulvio Testi; passengers who normally take that departure should board the 9:15 local shuttle instead. Remember to tap your employee badge upon boarding so operations can track ridership accurately.',
    visualGraphic: {
      title: 'Morning Employee Shuttle Departures',
      headers: ['Departure', 'Route Code', 'Service Type'],
      rows: [
        ['08:00', 'SR-101', 'Express Direct'],
        ['08:30', 'SR-102', 'Local Stops'],
        ['09:00', 'SR-103', 'Express Direct'],
        ['09:15', 'SR-104', 'Local Stops'],
      ],
    },
    questions: [
      {
        id: 'lr-p4-q9',
        groupId: 'lr-p4-g1',
        part: 4,
        section: 'listening',
        questionNumber: 9,
        stem: 'Who is the intended audience for this announcement?',
        choices: [
          '(A) City road-maintenance crews',
          '(B) Job applicants visiting for interviews',
          '(C) Research and development employees',
          '(D) Public transit ticket inspectors',
        ],
        correctIndex: 2,
        explanationEn: 'The speaker opens with "Attention all R&D staff at Solari Robotics."',
        explanationIt: 'L’annuncio si apre rivolgendosi esplicitamente a "all R&D staff" (personale Ricerca e Sviluppo).',
        grammarTag: 'Part 4 • Audience Identification',
      },
      {
        id: 'lr-p4-q10',
        groupId: 'lr-p4-g1',
        part: 4,
        section: 'listening',
        questionNumber: 10,
        stem: 'Look at the graphic. Which route code is temporarily suspended?',
        choices: ['(A) SR-101', '(B) SR-102', '(C) SR-103', '(D) SR-104'],
        correctIndex: 2,
        explanationEn:
          'The speaker states the "9:00 express bus is temporarily suspended", which corresponds to Route Code SR-103.',
        explanationIt: 'La corsa delle 09:00 Express Direct corrisponde nella tabella al codice SR-103.',
        grammarTag: 'Part 4 • Graphic Integration',
      },
      {
        id: 'lr-p4-q11',
        groupId: 'lr-p4-g1',
        part: 4,
        section: 'listening',
        questionNumber: 11,
        stem: 'What are listeners reminded to do when getting on the bus?',
        choices: [
          '(A) Reserve a seat through an app',
          '(B) Scan their company ID badge',
          '(C) Pay the driver in cash',
          '(D) Sit in the rear section',
        ],
        correctIndex: 1,
        explanationEn: '"Tap your employee badge upon boarding" paraphrases scanning their company ID badge.',
        explanationIt: 'Parafrasi tipica ETS: "tap your employee badge" → "scan their company ID badge".',
        grammarTag: 'Part 4 • Paraphrase Detail',
      },
    ],
  },

  // PART 5: Incomplete Sentences (High-Speed Grammar & L1 Traps)
  {
    id: 'lr-p5-g1',
    part: 5,
    section: 'reading',
    packId: 'starter-pack-1',
    questions: [
      {
        id: 'lr-p5-q12',
        groupId: 'lr-p5-g1',
        part: 5,
        section: 'reading',
        questionNumber: 12,
        stem: 'Final approval of the supplier contract depends _______ the results of tomorrow’s quality audit.',
        choices: ['(A) from', '(B) on', '(C) at', '(D) with'],
        correctIndex: 1,
        explanationEn: 'In English, the verb "depend" collocates strictly with "on" or "upon", never "from".',
        explanationIt:
          'Calco italiano classico ("dipendere DA" → ❌ depend from)! In inglese è SEMPRE "depend on / upon".',
        italianTrapNote: 'Preposition calque: Italian "dipendere da" -> English "depend ON".',
        grammarTag: 'Part 5 • Preposition Collocation',
      },
      {
        id: 'lr-p5-q13',
        groupId: 'lr-p5-g1',
        part: 5,
        section: 'reading',
        questionNumber: 13,
        stem: 'Ms. Rinaldi _______ the quarterly logistics report before the board convened at 10:00 A.M. yesterday.',
        choices: [
          '(A) has finalized',
          '(B) had finalized',
          '(C) finalizes',
          '(D) will finalize',
        ],
        correctIndex: 1,
        explanationEn:
          'Past Perfect ("had finalized") is required for an action completed prior to a specific finished past event ("before the board convened... yesterday").',
        explanationIt:
          'Con un riferimento passato concluso ("yesterday") + "before + Past Simple", il Present Perfect ("has finalized") è vietato in inglese! Serve il Past Perfect ("had finalized").',
        italianTrapNote: 'Tense trap: Never use Present Perfect with "yesterday".',
        grammarTag: 'Part 5 • Verb Tense & Aspect',
      },
      {
        id: 'lr-p5-q14',
        groupId: 'lr-p5-g1',
        part: 5,
        section: 'reading',
        questionNumber: 14,
        stem: 'All laboratory visitors must wear _______ eyewear while touring the battery-testing wing.',
        choices: ['(A) protect', '(B) protection', '(C) protective', '(D) protectively'],
        correctIndex: 2,
        explanationEn:
          'An adjective ("protective") is needed before the uncountable noun "eyewear". Solve word-family items in <10 seconds without reading the whole sentence!',
        explanationIt:
          'Davanti al sostantivo "eyewear" serve l’aggettivo "protective" (suffisso -ive). Risolvibile in 5 secondi guardando solo la struttura grammaticale!',
        grammarTag: 'Part 5 • Word Family (POS)',
      },
      {
        id: 'lr-p5-q15',
        groupId: 'lr-p5-g1',
        part: 5,
        section: 'reading',
        questionNumber: 15,
        stem: '_______ the unexpected rail strike, nearly ninety percent of exhibitors arrived on schedule.',
        choices: ['(A) Although', '(B) Despite', '(C) Even though', '(D) Whereas'],
        correctIndex: 1,
        explanationEn:
          '"The unexpected rail strike" is a noun phrase (no conjugated verb), so it requires the preposition "Despite" (or "In spite of"), not conjunctions like "Although".',
        explanationIt:
          'Dopo lo spazio c’è un sintagma nominale ("the unexpected rail strike", senza verbo coniugato): serve la preposizione "Despite", non la congiunzione "Although"!',
        grammarTag: 'Part 5 • Connectors (Despite vs Although)',
      },
    ],
  },

  // PART 6: Text Completion (4 questions incl. Sentence Insertion!)
  {
    id: 'lr-p6-g1',
    part: 6,
    section: 'reading',
    packId: 'starter-pack-1',
    passages: [
      {
        label: 'Questions 16–19 refer to the following internal memo.',
        docType: 'memo',
        headerMeta: 'TO: All Engineering Staff | FROM: IT Security | DATE: October 14 | SUBJECT: Two-Factor Hardware Keys',
        body: `Beginning November 1, Brera Microelectronics will transition from SMS login codes to physical USB security keys for all cloud repositories. Recent industry audits show that hardware authentication is significantly more **[16]** against phishing attempts than text-message verification.\n\n**[17]**. Distribution booths will operate on the third-floor atrium from October 20 through October 24 between 9:00 A.M. and 4:00 P.M. Please bring your staff ID card to sign for both a primary key and a backup key.\n\nEmployees working **[18]** from partner sites in Munich or Lyon will receive their keys via registered courier next week. Once your parcel arrives, you **[19]** activate your key within 48 hours using the self-service portal.`,
      },
    ],
    questions: [
      {
        id: 'lr-p6-q16',
        groupId: 'lr-p6-g1',
        part: 6,
        section: 'reading',
        questionNumber: 16,
        stem: 'Select the best word for blank [16].',
        choices: ['(A) reliable', '(B) optional', '(C) temporary', '(D) reluctant'],
        correctIndex: 0,
        explanationEn: '"More reliable against phishing attempts" fits the security upgrade rationale.',
        explanationIt: '"Reliable" (affidabile) è l’unico aggettivo coerente col motivo del passaggio alle chiavi hardware.',
        grammarTag: 'Part 6 • Contextual Vocabulary',
      },
      {
        id: 'lr-p6-q17',
        groupId: 'lr-p6-g1',
        part: 6,
        section: 'reading',
        questionNumber: 17,
        stem: 'Select the best sentence to insert at [17].',
        choices: [
          '(A) However, the company cafeteria will remain closed on Monday.',
          '(B) Every Milan-based employee will need to collect a kit in person later this month.',
          '(C) SMS verification was first introduced five years ago.',
          '(D) Several software licenses expired at the end of September.',
        ],
        correctIndex: 1,
        explanationEn:
          'Sentence (B) introduces in-person collection in Milan, connecting seamlessly to "Distribution booths will operate on the third-floor atrium..." and contrasting with remote employees in paragraph 3.',
        explanationIt:
          'Domanda di Sentence Insertion! La frase (B) anticipa il ritiro di persona a Milano, collegandosi ai banchetti nell’atrio e contrastando col paragrafo successivo sui dipendenti da remoto.',
        grammarTag: 'Part 6 • Sentence Insertion',
      },
      {
        id: 'lr-p6-q18',
        groupId: 'lr-p6-g1',
        part: 6,
        section: 'reading',
        questionNumber: 18,
        stem: 'Select the best word for blank [18].',
        choices: ['(A) remote', '(B) remotely', '(C) remoteness', '(D) remoter'],
        correctIndex: 1,
        explanationEn: 'The adverb "remotely" modifies the participle "working" ("working remotely").',
        explanationIt: 'Per modificare il verbo/participio "working" serve l’avverbio in -ly: "working remotely".',
        grammarTag: 'Part 6 • Adverb Modifier',
      },
      {
        id: 'lr-p6-q19',
        groupId: 'lr-p6-g1',
        part: 6,
        section: 'reading',
        questionNumber: 19,
        stem: 'Select the best word for blank [19].',
        choices: ['(A) must', '(B) would', '(C) had', '(D) used to'],
        correctIndex: 0,
        explanationEn: '"You must activate your key within 48 hours" expresses mandatory compliance after a future "Once..." clause.',
        explanationIt: 'Dopo "Once your parcel arrives" (valore futuro), "must" esprime l’obbligo procedurale entro 48 ore.',
        grammarTag: 'Part 6 • Modal Verbs',
      },
    ],
  },

  // PART 7: Double Passage Reading Comprehension (Cross-Document Synthesis!)
  {
    id: 'lr-p7-g1',
    part: 7,
    section: 'reading',
    packId: 'starter-pack-1',
    passages: [
      {
        label: 'Passage 1: Service Notice — Lombardy Tech Park Coworking',
        docType: 'notice',
        headerMeta: 'Updated Membership Tiers — Effective April 1',
        body: `Lombardy Tech Park offers flexible workspace solutions next to Milano Bovisa Station:\n\n• Flex Desk (€190/month): Access Mon–Fri, 8:30 A.M.–7:00 P.M., 4 hours of meeting-room credits per month, high-speed Wi-Fi.\n• Dedicated Studio Desk (€310/month): 24/7 badge access, lockable cabinet, 12 hours of meeting-room credits per month, complimentary printing (up to 300 pages).\n• Team Pod (€980/month for up to 4 members): Private glass office, 24/7 access, unlimited meeting-room booking, registered business mail handling.\n\nNote: Existing members who upgrade to a higher tier before March 20 receive a 15% discount on their first two months at the new rate.`,
      },
      {
        label: 'Passage 2: Email',
        docType: 'email',
        headerMeta: 'From: Chiara Bellini <c.bellini@navigli-ai.it> | To: Membership Desk | Date: March 14',
        body: `Dear Membership Team,\n\nI have held a Flex Desk plan since January, and the space has been wonderful. However, starting in April I will be collaborating regularly on late-evening calls with our research partners in Boston, so closing at 7:00 P.M. no longer works for me. Since I work solo and only need around ten hours of meeting-room time each month for local client briefings, moving up one level makes the most sense.\n\nPlease process this change starting April 1 and confirm the monthly fee that will appear on my April invoice.\n\nBest regards,\nChiara Bellini`,
      },
    ],
    questions: [
      {
        id: 'lr-p7-q20',
        groupId: 'lr-p7-g1',
        part: 7,
        section: 'reading',
        questionNumber: 20,
        stem: 'Why does Ms. Bellini want to change her membership plan?',
        choices: [
          '(A) She hired three new employees for her startup.',
          '(B) She needs access to the building after 7:00 P.M.',
          '(C) She requires registered business mail handling.',
          '(D) She prints more than 500 pages every month.',
        ],
        correctIndex: 1,
        explanationEn:
          'She mentions having late-evening calls with Boston partners, so the Flex Desk’s 7:00 P.M. closing time is too early.',
        explanationIt:
          'Nell’email spiega di dover fare call serali con Boston dopo le 19:00, quindi le serve accesso 24/7.',
        grammarTag: 'Part 7 • Detail & Motivation',
      },
      {
        id: 'lr-p7-q21',
        groupId: 'lr-p7-g1',
        part: 7,
        section: 'reading',
        questionNumber: 21,
        stem: 'Which plan is Ms. Bellini requesting for April?',
        choices: [
          '(A) Flex Desk',
          '(B) Dedicated Studio Desk',
          '(C) Team Pod',
          '(D) Daily Visitor Pass',
        ],
        correctIndex: 1,
        explanationEn:
          '"Moving up one level" from Flex Desk, working solo, needing 24/7 access and ~10 meeting-room hours matches Dedicated Studio Desk (12 hours included).',
        explanationIt:
          'Sintesi tra i due testi: "moving up one level" rispetto a Flex Desk + accesso 24/7 + 12 ore sala riunioni = Dedicated Studio Desk.',
        grammarTag: 'Part 7 • Cross-Passage Inference',
      },
      {
        id: 'lr-p7-q22',
        groupId: 'lr-p7-g1',
        part: 7,
        section: 'reading',
        questionNumber: 22,
        stem: 'What amount should appear on Ms. Bellini’s April invoice?',
        choices: ['(A) €190.00', '(B) €263.50', '(C) €310.00', '(D) €833.00'],
        correctIndex: 1,
        explanationEn:
          'Her email is sent on March 14 (before the March 20 deadline in Passage 1), qualifying her for 15% off €310 = €310 × 0.85 = €263.50!',
        explanationIt:
          'Domanda incrociata classica da punteggio 850+: invia l’email il 14 marzo (prima della scadenza del 20 marzo nel Passage 1), ottenendo il 15% di sconto su €310 → €263,50!',
        grammarTag: 'Part 7 • Multi-Passage Date/Price Calculation',
      },
    ],
  },

  // EXTRA PART 2 & PART 5 & PART 7 TRIPLE PASSAGE FOR RICHER MINI-TESTS & FULL TESTS
  {
    id: 'lr-p2-g4',
    part: 2,
    section: 'listening',
    packId: 'starter-pack-1',
    accent: 'UK',
    audioScript:
      'Question: Haven’t the solar inverters arrived at the Bergamo warehouse yet? (A) No, customs clearance took longer than expected. (B) Yes, I inverted the chart colors. (C) Every Tuesday morning at nine.',
    questions: [
      {
        id: 'lr-p2-q23',
        groupId: 'lr-p2-g4',
        part: 2,
        section: 'listening',
        questionNumber: 23,
        stem: 'Listen to the negative question and three responses. Choose the best response.',
        choices: [
          '(A) No, customs clearance took longer than expected.',
          '(B) Yes, I inverted the chart colors.',
          '(C) Every Tuesday morning at nine.',
        ],
        correctIndex: 0,
        explanationEn:
          'In English negative questions ("Haven’t they arrived yet?"), "No" means "No, they haven’t arrived", regardless of how the question was phrased!',
        explanationIt:
          'Attenzione alle domande negative inglesi ("Haven’t they arrived?"): in inglese si risponde "No" se NON sono arrivati (al contrario dell’uso colloquiale ambiguo!). (B) usa il suono simile "inverted" come trappola fonetica.',
        italianTrapNote: 'Negative question logic + similar-sounding word trap ("inverters" vs "inverted").',
        grammarTag: 'Part 2 • Negative Question',
      },
    ],
  },
  {
    id: 'lr-p5-g2',
    part: 5,
    section: 'reading',
    packId: 'starter-pack-1',
    questions: [
      {
        id: 'lr-p5-q24',
        groupId: 'lr-p5-g2',
        part: 5,
        section: 'reading',
        questionNumber: 24,
        stem: 'Before _______ the cleanroom, technicians must place all mobile devices in anti-static lockers.',
        choices: ['(A) enter', '(B) entered', '(C) entering', '(D) to enter'],
        correctIndex: 2,
        explanationEn:
          'After prepositions/conjunctions like "Before / After / Upon / While" without a subject, use the -ing form ("Before entering").',
        explanationIt:
          'In italiano diciamo "Prima DI entrare" (infinito), ma in inglese dopo preposizione ("Before / After / Without") va SEMPRE la forma in -ing ("Before entering", MAI "Before to enter")!',
        italianTrapNote: 'Italian infinitive calque: "Prima di entrare" -> "Before ENTERING" (never "Before to enter").',
        grammarTag: 'Part 5 • Gerund After Preposition',
      },
      {
        id: 'lr-p5-q25',
        groupId: 'lr-p5-g2',
        part: 5,
        section: 'reading',
        questionNumber: 25,
        stem: 'The newly installed laser cutter operates _______ more quietly than the previous model.',
        choices: ['(A) very', '(B) much', '(C) so', '(D) many'],
        correctIndex: 1,
        explanationEn:
          'Comparative adverbs/adjectives ("more quietly") are intensified with "much / far / considerably / significantly", never with "very".',
        explanationIt:
          'Davanti a un comparativo ("more quietly / faster") non si può MAI usare "very": si usa "much / far / значительно (considerably)".',
        grammarTag: 'Part 5 • Comparative Intensifier',
      },
      {
        id: 'lr-p5-q26',
        groupId: 'lr-p5-g2',
        part: 5,
        section: 'reading',
        questionNumber: 26,
        stem: 'Should you _______ any discrepancies on your travel reimbursement form, contact Accounting within five business days.',
        choices: ['(A) notice', '(B) noticed', '(C) noticing', '(D) notices'],
        correctIndex: 0,
        explanationEn:
          'Inverted First Conditional ("Should you notice..." = "If you should notice...") always takes the bare infinitive ("notice").',
        explanationIt:
          'Costruzione formale da TOEIC alto punteggio: "Should you + forma base" sostituisce "If you..." nelle comunicazioni aziendali!',
        grammarTag: 'Part 5 • Inverted Conditional (Should)',
      },
      {
        id: 'lr-p5-q27',
        groupId: 'lr-p5-g2',
        part: 5,
        section: 'reading',
        questionNumber: 27,
        stem: 'The board praised Chief Architect Elena Rossi, _______ sustainable façade design won the European Green Award.',
        choices: ['(A) who', '(B) whom', '(C) whose', '(D) which'],
        correctIndex: 2,
        explanationEn:
          'Possessive relative pronoun "whose" links the person ("Elena Rossi") directly to the noun phrase she owns ("sustainable façade design").',
        explanationIt:
          'Davanti a un sostantivo posseduto senza articolo ("___ sustainable façade design" = il cui progetto) serve il relativo possessivo "whose".',
        grammarTag: 'Part 5 • Relative Pronouns (Whose)',
      },
    ],
  },
  {
    id: 'lr-p7-g2-triple',
    part: 7,
    section: 'reading',
    packId: 'starter-pack-1',
    passages: [
      {
        label: 'Passage 1 of 3: Procurement Policy Excerpt — AlpiMed Devices',
        docType: 'memo',
        headerMeta: 'Policy FIN-204: Expedited Prototyping Orders',
        body: `Engineering teams ordering custom 3D-printed enclosures may request rush fabrication:\n• Standard Turnaround (7 business days): €0 surcharge\n• Priority 48-Hour Turnaround: +€120 flat fee (waived automatically for orders exceeding €800 before tax)\n• Overnight Courier Delivery to Turin or Milan Labs: +€35\n\nAll rush orders above €600 require digital sign-off from a Department Director.`,
      },
      {
        label: 'Passage 2 of 3: Quote #Q-9041 — VelocePrint S.r.l.',
        docType: 'schedule',
        headerMeta: 'Client: AlpiMed R&D (Milan Lab) | Date: June 3',
        body: `Item 1: 10× Polycarbonate Sensor Housings @ €55.00 = €550.00\nItem 2: 6× Titanium Mounting Brackets @ €50.00 = €300.00\nSubtotal (Parts): €850.00\nSelected Turnaround: Priority 48-Hour (€0.00 — threshold met)\nDelivery Method: Overnight Courier to Milan Lab (€35.00)\nTotal Pre-Tax Quote: €885.00`,
      },
      {
        label: 'Passage 3 of 3: Internal Chat Message',
        docType: 'chat',
        headerMeta: 'Luca Moretti (Lead Mechanical Engineer) -> Dr. Sara Villa (R&D Director) — June 3, 11:20 A.M.',
        body: `Hi Sara — VelocePrint just sent Quote #Q-9041 so we can test the new housings before Friday’s clinical demo. Because the total exceeds €600 and uses 48-hour rush turnaround, the portal won’t let me submit it without your approval click. Could you sign off before 2:00 P.M. today?`,
      },
    ],
    questions: [
      {
        id: 'lr-p7-q28',
        groupId: 'lr-p7-g2-triple',
        part: 7,
        section: 'reading',
        questionNumber: 28,
        stem: 'Why was the €120 Priority 48-Hour fee waived on Quote #Q-9041?',
        choices: [
          '(A) AlpiMed is a first-time customer of VelocePrint.',
          '(B) The parts subtotal exceeded €800 before tax.',
          '(C) Delivery is going to the Turin laboratory.',
          '(D) Standard 7-day turnaround was selected instead.',
        ],
        correctIndex: 1,
        explanationEn:
          'Passage 1 states the €120 fee is waived for orders exceeding €800 before tax, and Passage 2 shows a €850.00 parts subtotal.',
        explanationIt:
          'Sintesi Passage 1 + Passage 2: la tariffa express da €120 è azzerata perché il subtotale pezzi (€850) supera la soglia di €800.',
        grammarTag: 'Part 7 • Triple-Passage Synthesis',
      },
      {
        id: 'lr-p7-q29',
        groupId: 'lr-p7-g2-triple',
        part: 7,
        section: 'reading',
        questionNumber: 29,
        stem: 'Why did Mr. Moretti message Dr. Villa?',
        choices: [
          '(A) To report defective titanium brackets.',
          '(B) To ask whether to switch to standard shipping.',
          '(C) To obtain mandatory director authorization on the portal.',
          '(D) To postpone Friday’s clinical demonstration.',
        ],
        correctIndex: 2,
        explanationEn:
          'Per Policy FIN-204 (Passage 1), rush orders over €600 require a Department Director’s digital sign-off, which Luca requests in Passage 3.',
        explanationIt:
          'Collegamento Passage 1 + Passage 3: sopra €600 serve la firma digitale del Direttore di Dipartimento ("digital sign-off").',
        grammarTag: 'Part 7 • Triple-Passage Purpose',
      },
      {
        id: 'lr-p7-q30',
        groupId: 'lr-p7-g2-triple',
        part: 7,
        section: 'reading',
        questionNumber: 30,
        stem: 'How many individual hardware pieces are included in Quote #Q-9041?',
        choices: ['(A) 6', '(B) 10', '(C) 16', '(D) 55'],
        correctIndex: 2,
        explanationEn: '10 Sensor Housings + 6 Titanium Mounting Brackets = 16 pieces in total.',
        explanationIt: '10 involucri + 6 staffe in titanio = 16 componenti totali.',
        grammarTag: 'Part 7 • Quantitative Detail',
      },
    ],
  },
];

// ALL 11 OFFICIAL ETS TOEIC SPEAKING TASKS (Q1-Q11)
const SUMMIT_AGENDA_TABLE = {
  title: 'Milan Sustainable Engineering Forum — Tuesday, May 12 (Politecnico Campus)',
  headers: ['Time', 'Session Title', 'Speaker', 'Location'],
  rows: [
    ['09:00 – 09:45', 'Registration & Welcome Coffee', 'Organizing Committee', 'Main Atrium'],
    ['10:00 – 11:15', 'Keynote: Grid-Scale Battery Storage', 'Dr. Hannah Lindqvist', 'Auditorium A'],
    ['11:30 – 12:45', 'Workshop: Urban Micro-Mobility Design', 'Prof. Matteo Ferri', 'Room B-204 (Moved from B-101)*'],
    ['12:45 – 14:00', 'Networking Buffet Lunch (Vegetarian included)', 'All Delegates', 'Terrace Hall'],
    ['14:15 – 15:45', 'Panel: AI in Smart Manufacturing (2 sessions)', 'Industry Leads', 'Auditorium A'],
    ['16:00 – 17:15', 'Workshop: Hydrogen Fuel-Cell Testing', 'Dr. Kenji Sato', 'Lab C-12'],
  ],
  footerNote: '*Note: Prof. Ferri’s 11:30 workshop was relocated from Room B-101 to Room B-204 due to AV upgrades.',
};

export const SEED_SPEAKING_TASKS: SpeakingTaskSpec[] = [
  {
    id: 'spk-q1',
    packId: 'starter-pack-1',
    questionNumber: 1,
    category: 'read_aloud',
    title: 'Q1 • Read a Text Aloud (Airport Announcement)',
    prepSeconds: 45,
    speakSeconds: 45,
    maxRubricScore: 3,
    promptText:
      'In this part of the test, you will read aloud the text on the screen. You will have 45 seconds to prepare. Then you will have 45 seconds to read the text aloud.',
    readAloudText:
      'Welcome aboard EuroStar Flight 418 with nonstop service from Milan Malpensa to London Heathrow. Before departure, please make sure your carry-on luggage is stowed securely in the overhead compartments, under the seat in front of you, or with a cabin attendant. Complimentary refreshments, tea, and light snacks will be served once we reach cruising altitude.',
    accent: 'UK',
  },
  {
    id: 'spk-q2',
    packId: 'starter-pack-1',
    questionNumber: 2,
    category: 'read_aloud',
    title: 'Q2 • Read a Text Aloud (Museum Audio Tour)',
    prepSeconds: 45,
    speakSeconds: 45,
    maxRubricScore: 3,
    promptText:
      'Read aloud the text on the screen clearly and naturally, paying close attention to stress on lists and contrast.',
    readAloudText:
      'Thank you for visiting the Design & Innovation Gallery. Throughout the exhibition, you will discover how engineers transformed everyday materials—glass, aluminum, and recycled polymers—into award-winning household appliances. Audio guides are available in English, Italian, and German at the reception desk.',
    accent: 'US',
  },
  {
    id: 'spk-q3',
    packId: 'starter-pack-1',
    questionNumber: 3,
    category: 'describe_picture',
    title: 'Q3 • Describe a Picture (Coworking Café)',
    prepSeconds: 45,
    speakSeconds: 30,
    maxRubricScore: 3,
    promptText:
      'Describe the picture on your screen in as much detail as you can. You will have 45 seconds to prepare your response and 30 seconds to speak.',
    svgScene: SVG_CAFE_COWORK,
  },
  {
    id: 'spk-q4',
    packId: 'starter-pack-1',
    questionNumber: 4,
    category: 'describe_picture',
    title: 'Q4 • Describe a Picture (Railway Platform)',
    prepSeconds: 45,
    speakSeconds: 30,
    maxRubricScore: 3,
    promptText:
      'Describe the picture on your screen in as much detail as you can. Mention the setting, the main people/objects, and background details.',
    svgScene: SVG_STATION_PLATFORM,
  },
  {
    id: 'spk-q5',
    packId: 'starter-pack-1',
    questionNumber: 5,
    category: 'respond_questions',
    title: 'Q5 • Respond to Questions (15s)',
    prepSeconds: 3,
    speakSeconds: 15,
    maxRubricScore: 3,
    promptText:
      'Imagine that an international workplace research firm is conducting a telephone interview about study and work environments. Question 5: How often do you study or work outside your home, and where do you usually go?',
    audioPromptScript:
      'How often do you study or work outside your home, and where do you usually go?',
    accent: 'US',
  },
  {
    id: 'spk-q6',
    packId: 'starter-pack-1',
    questionNumber: 6,
    category: 'respond_questions',
    title: 'Q6 • Respond to Questions (15s)',
    prepSeconds: 3,
    speakSeconds: 15,
    maxRubricScore: 3,
    promptText:
      'Question 6: What time of day are you most productive when working on complex technical tasks, and why?',
    audioPromptScript:
      'What time of day are you most productive when working on complex technical tasks, and why?',
    accent: 'US',
  },
  {
    id: 'spk-q7',
    packId: 'starter-pack-1',
    questionNumber: 7,
    category: 'respond_questions',
    title: 'Q7 • Respond to Questions (30s)',
    prepSeconds: 3,
    speakSeconds: 30,
    maxRubricScore: 3,
    promptText:
      'Question 7: If your university or company redesigned its study spaces, what single improvement would help people collaborate better? Give specific reasons.',
    audioPromptScript:
      'If your university or company redesigned its study spaces, what single improvement would help people collaborate better? Give specific reasons.',
    accent: 'US',
  },
  {
    id: 'spk-q8',
    packId: 'starter-pack-1',
    questionNumber: 8,
    category: 'respond_using_info',
    title: 'Q8 • Respond Using Schedule Info (15s)',
    infoReadSeconds: 45,
    prepSeconds: 3,
    speakSeconds: 15,
    maxRubricScore: 3,
    scheduleTable: SUMMIT_AGENDA_TABLE,
    promptText:
      'You are helping an attendee over the phone using the forum schedule below. Caller Question 8: "Hi, I’m arriving around 9:45 A.M. What is the first keynote lecture of the day, and where does it take place?"',
    audioPromptScript:
      'Hi, I am arriving around nine forty-five A.M. What is the first keynote lecture of the day, and where does it take place?',
    accent: 'CA',
  },
  {
    id: 'spk-q9',
    packId: 'starter-pack-1',
    questionNumber: 9,
    category: 'respond_using_info',
    title: 'Q9 • Respond Using Schedule Info — Change Alert (15s)',
    prepSeconds: 3,
    speakSeconds: 15,
    maxRubricScore: 3,
    scheduleTable: SUMMIT_AGENDA_TABLE,
    promptText:
      'Caller Question 9: "My printed brochure says Professor Ferri’s Urban Micro-Mobility workshop is in Room B-101 at 11:30. Is that still accurate?"',
    audioPromptScript:
      'My printed brochure says Professor Ferri’s Urban Micro-Mobility workshop is in Room B-101 at eleven thirty. Is that still accurate?',
    accent: 'CA',
  },
  {
    id: 'spk-q10',
    packId: 'starter-pack-1',
    questionNumber: 10,
    category: 'respond_using_info',
    title: 'Q10 • Respond Using All Workshops Info (30s, Prompt Played 2x)',
    prepSeconds: 3,
    speakSeconds: 30,
    playPromptTwice: true,
    maxRubricScore: 3,
    scheduleTable: SUMMIT_AGENDA_TABLE,
    promptText:
      'Caller Question 10 (Played Twice): "Could you give me all the details about the hands-on workshops scheduled throughout the day, including times, speakers, and rooms?"',
    audioPromptScript:
      'Could you give me all the details about the hands-on workshops scheduled throughout the day, including times, speakers, and rooms?',
    accent: 'CA',
  },
  {
    id: 'spk-q11',
    packId: 'starter-pack-1',
    questionNumber: 11,
    category: 'express_opinion',
    title: 'Q11 • Express an Opinion (60s — High Weight 0–5)',
    prepSeconds: 45,
    speakSeconds: 60,
    maxRubricScore: 5,
    promptText:
      'Some companies require new engineering graduates to work in the office five days a week during their first year, while others offer hybrid schedules immediately. Which approach do you think is more effective for young professionals? Give specific reasons and examples to support your opinion.',
    audioPromptScript:
      'Some companies require new engineering graduates to work in the office five days a week during their first year, while others offer hybrid schedules immediately. Which approach do you think is more effective for young professionals? Give specific reasons and examples to support your opinion.',
    accent: 'UK',
  },
];

// ALL 8 OFFICIAL ETS TOEIC WRITING TASKS (Q1-Q8)
export const SEED_WRITING_TASKS: WritingTaskSpec[] = [
  {
    id: 'wrt-q1',
    packId: 'starter-pack-1',
    questionNumber: 1,
    category: 'picture_sentence',
    title: 'Q1 • Picture Sentence (Boardroom)',
    allocatedMinutes: 8,
    maxRubricScore: 3,
    promptText:
      'Write ONE complete grammatical sentence based on the picture using BOTH mandatory words below (you may change verb tense or noun plural forms).',
    svgScene: SVG_BOARDROOM,
    mandatoryWords: ['present', 'chart'],
  },
  {
    id: 'wrt-q2',
    packId: 'starter-pack-1',
    questionNumber: 2,
    category: 'picture_sentence',
    title: 'Q2 • Picture Sentence (Warehouse)',
    allocatedMinutes: 8,
    maxRubricScore: 3,
    promptText: 'Write ONE sentence based on the picture using BOTH words below.',
    svgScene: SVG_WAREHOUSE,
    mandatoryWords: ['inspect', 'while'],
  },
  {
    id: 'wrt-q3',
    packId: 'starter-pack-1',
    questionNumber: 3,
    category: 'picture_sentence',
    title: 'Q3 • Picture Sentence (Coworking)',
    allocatedMinutes: 8,
    maxRubricScore: 3,
    promptText: 'Write ONE sentence based on the picture using BOTH words below.',
    svgScene: SVG_CAFE_COWORK,
    mandatoryWords: ['discuss', 'laptop'],
  },
  {
    id: 'wrt-q4',
    packId: 'starter-pack-1',
    questionNumber: 4,
    category: 'picture_sentence',
    title: 'Q4 • Picture Sentence (Train Platform)',
    allocatedMinutes: 8,
    maxRubricScore: 3,
    promptText: 'Write ONE sentence based on the picture using BOTH words below.',
    svgScene: SVG_STATION_PLATFORM,
    mandatoryWords: ['luggage', 'before'],
  },
  {
    id: 'wrt-q5',
    packId: 'starter-pack-1',
    questionNumber: 5,
    category: 'picture_sentence',
    title: 'Q5 • Picture Sentence (Logistics Racks)',
    allocatedMinutes: 8,
    maxRubricScore: 3,
    promptText: 'Write ONE sentence based on the picture using BOTH words below.',
    svgScene: SVG_WAREHOUSE,
    mandatoryWords: ['although', 'shelf'],
  },
  {
    id: 'wrt-q6',
    packId: 'starter-pack-1',
    questionNumber: 6,
    category: 'email_response',
    title: 'Q6 • Respond to a Written Request — Supplier Issue (10m)',
    allocatedMinutes: 10,
    maxRubricScore: 4,
    promptText:
      'Read the email below. You have 10 minutes to write a professional response addressing all three directives.',
    sourceEmail: {
      from: 'Laura Vance, Customer Success <l.vance@nordiclab-equip.com>',
      to: 'Procurement Office <procurement@polimi-spinlab.it>',
      subject: 'Delivery #NL-4829 — Oscilloscope Shipment Follow-Up',
      sent: 'May 6, 10:14 A.M.',
      body: `Dear Procurement Team,\n\nOur courier records show that four digital oscilloscopes (Order #NL-4829) were delivered to your Milan laboratory yesterday afternoon. We would like to ensure everything arrived in working order before we issue the final invoice.\n\nPlease let us know if you experienced any issues with the shipment or documentation, and feel free to reach out if your technicians need calibration training.\n\nSincerely,\nLaura Vance`,
    },
    directivesChecklist: [
      'Confirm receipt of the shipment, but report ONE specific problem with one of the units.',
      'Ask TWO questions about scheduling the calibration training session.',
      'Request an updated delivery timeline for a replacement unit before the invoice is finalized.',
    ],
  },
  {
    id: 'wrt-q7',
    packId: 'starter-pack-1',
    questionNumber: 7,
    category: 'email_response',
    title: 'Q7 • Respond to a Written Request — Career Fair Booth (10m)',
    allocatedMinutes: 10,
    maxRubricScore: 4,
    promptText:
      'Read the email below. You have 10 minutes to write a clear, courteous business email fulfilling every task.',
    sourceEmail: {
      from: 'Matteo Galli, University Relations <careerfair@milanotechforum.eu>',
      to: 'Exhibitor Coordinator',
      subject: 'Autumn Engineering Career Day — Exhibitor Setup',
      sent: 'September 18, 2:40 P.M.',
      body: `Hello Exhibitor,\n\nWe are excited to host your company at the Autumn Engineering Career Day on October 15. Standard booths include one table, two chairs, and basic Wi-Fi. Setup takes place between 7:30 A.M. and 8:45 A.M.\n\nIf your recruiting team has special technical requirements or schedule adjustments, please reply by Friday.\n\nBest regards,\nMatteo Galli`,
    },
    directivesChecklist: [
      'Thank Mr. Galli and explain why your recruiting team will arrive slightly after 8:45 A.M.',
      'Make TWO specific requests for extra booth equipment (e.g., monitor, power strip, chairs).',
      'Ask one question about parking passes for exhibitors bringing promotional materials.',
    ],
  },
  {
    id: 'wrt-q8',
    packId: 'starter-pack-1',
    questionNumber: 8,
    category: 'opinion_essay',
    title: 'Q8 • Opinion Essay (30m — Target ≥ 300 Words, 0–5 Rubric)',
    allocatedMinutes: 30,
    maxRubricScore: 5,
    targetMinWords: 300,
    promptText:
      'Do you agree or disagree with the following statement? "Organizations should invest more in training and upskilling their current employees rather than hiring outside specialists whenever new technologies emerge." Use specific reasons and concrete workplace examples to support your answer (aim for at least 300 words).',
  },
];

// POLIMI TENG SPRINT — 30 Questions in 15 Minutes (Pass >= 24/30 to avoid English OFA)
export const SEED_TENG_QUESTIONS: TengQuestion[] = [
  { id: 'teng-1', questionNumber: 1, category: 'grammar', stem: 'Neither the project manager nor the junior engineers _______ notified about the server outage.', choices: ['was', 'were', 'has been', 'is'], correctIndex: 1, explanationIt: 'Con "Neither A nor B", il verbo concorda col soggetto più vicino ("engineers" plurale → "were").' },
  { id: 'teng-2', questionNumber: 2, category: 'grammar', stem: 'Had we calibrated the sensor earlier, the test results _______ far more accurate.', choices: ['will be', 'would be', 'would have been', 'were'], correctIndex: 2, explanationIt: 'Inversione del Third Conditional ("Had we calibrated..." = "If we had calibrated...") → "would have been".' },
  { id: 'teng-3', questionNumber: 3, category: 'vocabulary', stem: 'The municipality implemented stricter traffic rules to _______ air pollution in the city center.', choices: ['curb', 'foster', 'trigger', 'endorse'], correctIndex: 0, explanationIt: '"To curb" = frenare / contenere / ridurre.' },
  { id: 'teng-4', questionNumber: 4, category: 'grammar', stem: 'Could you please explain _______ how this thermodynamic cycle operates?', choices: ['me', 'to me', 'for I', 'at me'], correctIndex: 1, explanationIt: 'Trappola italiana ("spiegami" → ❌ explain me)! In inglese è SEMPRE "explain TO me".' },
  { id: 'teng-5', questionNumber: 5, category: 'grammar', stem: 'Prof. Ferri suggested that every master’s student _______ the safety workshop before entering Lab 3.', choices: ['attends', 'attend', 'attended', 'attending'], correctIndex: 1, explanationIt: 'Subjunctive dopo "suggest / recommend / insist that": verbo alla forma base senza -s ("attend").' },
  { id: 'teng-6', questionNumber: 6, category: 'vocabulary', stem: 'At first the prototype seemed promising, but _______ we discovered a thermal bottleneck.', choices: ['actually', 'eventually', 'presently', 'sympathetically'], correctIndex: 1, explanationIt: '"Eventually" = alla fine / col tempo (NON "eventualmente", che si traduce con "if necessary / possibly"!).' },
  { id: 'teng-7', questionNumber: 7, category: 'grammar', stem: 'We look forward to _______ your research delegation at Politecnico next month.', choices: ['welcome', 'welcoming', 'be welcomed', 'have welcomed'], correctIndex: 1, explanationIt: 'In "look forward to", "to" è una preposizione seguita da sostantivo o verbo in -ing ("welcoming").' },
  { id: 'teng-8', questionNumber: 8, category: 'grammar', stem: 'Scarcely _______ the presentation begun when the fire alarm went off.', choices: ['had', 'has', 'did', 'was'], correctIndex: 0, explanationIt: 'Inversione negativa con "Scarcely / Hardly ... when": ausiliare Past Perfect anticipato ("Scarcely had...").' },
  { id: 'teng-9', questionNumber: 9, category: 'vocabulary', stem: 'Choosing aluminum over steel proved to be a _______ decision that reduced weight by 30%.', choices: ['sensible', 'sensitive', 'sensory', 'senseless'], correctIndex: 0, explanationIt: 'Falso amico: "sensible" = sensato/ragionevole (mentre "sensitive" = sensibile!).' },
  { id: 'teng-10', questionNumber: 10, category: 'grammar', stem: 'The new composite bridge is twice _______ the structure built in 1985.', choices: ['stronger than', 'as strong as', 'so strong that', 'more strong as'], correctIndex: 1, explanationIt: 'Con moltiplicatori ("twice / three times") la struttura standard formale è "twice as + adj + as".' },
  { id: 'teng-11', questionNumber: 11, category: 'grammar', stem: 'I have lived in Milan _______ I enrolled in Architecture three years ago.', choices: ['for', 'since', 'from', 'during'], correctIndex: 1, explanationIt: '"Since" introduce il momento preciso d’inizio ("since I enrolled"), mentre "for" introduce la durata.' },
  { id: 'teng-12', questionNumber: 12, category: 'grammar', stem: 'All laboratory waste must _______ in sealed containers according to EU directives.', choices: ['dispose', 'be disposed of', 'disposing', 'be disposed'], correctIndex: 1, explanationIt: 'Il verbo frasale è "dispose OF something": al passivo mantiene la preposizione finale ("be disposed of").' },
  { id: 'teng-13', questionNumber: 13, category: 'vocabulary', stem: 'Despite strong competition, the startup managed to _______ a €2 million seed grant.', choices: ['secure', 'fasten', 'insure', 'convince'], correctIndex: 0, explanationIt: '"To secure funding / a grant" = aggiudicarsi / ottenere finanziamenti.' },
  { id: 'teng-14', questionNumber: 14, category: 'grammar', stem: '_______ of the two turbine designs meets the strict noise limit without extra insulation.', choices: ['None', 'Neither', 'Both', 'Every'], correctIndex: 1, explanationIt: 'Tra esattamente DUE elementi + verbo singolare ("meets") si usa "Neither" ("None" si usa per 3+).'},
  { id: 'teng-15', questionNumber: 15, category: 'grammar', stem: 'Do you happen to know where _______?', choices: ['is the registrar’s office', 'the registrar’s office is', 'does the registrar work', 'is located the office'], correctIndex: 1, explanationIt: 'Domanda indiretta (embedded question): ordine Soggetto + Verbo senza inversione ("where the registrar’s office is").' },
  { id: 'teng-16', questionNumber: 16, category: 'vocabulary', stem: 'Before signing the lease, tenants should _______ inspect the apartment for water damage.', choices: ['thoroughly', 'through', 'throughout', 'though'], correctIndex: 0, explanationIt: '"Thoroughly" = accuratamente / a fondo (attenzione all’ortografia simile a through/though!).' },
  { id: 'teng-17', questionNumber: 17, category: 'grammar', stem: 'Not only _______ energy consumption, but the smart HVAC system also lowers maintenance costs.', choices: ['it reduces', 'does it reduce', 'reduces it', 'is it reduce'], correctIndex: 1, explanationIt: 'Con "Not only" a inizio frase è obbligatoria l’inversione ausiliare-soggetto ("does it reduce").' },
  { id: 'teng-18', questionNumber: 18, category: 'grammar', stem: 'We received useful _______ from the peer-review panel regarding our methodology.', choices: ['feedbacks', 'a feedback', 'feedback', 'many feedbacks'], correctIndex: 2, explanationIt: 'Trappola italiana: "feedback" (come information, advice, equipment, research) è UNCOUNTABLE! Mai plurale con -s!' },
  { id: 'teng-19', questionNumber: 19, category: 'grammar', stem: 'By the end of this semester, our team _______ over forty wind-tunnel simulations.', choices: ['will complete', 'will have completed', 'completes', 'has completed'], correctIndex: 1, explanationIt: '"By + data futura" chiama il Future Perfect ("will have completed").' },
  { id: 'teng-20', questionNumber: 20, category: 'vocabulary', stem: 'The contractor promised that renovations would cause minimal _______ to daily lectures.', choices: ['disruption', 'eruption', 'corruption', 'abruption'], correctIndex: 0, explanationIt: '"Minimal disruption to..." = minimo disagio / interruzione.' },
  { id: 'teng-21', questionNumber: 21, category: 'grammar', stem: 'She has been married _______ a structural engineer from Bergamo for six years.', choices: ['with', 'to', 'by', 'at'], correctIndex: 1, explanationIt: 'Calco italiano ("sposata CON" → ❌ married with)! In inglese è SEMPRE "married TO someone".' },
  { id: 'teng-22', questionNumber: 22, category: 'grammar', stem: '_______ the dataset for anomalies, the analyst noticed a recurring midnight spike.', choices: ['While scanned', 'Scanning', 'Been scanning', 'To scan'], correctIndex: 1, explanationIt: 'Participio attivo con lo stesso soggetto della principale ("Scanning the dataset..., the analyst noticed...").' },
  { id: 'teng-23', questionNumber: 23, category: 'vocabulary', stem: 'Attendance at Friday’s career seminar is _______, though strongly encouraged for graduating students.', choices: ['compulsory', 'voluntary', 'mandatory', 'crucial'], correctIndex: 1, explanationIt: 'Il contrasto con "though strongly encouraged" indica che la presenza è facoltativa ("voluntary").' },
  { id: 'teng-24', questionNumber: 24, category: 'grammar', stem: 'It is high time the city _______ dedicated bike lanes connecting the two campuses.', choices: ['builds', 'built', 'has built', 'will build'], correctIndex: 1, explanationIt: 'Dopo "It’s time / It’s high time + soggetto" si usa il Past Simple ("built") con valore presente/futuro!' },
  { id: 'teng-25', questionNumber: 25, category: 'grammar', stem: 'The laboratory purchased three high-precision microscopes, all of _______ feature digital imaging.', choices: ['them', 'which', 'whom', 'that'], correctIndex: 1, explanationIt: 'Dopo virgola senza congiunzione ("..., all of ___ feature...") serve il pronome relativo "which" (con "them" sarebbe comma splice!).' },
  {
    id: 'teng-26',
    questionNumber: 26,
    category: 'reading',
    passage: 'Urban district-heating networks capture waste heat from industrial plants and data centers, circulating warm water through insulated underground pipes to residential buildings. Although initial trenching costs are substantial, municipalities in northern Europe report payback periods of seven to ten years alongside 40% reductions in winter carbon emissions.',
    stem: 'According to the passage, what is the primary drawback of district-heating networks?',
    choices: [
      'They cannot operate during freezing winter months.',
      'They require high upfront installation expenses.',
      'They increase emissions from local data centers.',
      'They take over thirty years to become profitable.',
    ],
    correctIndex: 1,
    explanationIt: '"Initial trenching costs are substantial" equivale a costi iniziali d’installazione elevati ("high upfront installation expenses").',
  },
  {
    id: 'teng-27',
    questionNumber: 27,
    category: 'reading',
    passage: 'Urban district-heating networks capture waste heat from industrial plants and data centers, circulating warm water through insulated underground pipes to residential buildings. Although initial trenching costs are substantial, municipalities in northern Europe report payback periods of seven to ten years alongside 40% reductions in winter carbon emissions.',
    stem: 'How do data centers contribute to the system described?',
    choices: [
      'They monitor residential water meters.',
      'They supply excess thermal energy that would otherwise be lost.',
      'They finance municipal pipe construction.',
      'They manufacture insulated underground pipes.',
    ],
    correctIndex: 1,
    explanationIt: '"Capture waste heat from industrial plants and data centers" = forniscono calore di scarto altrimenti disperso.',
  },
  {
    id: 'teng-28',
    questionNumber: 28,
    category: 'reading',
    passage: 'When peer-reviewing software architecture, teams often fall victim to "bikeshedding"—spending disproportionate meeting time debating trivial cosmetic details while approving complex distributed-storage designs with minimal scrutiny, largely because everyone feels qualified to critique simple topics.',
    stem: 'What causes "bikeshedding" according to the text?',
    choices: [
      'A shortage of meeting rooms in software companies.',
      'Participants’ comfort commenting on easily understood minor issues.',
      'Strict deadlines imposed by external clients.',
      'Automated code-formatting tools failing.',
    ],
    correctIndex: 1,
    explanationIt: '"Largely because everyone feels qualified to critique simple topics" → tutti si sentono a proprio agio nel commentare dettagli semplici.',
  },
  {
    id: 'teng-29',
    questionNumber: 29,
    category: 'grammar',
    stem: 'Unless the supplier _______ the missing microcontrollers by Wednesday, assembly will be delayed.',
    choices: ['will ship', 'ships', 'would ship', 'shipped'],
    correctIndex: 1,
    explanationIt: 'Dopo "Unless / If / As soon as" con riferimento futuro si usa il Present Simple ("ships"), MAI "will"!',
  },
  {
    id: 'teng-30',
    questionNumber: 30,
    category: 'vocabulary',
    stem: 'The dean commended the student team for their _______ solution to campus plastic waste.',
    choices: ['ingenious', 'ingenuous', 'indigenous', 'indigent'],
    correctIndex: 0,
    explanationIt: 'Coppia insidiosa: "ingenious" = ingegnoso/brillante, mentre "ingenuous" = ingenuo/candido!',
  },
];
