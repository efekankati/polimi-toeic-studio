import type { LRStimulusGroup, ToeicAccent } from '../../shared/types';
import {
  SVG_SCENE_HOTEL_LOBBY,
  SVG_SCENE_ROOFTOP_SOLAR,
  SVG_SCENE_PHARMACY,
  SVG_SCENE_BICYCLE_RACK,
  SVG_SCENE_SERVER_ROOM,
  SVG_SCENE_PORT_CRANE,
  SVG_SCENE_BAKERY_COUNTER,
  SVG_SCENE_CONFERENCE_FOYER,
  SVG_SCENE_TRAIN_INTERIOR,
  SVG_SCENE_DESIGN_STUDIO,
} from './svgScenes';

const ACCENTS: ToeicAccent[] = ['US', 'UK', 'AU', 'CA'];

const NEW_P1_DATA: Array<{
  id: string;
  accent: ToeicAccent;
  svgScene: string;
  choices: [string, string, string, string];
  correctIndex: number;
  it: string;
}> = [
  {
    id: 'lr-exp2-p1-g11',
    accent: 'US',
    svgScene: SVG_SCENE_HOTEL_LOBBY,
    choices: [
      '(A) Guests are carrying suitcases up a staircase.',
      '(B) Two wall clocks are mounted behind the reception desk.',
      '(C) A housekeeper is vacuuming the lobby carpet.',
      '(D) All of the luggage has been removed from the cart.',
    ],
    correctIndex: 1,
    it: 'Dietro il bancone della reception sono appesi due orologi a parete, mentre i bagagli sono ancora sul carrello.',
  },
  {
    id: 'lr-exp2-p1-g12',
    accent: 'AU',
    svgScene: SVG_SCENE_ROOFTOP_SOLAR,
    choices: [
      '(A) Solar panels are being loaded onto a delivery truck.',
      '(B) Rain is falling heavily on the rooftop.',
      '(C) A technician wearing a hard hat is standing near an inverter cabinet.',
      '(D) Workers are painting the roof tiles white.',
    ],
    correctIndex: 2,
    it: 'Un tecnico con casco protettivo si trova sul tetto accanto al quadro inverter vicino ai pannelli solari.',
  },
  {
    id: 'lr-exp2-p1-g13',
    accent: 'UK',
    svgScene: SVG_SCENE_PHARMACY,
    choices: [
      '(A) Products are arranged neatly in rows on shelving behind the counter.',
      '(B) A pharmacist is handing a paper bag to a seated patient.',
      '(C) Several customers are waiting in a queue near the door.',
      '(D) The medicine cabinets have been covered with plastic sheets.',
    ],
    correctIndex: 0,
    it: 'I prodotti sono disposti ordinatamente sugli scaffali dietro il bancone della farmacia.',
  },
  {
    id: 'lr-exp2-p1-g14',
    accent: 'CA',
    svgScene: SVG_SCENE_BICYCLE_RACK,
    choices: [
      '(A) Cyclists are racing along a country road.',
      '(B) A bicycle is parked near a docking kiosk outside an office building.',
      '(C) A mechanic is inflating a tire in a repair shop.',
      '(D) All of the building windows have their shutters closed.',
    ],
    correctIndex: 1,
    it: 'Una bicicletta è parcheggiata vicino alla colonnina automatica davanti a un edificio per uffici.',
  },
  {
    id: 'lr-exp2-p1-g15',
    accent: 'US',
    svgScene: SVG_SCENE_SERVER_ROOM,
    choices: [
      '(A) Server cabinets are lined up in a room with indicator lights on.',
      '(B) Technicians are lifting heavy boxes onto a wooden pallet.',
      '(C) Desktop monitors are stacked on the floor.',
      '(D) Office chairs are arranged in a circle.',
    ],
    correctIndex: 0,
    it: 'Gli armadi server sono allineati nella sala dati con i LED di stato accesi.',
  },
  {
    id: 'lr-exp2-p1-g16',
    accent: 'UK',
    svgScene: SVG_SCENE_PORT_CRANE,
    choices: [
      '(A) Passengers are boarding a cruise liner from a wooden pier.',
      '(B) Shipping containers are stacked on the deck of a cargo vessel.',
      '(C) A bridge is being demolished over a river.',
      '(D) Forklifts are parked inside an empty garage.',
    ],
    correctIndex: 1,
    it: 'I container merci sono impilati sul ponte della nave cargo sotto la gru portuale.',
  },
  {
    id: 'lr-exp2-p1-g17',
    accent: 'CA',
    svgScene: SVG_SCENE_BAKERY_COUNTER,
    choices: [
      '(A) Tables and umbrellas are set up on a sidewalk.',
      '(B) A chef is rolling dough on a stainless-steel counter.',
      '(C) Pastries are displayed inside a glass case beneath a menu board.',
      '(D) Customers are paying at a self-checkout kiosk.',
    ],
    correctIndex: 2,
    it: 'I prodotti da forno sono esposti nella vetrina sotto la lavagna del menù.',
  },
  {
    id: 'lr-exp2-p1-g18',
    accent: 'AU',
    svgScene: SVG_SCENE_CONFERENCE_FOYER,
    choices: [
      '(A) A standing banner has been placed next to a registration table.',
      '(B) Attendees are applauding a speaker on a concert stage.',
      '(C) Chairs are being folded and stacked against a brick wall.',
      '(D) A projection screen is being lowered from the ceiling.',
    ],
    correctIndex: 0,
    it: 'Un banner verticale autoportante è posizionato accanto al tavolo di registrazione.',
  },
  {
    id: 'lr-exp2-p1-g19',
    accent: 'US',
    svgScene: SVG_SCENE_TRAIN_INTERIOR,
    choices: [
      '(A) A conductor is punching paper tickets in the aisle.',
      '(B) All of the overhead luggage racks are completely empty.',
      '(C) Passengers are standing on an outdoor station platform.',
      '(D) A bag has been stowed on the overhead rack above the train seats.',
    ],
    correctIndex: 3,
    it: 'Una borsa è riposta nella cappelliera sopra i sedili del treno.',
  },
  {
    id: 'lr-exp2-p1-g20',
    accent: 'UK',
    svgScene: SVG_SCENE_DESIGN_STUDIO,
    choices: [
      '(A) Architectural scale models are resting on a worktable near a pinboard.',
      '(B) Painters are climbing ladders to reach the ceiling.',
      '(C) Cardboard boxes are being taped shut for shipping.',
      '(D) Several bicycles are leaning against a Drafting table.',
    ],
    correctIndex: 0,
    it: 'Dei plastici architettonici poggiano sul tavolo da lavoro accanto a una bacheca con bozzetti.',
  },
];

const NEW_P2_DATA: Array<{
  q: string;
  choices: [string, string, string];
  c: number;
  it: string;
}> = [
  {
    q: 'Where did Marco leave the signed supplier contract?',
    choices: ['(A) Next Tuesday morning.', '(B) It’s in the top folder on Elena’s desk.', '(C) Yes, he signed up yesterday.'],
    c: 1,
    it: '"Where" chiede il luogo: nella cartellina in cima alla scrivania di Elena.',
  },
  {
    q: 'Should we take the regional train or book a rental car to Bologna?',
    choices: ['(A) The high-speed train is much faster during rush hour.', '(B) Yes, I booked a hotel room.', '(C) At Platform 6.'],
    c: 0,
    it: 'Domanda alternativa ("or"): mai rispondere Yes/No; (A) sceglie il treno motivando.',
  },
  {
    q: 'Why was the cleanroom ventilation system shut down this morning?',
    choices: ['(A) Please close the window.', '(B) Technician Rossi is replacing the HEPA filters.', '(C) For about forty-five minutes.'],
    c: 1,
    it: '"Why" con risposta indiretta che spiega la causa (sostituzione dei filtri HEPA).',
  },
  {
    q: 'Haven’t the quarterly budget spreadsheets been uploaded to the cloud yet?',
    choices: ['(A) Finance is still verifying the travel expenses.', '(B) No, it’s a sunny day.', '(C) Around twelve thousand euros.'],
    c: 0,
    it: 'Domanda negativa: (A) spiega perché il caricamento non è ancora avvenuto.',
  },
  {
    q: 'Who is leading tomorrow’s onboarding orientation for the new interns?',
    choices: ['(A) In Conference Room B.', '(B) Ms. Ferri from Human Resources.', '(C) Twelve engineering students.'],
    c: 1,
    it: '"Who" richiede una persona o ruolo: la dott.ssa Ferri delle Risorse Umane.',
  },
  {
    q: 'When does the warranty on our laser cutting machine expire?',
    choices: ['(A) Not until the end of November.', '(B) Yes, it cuts sheet metal.', '(C) In the ground-floor workshop.'],
    c: 0,
    it: '"When" richiede una scadenza temporale ("Not until the end of November").',
  },
  {
    q: 'The projector in Lecture Hall 3 seems really dim today.',
    choices: ['(A) I’ll ask campus IT to bring a spare bulb.', '(B) About two hundred seats.', '(C) Yes, the lecture was interesting.'],
    c: 0,
    it: 'Affermazione su un guasto: (A) offre subito un intervento risolutivo.',
  },
  {
    q: 'How long will the highway bridge resurfacing project take?',
    choices: ['(A) Nearly four kilometers.', '(B) At least six weeks, according to the notice.', '(C) By civil engineers.'],
    c: 1,
    it: '"How long" indica durata temporale ("At least six weeks"), mentre (A) è una trappola sulla distanza.',
  },
  {
    q: 'Would you mind reviewing my slide deck before the client call at three?',
    choices: ['(A) Not at all—email it over right now.', '(B) Yes, the client called yesterday.', '(C) Twenty slides in total.'],
    c: 0,
    it: 'Con "Would you mind...", "Not at all" significa "Certamente, nessun problema!".',
  },
  {
    q: 'You reserved a booth at the Munich Robotics Fair, didn’t you?',
    choices: ['(A) Yes, right next to the main entrance.', '(B) Tickets cost fifty euros.', '(C) No, I’ve never been to Rome.'],
    c: 0,
    it: 'Tag question: (A) conferma la prenotazione aggiungendo la posizione dello stand.',
  },
  {
    q: 'Whose safety goggles are sitting next to the 3D printer?',
    choices: ['(A) Yes, safety is mandatory.', '(B) They belong to the visiting researcher.', '(C) Plastic resin spools.'],
    c: 1,
    it: '"Whose" chiede il proprietario ("They belong to...").',
  },
  {
    q: 'How often does the campus shuttle run on Saturdays?',
    choices: ['(A) Every thirty minutes until 8 P.M.', '(B) From the north parking lot.', '(C) About fifteen passengers.'],
    c: 0,
    it: '"How often" chiede la frequenza ("Every thirty minutes").',
  },
  {
    q: 'Could we move Friday’s design review to Monday morning instead?',
    choices: ['(A) Let me check Dr. Sato’s calendar first.', '(B) The design won first prize.', '(C) Last Friday at noon.'],
    c: 0,
    it: 'Richiesta di spostamento: risposta realistica ("Controllo prima il calendario").',
  },
  {
    q: 'What did the external auditor suggest regarding our inventory logs?',
    choices: ['(A) In Warehouse Sector 4.', '(B) Switching to barcode scanning for incoming parts.', '(C) Three days last week.'],
    c: 1,
    it: '"What did ... suggest" → passare alla scansione a codici a barre.',
  },
  {
    q: 'Why don’t we share a taxi to Milano Centrale after the seminar?',
    choices: ['(A) Because the train was late.', '(B) Sounds good—meet me by the coatroom at five.', '(C) Twenty-five euros including tip.'],
    c: 1,
    it: '"Why don’t we..." è una proposta, non una domanda causale! (B) accetta l’invito.',
  },
  {
    q: 'Which courier company offers overnight refrigerated shipping to Zurich?',
    choices: ['(A) Alpine Express handles cold-chain deliveries.', '(B) Below four degrees Celsius.', '(C) Yesterday afternoon.'],
    c: 0,
    it: '"Which courier company" → Alpine Express.',
  },
  {
    q: 'Do you know if there’s a pharmacy still open near the hotel?',
    choices: ['(A) Yes, I have a prescription.', '(B) There’s a 24-hour chemist two blocks east.', '(C) Room 408 on the fourth floor.'],
    c: 1,
    it: 'Domanda indiretta ("Do you know if..."): fornisce indicazioni precise sulla farmacia aperta 24h.',
  },
  {
    q: 'How much did we spend on cloud GPU instances last month?',
    choices: ['(A) Roughly twelve percent under our monthly cap.', '(B) Four virtual servers.', '(C) Next billing cycle.'],
    c: 0,
    it: 'Risposta indiretta ma naturalissima per "How much" aziendale: il 12% sotto il budget.',
  },
  {
    q: 'Wasn’t the software patch supposed to deploy overnight?',
    choices: ['(A) QA found a minor bug and held the release.', '(B) On the second monitor.', '(C) Version four point two.'],
    c: 0,
    it: 'Spiega perché il rilascio notturno è stato sospeso dal team QA.',
  },
  {
    q: 'Where should visitors park while the main garage is being repainted?',
    choices: ['(A) Matte gray paint.', '(B) Temporary spaces are marked behind Building C.', '(C) Until Thursday evening.'],
    c: 1,
    it: '"Where" → i posti temporanei dietro l’Edificio C (trappola fonetica "paint" in A).',
  },
  {
    q: 'Who approved the overtime hours for the packaging line?',
    choices: ['(A) Over forty boxes.', '(B) I believe the plant supervisor signed off on them.', '(C) Six o’clock sharp.'],
    c: 1,
    it: '"Who approved" → il supervisore dello stabilimento ("signed off on them").',
  },
  {
    q: 'Can I pay for the conference registration with a corporate debit card?',
    choices: ['(A) All major cards and bank transfers are accepted.', '(B) The keynote starts at nine.', '(C) Yes, my business card.'],
    c: 0,
    it: 'Conferma i metodi di pagamento accettati (trappola lessicale "card" in C).',
  },
  {
    q: 'What’s the Wi-Fi password for the guest meeting suite?',
    choices: ['(A) Five gigahertz band.', '(B) It’s printed on the welcome tent card on the table.', '(C) Yes, the signal is strong.'],
    c: 1,
    it: 'Risposta indiretta tipica ETS: indica dove è stampata la password.',
  },
  {
    q: 'Didn’t Ms. Laurent email us the revised floor plan this morning?',
    choices: ['(A) Check your spam folder—mine arrived at nine.', '(B) On the third floor.', '(C) Hardwood panels.'],
    c: 0,
    it: 'Invita a controllare la cartella spam confermando l’arrivo alle 9.',
  },
  {
    q: 'When will the finalists for the Sustainable Mobility Prize be announced?',
    choices: ['(A) At the closing ceremony on Friday evening.', '(B) An electric cargo bike.', '(C) In the main auditorium.'],
    c: 0,
    it: '"When" → durante la cerimonia conclusiva di venerdì sera.',
  },
  {
    q: 'We’re running low on A4 printer paper in the copy room.',
    choices: ['(A) Two-sided printing.', '(B) There’s an unopened box in the supply closet.', '(C) Thirty pages per minute.'],
    c: 1,
    it: 'Affermazione su scorte in esaurimento → indica dove trovare una scatola nuova.',
  },
  {
    q: 'How did the usability testing session go with the focus group?',
    choices: ['(A) By metro and bus.', '(B) Participants loved the new dashboard layout.', '(C) In Studio 4.'],
    c: 1,
    it: '"How did ... go" chiede l’esito della sessione (non il mezzo di trasporto!).',
  },
  {
    q: 'Would you prefer an aisle seat or a window seat on the flight to Dublin?',
    choices: ['(A) Aisle, please, so I can stretch my legs.', '(B) Yes, I prefer flying.', '(C) Gate A14.'],
    c: 0,
    it: 'Domanda con "or": sceglie il posto corridoio ("Aisle").',
  },
  {
    q: 'Why is everyone gathering in the ground-floor atrium?',
    choices: ['(A) The dean is unveiling the solar car prototype.', '(B) About fifty people.', '(C) Ground coffee, please.'],
    c: 0,
    it: 'Spiega il motivo dell’assembramento (presentazione del prototipo solare; trappola "ground" in C).',
  },
  {
    q: 'Have you submitted your travel reimbursement receipts to accounting?',
    choices: ['(A) No, the train ticket was cheap.', '(B) I uploaded all the PDFs yesterday afternoon.', '(C) To Frankfurt and back.'],
    c: 1,
    it: 'Risponde confermando di aver caricato tutti i PDF ieri pomeriggio.',
  },
  {
    q: 'Which software version should we install on the lab workstations?',
    choices: ['(A) Stick with the long-term support release, 6.4.', '(B) Twenty-four computers.', '(C) Yes, I installed it.'],
    c: 0,
    it: '"Which software version" → la release LTS 6.4.',
  },
  {
    q: 'How early should we arrive at the television studio before the live interview?',
    choices: ['(A) Channel 5 News.', '(B) At least forty minutes ahead for microphone checks.', '(C) Yes, it was broadcast live.'],
    c: 1,
    it: '"How early" → almeno 40 minuti prima per il controllo microfoni.',
  },
  {
    q: 'Is there room in the delivery van for three more display stands?',
    choices: ['(A) Only if we fold the frames flat.', '(B) Beside the reception banner.', '(C) Three hundred kilograms.'],
    c: 0,
    it: 'Risposta condizionale ("Solo se pieghiamo i telai").',
  },
  {
    q: 'Who’s covering Customer Support while Matteo is at the trade show?',
    choices: ['(A) Sofia volunteered to handle incoming tickets.', '(B) In Hall 7 at the expo.', '(C) With a protective cover.'],
    c: 0,
    it: '"Who’s covering" = chi sostituisce Matteo → Sofia (trappola lessicale "cover" in C).',
  },
  {
    q: 'What temperature does this chemical adhesive need to be stored at?',
    choices: ['(A) Between five and fifteen degrees Celsius.', '(B) For bonding aluminum panels.', '(C) In sealed metal drums.'],
    c: 0,
    it: '"What temperature" → tra 5 e 15 gradi Celsius.',
  },
  {
    q: 'Let’s order catering from the vegetarian bistro across the street.',
    choices: ['(A) Actually, they’re closed for renovations this week.', '(B) Table for four, please.', '(C) Yes, across the bridge.'],
    c: 0,
    it: 'Risposta realistica a una proposta ("In realtà questa settimana sono chiusi per lavori").',
  },
];

const NEW_P3_DATA: Array<{
  id: string;
  accent: ToeicAccent;
  script: string;
  qs: Array<{
    stem: string;
    choices: [string, string, string, string];
    c: number;
    it: string;
  }>;
}> = [
  {
    id: 'lr-exp2-p3-g11',
    accent: 'US',
    script:
      'Woman (US): Hi Kenji, we just received the acoustic test results for our new cordless vacuum prototype. Noise levels dropped by four decibels, which beats our target! Man (US): That’s fantastic news. Did the stiffer motor mount cause any extra handle vibration? Woman (US): Slightly at maximum suction, so I’d like to test silicone bushings tomorrow morning before we freeze the CAD tooling.',
    qs: [
      {
        stem: 'What product are the speakers developing?',
        choices: ['(A) An electric scooter', '(B) A cordless vacuum cleaner', '(C) A studio microphone', '(D) A kitchen blender'],
        c: 1,
        it: 'Parlano dei test acustici per il prototipo di aspirapolvere senza fili ("cordless vacuum prototype").',
      },
      {
        stem: 'What positive result does the woman report?',
        choices: ['(A) Battery life doubled', '(B) Manufacturing costs fell', '(C) Operating noise decreased', '(D) Weight was cut in half'],
        c: 2,
        it: 'Il livello di rumore è sceso di quattro decibel superando il target.',
      },
      {
        stem: 'What does the woman want to test tomorrow?',
        choices: ['(A) Silicone bushings', '(B) Larger dust filters', '(C) Plastic wheels', '(D) A faster charger'],
        c: 0,
        it: 'Vuole testare delle boccole in silicone ("silicone bushings") prima di bloccare gli stampi CAD.',
      },
    ],
  },
  {
    id: 'lr-exp2-p3-g12',
    accent: 'UK',
    script:
      'Man (UK): Good afternoon, I’m calling from Nordic Books about order #7712. You printed five hundred event programs for our literary festival, but the sponsor logos on the back cover appear blurry. Woman (UK): Let me pull up your proof file... Oh, I see—our press operator accidentally loaded the low-resolution draft PDF instead of your final vector upload. We’ll reprint the entire batch free of charge and courier it to your venue by 9 A.M. tomorrow.',
    qs: [
      {
        stem: 'Why is the man calling the printing shop?',
        choices: ['(A) His delivery arrived at the wrong hotel', '(B) Graphics on the back cover are blurry', '(C) He wants to double the order quantity', '(D) An invoice contains an extra fee'],
        c: 1,
        it: 'I loghi degli sponsor in quarta di copertina risultano sfocati ("blurry").',
      },
      {
        stem: 'What caused the mistake?',
        choices: ['(A) Ink cartridges ran dry', '(B) A draft file was used by mistake', '(C) Paper stock was damp', '(D) The festival date changed'],
        c: 1,
        it: 'L’operatore ha caricato per errore il PDF bozza a bassa risoluzione.',
      },
      {
        stem: 'How will the woman resolve the issue?',
        choices: ['(A) Refund half the invoice', '(B) Reprint and courier the order free by 9 A.M.', '(C) Send digital flyers instead', '(D) Mail stickers to cover the logos'],
        c: 1,
        it: 'Ristamperà gratuitamente l’intero lotto consegnandolo tramite corriere entro le 9 di domani.',
      },
    ],
  },
  {
    id: 'lr-exp2-p3-g13',
    accent: 'CA',
    script:
      'Woman (CA): Matteo, have you looked at the quotes for replacing our warehouse halogen lamps with motion-sensing LEDs? Man (CA): Yes—Solaris Lighting is twelve percent pricier upfront than BrightCo, but Solaris includes a five-year on-site maintenance warranty and qualifies for the regional green-efficiency tax credit. Woman (CA): With the tax credit factored in, Solaris actually comes out cheaper over two years. Let’s draft the purchase order for them.',
    qs: [
      {
        stem: 'What upgrade are the speakers discussing?',
        choices: ['(A) Installing rooftop skylights', '(B) Switching warehouse lamps to motion-sensing LEDs', '(C) Repainting loading bay lines', '(D) Adding security cameras'],
        c: 1,
        it: 'Discutono i preventivi per sostituire le lampade alogene del magazzino con LED a sensore di movimento.',
      },
      {
        stem: 'What advantage does Solaris Lighting offer?',
        choices: ['(A) Lower upfront price than BrightCo', '(B) Same-day installation', '(C) A 5-year warranty and tax-credit eligibility', '(D) Free forklift batteries'],
        c: 2,
        it: 'Include 5 anni di garanzia in loco ed è idonea al credito d’imposta per l’efficienza energetica.',
      },
      {
        stem: 'What do the speakers decide to do?',
        choices: ['(A) Request a third quote', '(B) Prepare a purchase order for Solaris Lighting', '(C) Postpone the project until next year', '(D) Order only ten sample bulbs'],
        c: 1,
        it: 'Decidono di preparare l’ordine d’acquisto ("purchase order") per Solaris Lighting.',
      },
    ],
  },
  {
    id: 'lr-exp2-p3-g14',
    accent: 'AU',
    script:
      'Man (AU): Excuse me, Dr. Rossi—I’m setting up the poster boards in the Central Courtyard for this afternoon’s Biomedical Showcase, and three students asked for power strips to run live tablet demos. Woman (AU): Good thinking, Liam, but outdoor extension cords across walkways aren’t allowed under campus safety rules. Let’s relocate all interactive digital demos to Foyer B right inside the glass doors, where wall outlets are built in.',
    qs: [
      {
        stem: 'What event is taking place this afternoon?',
        choices: ['(A) A graduation ceremony', '(B) A biomedical research showcase', '(C) A music concert', '(D) A book sale'],
        c: 1,
        it: 'Si tiene la rassegna di ricerca biomedica ("Biomedical Showcase").',
      },
      {
        stem: 'Why does the woman reject using extension cords in the courtyard?',
        choices: ['(A) Rain is forecast', '(B) Campus safety rules prohibit cords across walkways', '(C) There are no spare power strips', '(D) Tablets are not allowed'],
        c: 1,
        it: 'Le norme di sicurezza del campus vietano prolunghe elettriche lungo i passaggi pedonali.',
      },
      {
        stem: 'Where will students with tablet demos be placed?',
        choices: ['(A) On the rooftop terrace', '(B) In Foyer B inside the glass doors', '(C) In the basement cafeteria', '(D) In Lecture Hall 9'],
        c: 1,
        it: 'Verranno spostati nel Foyer B subito oltre le porte a vetri, dotato di prese a muro.',
      },
    ],
  },
  {
    id: 'lr-exp2-p3-g15',
    accent: 'US',
    script:
      'Woman (US): Hi Davide, I’m reviewing customer feedback on our mobile banking app update. Users love the instant IBAN scanner, yet support calls spiked regarding where to download monthly PDF statements. Man (US): Right—we tucked the Statements button inside the Profile gear menu to declutter the home tab. Woman (US): Let’s add a quick shortcut pill right below the transaction list in Friday’s hotfix so customers don’t have to hunt for it.',
    qs: [
      {
        stem: 'Which new feature did users praise?',
        choices: ['(A) Dark mode themes', '(B) An instant IBAN scanner', '(C) Voice login', '(D) Stock trading alerts'],
        c: 1,
        it: 'Gli utenti hanno apprezzato molto lo scanner IBAN istantaneo.',
      },
      {
        stem: 'Why did customer support calls increase?',
        choices: ['(A) Transfers were failing', '(B) Users struggled to find monthly PDF statements', '(C) Passwords were reset', '(D) Card fees increased'],
        c: 1,
        it: 'Gli utenti non trovavano facilmente il pulsante per scaricare gli estratti conto PDF mensili.',
      },
      {
        stem: 'What change will be included in Friday’s hotfix?',
        choices: ['(A) Removing the Profile menu', '(B) Adding a shortcut button under the transaction list', '(C) Disabling PDF downloads', '(D) Reverting to the old app'],
        c: 1,
        it: 'Aggiungeranno un pulsante scorciatoia direttamente sotto la lista movimenti.',
      },
    ],
  },
  {
    id: 'lr-exp2-p3-g16',
    accent: 'UK',
    script:
      'Man (UK): Claire, our refrigerated truck carrying organic dairy to Lyon just reported a flat tire near the tunnel. The driver says roadside service needs ninety minutes, meaning we’ll miss the supermarket’s 2 P.M. receiving slot. Woman (UK): Let me call the Lyon store manager right away. Their afternoon crew stays until five, so if we give them advance notice, they usually grant a late-bay exception.',
    qs: [
      {
        stem: 'What caused the delivery delay?',
        choices: ['(A) Heavy customs traffic', '(B) A flat tire on the refrigerated truck', '(C) An incorrect address', '(D) A driver illness'],
        c: 1,
        it: 'Il camion refrigerato ha avuto una gomma a terra vicino al tunnel.',
      },
      {
        stem: 'How long will the roadside repair take?',
        choices: ['(A) Twenty minutes', '(B) Ninety minutes', '(C) Four hours', '(D) Until tomorrow'],
        c: 1,
        it: 'L’assistenza stradale impiegherà novanta minuti.',
      },
      {
        stem: 'Why will the woman call the Lyon store manager?',
        choices: ['(A) To cancel the dairy order', '(B) To request a late receiving-bay slot before 5 P.M.', '(C) To hire a local courier', '(D) To verify the invoice price'],
        c: 1,
        it: 'Per avvisare in anticipo e ottenere un’eccezione di scarico pomeridiano entro le 17:00.',
      },
    ],
  },
];

const NEW_P4_DATA: Array<{
  id: string;
  accent: ToeicAccent;
  script: string;
  qs: Array<{
    stem: string;
    choices: [string, string, string, string];
    c: number;
    it: string;
  }>;
}> = [
  {
    id: 'lr-exp2-p4-g11',
    accent: 'US',
    script:
      'Good morning, Helvetia BioTech staff. Starting next Wednesday, the East Badge Gate will be upgraded with touchless optical turnstiles. While technicians wire the new lanes on Wednesday and Thursday, all employees and deliveries should enter through the South Courtyard Lobby. Your existing employee smartcards will continue to work without replacement, though contractors must register a QR pass on our visitor tablet.',
    qs: [
      {
        stem: 'What is being installed at the East Badge Gate?',
        choices: ['(A) Revolving glass doors', '(B) Touchless optical turnstiles', '(C) Baggage X-ray scanners', '(D) Bicycle lockers'],
        c: 1,
        it: 'Vengono installati nuovi tornelli ottici senza contatto ("touchless optical turnstiles").',
      },
      {
        stem: 'Which entrance should employees use on Wednesday and Thursday?',
        choices: ['(A) The underground garage', '(B) The South Courtyard Lobby', '(C) Loading Dock 1', '(D) The West Cafeteria door'],
        c: 1,
        it: 'Tutti i dipendenti dovranno entrare dalla South Courtyard Lobby.',
      },
      {
        stem: 'Who needs to register for a QR pass?',
        choices: ['(A) Full-time researchers', '(B) Board directors', '(C) External contractors', '(D) Cafeteria chefs'],
        c: 2,
        it: 'I collaboratori esterni ("contractors") dovranno registrare un pass QR sul tablet visitatori.',
      },
    ],
  },
  {
    id: 'lr-exp2-p4-g12',
    accent: 'CA',
    script:
      'Hi Ms. Morandi, this is Luca from Alpine Frame Workshop. Your six custom-framed architectural prints for the Milan Design Triennale are finished and wrapped in acid-free protective board. Because our shop on Via Tortona is closing early at four o’clock tomorrow for annual inventory, you’re welcome to pick them up anytime before four, or I can have our electric cargo van drop them at your studio Friday morning at no charge.',
    qs: [
      {
        stem: 'What has the speaker finished preparing?',
        choices: ['(A) Custom wooden furniture', '(B) Six framed architectural prints', '(C) Glass display cabinets', '(D) Printed exhibition tickets'],
        c: 1,
        it: 'Ha completato sei stampe architettoniche incorniciate su misura.',
      },
      {
        stem: 'Why is the shop closing early tomorrow?',
        choices: ['(A) For a public holiday', '(B) For annual inventory', '(C) Due to power maintenance', '(D) For a staff dinner'],
        c: 1,
        it: 'Il negozio chiuderà alle 16:00 per l’inventario annuale ("annual inventory").',
      },
      {
        stem: 'What free alternative does the speaker offer?',
        choices: ['(A) Hanging the prints on walls', '(B) Friday morning van delivery to her studio', '(C) Additional brass frames', '(D) Storage until next month'],
        c: 1,
        it: 'Offre la consegna gratuita venerdì mattina con il furgone elettrico direttamente in studio.',
      },
    ],
  },
  {
    id: 'lr-exp2-p4-g13',
    accent: 'UK',
    script:
      'Welcome to episode forty-two of Green Grid Insights. Today we’re spotlighting Trondheim’s harbor district, where waste heat from a subterranean data center is piped directly into three hundred residential apartments and a public swimming pool. Engineers report that capturing server exhaust water at fifty-five degrees Celsius cut district natural-gas demand by forty percent during its first winter. Stay tuned after the break for our interview with lead thermal engineer Dr. Astrid Lind.',
    qs: [
      {
        stem: 'Where is the project featured in the broadcast located?',
        choices: ['(A) In Trondheim’s harbor district', '(B) In central Dublin', '(C) In downtown Toronto', '(D) In southern Genoa'],
        c: 0,
        it: 'Il progetto illustrato si trova nel distretto portuale di Trondheim.',
      },
      {
        stem: 'How is the data center’s waste heat utilized?',
        choices: ['(A) To melt snow on airport runways', '(B) To heat apartments and a public pool', '(C) To dry agricultural grain', '(D) To power steam locomotives'],
        c: 1,
        it: 'Riscalda 300 appartamenti residenziali e una piscina pubblica.',
      },
      {
        stem: 'What will listeners hear after the break?',
        choices: ['(A) A local weather forecast', '(B) Traffic updates', '(C) An interview with Dr. Astrid Lind', '(D) Stock market results'],
        c: 2,
        it: 'Dopo la pausa andrà in onda l’intervista con l’ingegnere termico Dr. Astrid Lind.',
      },
    ],
  },
  {
    id: 'lr-exp2-p4-g14',
    accent: 'AU',
    script:
      'Attention passengers waiting at Ferry Terminal 2 for the 5:30 catamaran to Sorrento. Due to strong crosswinds in the outer bay, harbor authorities have temporarily suspended high-speed hydrofoil crossings. Your tickets have been automatically transferred to our larger conventional vessel, the Napoli Star, departing from Berth 6 in fifteen minutes. Complimentary bottled water and snack vouchers are being handed out by staff wearing blue vests at Berth 6.',
    qs: [
      {
        stem: 'Why was the 5:30 catamaran service suspended?',
        choices: ['(A) Engine maintenance', '(B) Strong crosswinds in the bay', '(C) Crew scheduling issues', '(D) Fog near the dock'],
        c: 1,
        it: 'A causa di forti venti trasversali nella baia esterna ("strong crosswinds").',
      },
      {
        stem: 'What should ticket holders do next?',
        choices: ['(A) Rebook online for tomorrow', '(B) Proceed to Berth 6 to board the Napoli Star', '(C) Take a regional bus', '(D) Wait two hours at Terminal 2'],
        c: 1,
        it: 'I biglietti sono stati trasferiti automaticamente sulla nave Napoli Star in partenza dal Molo 6.',
      },
      {
        stem: 'What are staff in blue vests distributing?',
        choices: ['(A) Rain ponchos', '(B) Ferry timetables', '(C) Water and snack vouchers', '(D) Luggage tags'],
        c: 2,
        it: 'Acqua in bottiglia gratuita e buoni snack.',
      },
    ],
  },
  {
    id: 'lr-exp2-p4-g15',
    accent: 'US',
    script:
      'Thanks for joining our quarterly Product Roadmap Town Hall. Before we dive into Q3 engineering milestones, I’d like to congratulate our Torino Battery Diagnostics team for winning the European Industrial Safety Award last week! Looking ahead, our top priority for July and August is cutting customer onboarding time from five business days down to under twenty-four hours by automating sensor self-calibration during first boot.',
    qs: [
      {
        stem: 'Why does the speaker mention the Torino team?',
        choices: ['(A) They relocated to a new building', '(B) They won a European safety award', '(C) They hired twenty new interns', '(D) They opened a customer call center'],
        c: 1,
        it: 'Si congratula con il team di Torino per aver vinto lo European Industrial Safety Award.',
      },
      {
        stem: 'What is the company’s primary goal for July and August?',
        choices: ['(A) Designing a new company logo', '(B) Reducing customer onboarding to under 24 hours', '(C) Opening an office in Madrid', '(D) Discontinuing legacy sensors'],
        c: 1,
        it: 'Ridurre i tempi di onboarding clienti da 5 giorni lavorativi a meno di 24 ore.',
      },
      {
        stem: 'How will that goal be achieved?',
        choices: ['(A) By hiring night-shift operators', '(B) By automating sensor self-calibration at first boot', '(C) By mailing printed manuals', '(D) By charging a setup fee'],
        c: 1,
        it: 'Automatizzando l’autocalibrazione dei sensori al primo avvio.',
      },
    ],
  },
  {
    id: 'lr-exp2-p4-g16',
    accent: 'UK',
    script:
      'Hello everyone, and welcome to our guided walking tour of the restored Cotton Mill Innovation Campus. Built in 1894, this brick complex once housed over two hundred textile looms; today, its sawtooth glass roofs flood startup studios and Politecnico architecture labs with glare-free northern daylight. Please keep your audio headsets on channel three, and stay on the marked timber walkway while we pass through the active prototyping workshop.',
    qs: [
      {
        stem: 'What was the building complex originally used for?',
        choices: ['(A) A railway locomotive depot', '(B) A 19th-century cotton textile mill', '(C) A municipal grain warehouse', '(D) A shipbuilding yard'],
        c: 1,
        it: 'Costruito nel 1894, ospitava oltre duecento telai tessili ("Cotton Mill").',
      },
      {
        stem: 'What architectural feature provides natural lighting?',
        choices: ['(A) Underground mirrors', '(B) Sawtooth glass roofs', '(C) Open courtyard arches', '(D) Floor-to-ceiling south windows'],
        c: 1,
        it: 'I tetti a shed in vetro ("sawtooth glass roofs") diffondono luce naturale senza riflessi.',
      },
      {
        stem: 'What are visitors instructed to do inside the prototyping workshop?',
        choices: ['(A) Turn off their headsets', '(B) Take flash photographs', '(C) Stay on the marked timber walkway', '(D) Sign a guestbook'],
        c: 2,
        it: 'Restare sulla passerella in legno segnalata mentre attraversano il laboratorio attivo.',
      },
    ],
  },
];

const NEW_P5_DATA: Array<{
  stem: string;
  choices: [string, string, string, string];
  c: number;
  it: string;
  tag: string;
}> = [
  {
    stem: 'All laboratory visitors must wear antistatic shoe covers _______ entering the wafer fabrication bay.',
    choices: ['(A) prior to', '(B) whereas', '(C) unless', '(D) during that'],
    c: 0,
    it: '"Prior to + -ing" (= prima di entrare) regge correttamente il gerundio "entering".',
    tag: 'Part 5 • Prepositions',
  },
  {
    stem: 'Dr. Lindqvist’s keynote lecture was so _______ that attendees stayed thirty minutes past closing for Q&A.',
    choices: ['(A) engage', '(B) engaged', '(C) engaging', '(D) engagement'],
    c: 2,
    it: 'Aggettivo participiale attivo (-ing) per descrivere qualcosa che coinvolge ("engaging").',
    tag: 'Part 5 • Participial Adjectives',
  },
  {
    stem: 'Neither the regional sales director nor her district managers _______ informed of the tariff revision.',
    choices: ['(A) was', '(B) were', '(C) has', '(D) is'],
    c: 1,
    it: 'Con "Neither ... nor" il verbo concorda col soggetto più vicino ("managers" plurale → "were").',
    tag: 'Part 5 • Subject-Verb Agreement',
  },
  {
    stem: 'The procurement committee will evaluate all vendor bids _______ on durability, price, and lead time.',
    choices: ['(A) object', '(B) objective', '(C) objectively', '(D) objectivity'],
    c: 2,
    it: 'Avverbio "objectively" per modificare il verbo "will evaluate".',
    tag: 'Part 5 • Word Family',
  },
  {
    stem: 'Had we ordered the titanium fasteners two weeks earlier, assembly _______ on schedule yesterday.',
    choices: ['(A) would finish', '(B) will have finished', '(C) would have finished', '(D) had finished'],
    c: 2,
    it: 'Terzo condizionale invertito ("Had we ordered..." = "If we had ordered...") → "would have finished".',
    tag: 'Part 5 • Inverted Conditionals',
  },
  {
    stem: 'Please treat the attached merger valuation as strictly _______ until Friday’s press embargo lifts.',
    choices: ['(A) confide', '(B) confidential', '(C) confidentiality', '(D) confidently'],
    c: 1,
    it: '"Treat something as + aggettivo" → "strictly confidential" (strettamente riservato).',
    tag: 'Part 5 • Adjectives',
  },
  {
    stem: 'The updated mobile ticketing interface enables commuters _______ monthly passes in three taps.',
    choices: ['(A) renew', '(B) renewing', '(C) to renew', '(D) renewed'],
    c: 2,
    it: 'Struttura verbale obbligatoria: "enable someone TO do something".',
    tag: 'Part 5 • Verb Patterns',
  },
  {
    stem: 'Our Genoa terminal handled _______ container volume in Q3 than in any previous quarter.',
    choices: ['(A) greater', '(B) greatest', '(C) greatly', '(D) greatness'],
    c: 0,
    it: 'La presenza di "than" richiede il comparativo di maggioranza ("greater").',
    tag: 'Part 5 • Comparatives',
  },
  {
    stem: 'Employees _______ parking permits expire on December 31 may renew them online via the HR portal.',
    choices: ['(A) who', '(B) whom', '(C) whose', '(D) which'],
    c: 2,
    it: 'Pronome relativo possessivo ("whose parking permits" = i cui permessi di parcheggio).',
    tag: 'Part 5 • Relative Pronouns',
  },
  {
    stem: 'The board postponed the factory expansion _______ rising borrowing costs across the eurozone.',
    choices: ['(A) owing to', '(B) although', '(C) so that', '(D) in order'],
    c: 0,
    it: '"Owing to" (= a causa di) introduce un sintagma nominale ("rising borrowing costs").',
    tag: 'Part 5 • Cause Connectors',
  },
  {
    stem: 'Before _______ the high-voltage enclosure, technicians must verify zero residual charge with a multimeter.',
    choices: ['(A) open', '(B) opens', '(C) opening', '(D) opened'],
    c: 2,
    it: 'Dopo preposizione temporale ("Before") senza soggetto esplicito si usa la forma in -ing.',
    tag: 'Part 5 • Gerunds',
  },
  {
    stem: 'Bavaria Energy Labs offers generous tuition _______ for engineers pursuing part-time master’s degrees.',
    choices: ['(A) reimburse', '(B) reimbursed', '(C) reimbursing', '(D) reimbursement'],
    c: 3,
    it: 'Sostantivo composto standard nel lessico aziendale: "tuition reimbursement" (rimborso tasse universitarie).',
    tag: 'Part 5 • Business Collocations',
  },
  {
    stem: 'Only after the firmware was patched _______ operating without intermittent Bluetooth drops.',
    choices: ['(A) the headset began', '(B) did the headset begin', '(C) began the headset', '(D) has begun the headset'],
    c: 1,
    it: 'Con "Only after..." in posizione iniziale si applica l’inversione nella proposizione principale ("did the headset begin").',
    tag: 'Part 5 • Negative Inversion',
  },
  {
    stem: 'The new biodegradable foam protects fragile glassware just as _______ as conventional polystyrene.',
    choices: ['(A) reliable', '(B) reliably', '(C) reliability', '(D) reliant'],
    c: 1,
    it: 'Comparativo di uguaglianza riferito al verbo "protects" → serve l’avverbio "reliably".',
    tag: 'Part 5 • Adverbs of Manner',
  },
  {
    stem: 'Ms. Al-Mansoor asked whether all clinical trial records _______ archived on encrypted drives.',
    choices: ['(A) had been', '(B) has been', '(C) is being', '(D) will being'],
    c: 0,
    it: 'Discorso indiretto al passato con soggetto plurale ("records") → Past Perfect Passive "had been archived".',
    tag: 'Part 5 • Sequence of Tenses',
  },
  {
    stem: 'We need to find a more _______ venue because registrations have already exceeded four hundred.',
    choices: ['(A) space', '(B) spacious', '(C) spaciously', '(D) spacing'],
    c: 1,
    it: 'Aggettivo qualificativo per "venue": "a more spacious venue" (una sede più capiente).',
    tag: 'Part 5 • Adjectives',
  },
  {
    stem: 'Please refrain _______ using flash photography inside the rare manuscripts exhibition.',
    choices: ['(A) of', '(B) to', '(C) from', '(D) against'],
    c: 2,
    it: 'Collocazione fissa: "refrain FROM doing something" (astenersi dal fare qualcosa).',
    tag: 'Part 5 • Dependent Prepositions',
  },
  {
    stem: '_______ the two prototype heat pumps, the compact rotary model achieved a higher COP rating.',
    choices: ['(A) Between', '(B) Of', '(C) Among', '(D) Within'],
    c: 1,
    it: 'Espressione idiomatica comparativa con due elementi definiti: "Of the two..., the X achieved...".',
    tag: 'Part 5 • Comparative Idioms',
  },
  {
    stem: 'Every invoice exceeding five thousand euros requires dual _______ from Finance and Operations.',
    choices: ['(A) authorize', '(B) authorized', '(C) authorizing', '(D) authorization'],
    c: 3,
    it: 'Dopo l’aggettivo "dual" serve il sostantivo astratto "authorization".',
    tag: 'Part 5 • Nouns',
  },
  {
    stem: 'The R&D internship is open to graduate students _______ of their nationality or home university.',
    choices: ['(A) regardless', '(B) despite', '(C) instead', '(D) Mindset'],
    c: 0,
    it: 'Locuzione preposizionale fissa: "regardless of" (= a prescindere da).',
    tag: 'Part 5 • Fixed Expressions',
  },
  {
    stem: 'Our quality inspector noticed a _______ discrepancy between the CAD drawing and the machined flange.',
    choices: ['(A) slight', '(B) slightly', '(C) slightness', '(D) slightest'],
    c: 0,
    it: 'Tra articolo indeterminativo "a" e sostantivo "discrepancy" serve l’aggettivo positivo "slight".',
    tag: 'Part 5 • Adjectives',
  },
  {
    stem: 'Should you _______ any difficulty activating your campus license key, contact the IT Service Desk.',
    choices: ['(A) encountered', '(B) encountering', '(C) encounter', '(D) encounters'],
    c: 2,
    it: 'Primo condizionale formale invertito ("Should you encounter..." = "If you should encounter...") → verbo base.',
    tag: 'Part 5 • Formal Conditionals',
  },
  {
    stem: 'The municipality will widen the riverside bike lane _______ commuters can cycle safely year-round.',
    choices: ['(A) so that', '(B) in spite of', '(C) due to', '(D) whereas'],
    c: 0,
    it: '"So that" introduce una proposizione finale completa con soggetto e modale ("commuters can cycle").',
    tag: 'Part 5 • Purpose Clauses',
  },
  {
    stem: 'Technicians calibrated the spectrometer _______ themselves without waiting for the vendor’s engineer.',
    choices: ['(A) by', '(B) with', '(C) at', '(D) from'],
    c: 0,
    it: '"By themselves" = da soli / autonomamente.',
    tag: 'Part 5 • Reflexive Idioms',
  },
  {
    stem: 'We have received numerous _______ regarding our upcoming modular battery storage system.',
    choices: ['(A) inquire', '(B) inquiries', '(C) inquiring', '(D) inquisitive'],
    c: 1,
    it: 'Dopo "numerous" serve un sostantivo numerabile plurale: "inquiries" (richieste di informazioni).',
    tag: 'Part 5 • Countable Nouns',
  },
  {
    stem: 'Remember to back up your local repository before _______ the automated branch migration script.',
    choices: ['(A) execute', '(B) executes', '(C) executing', '(D) execution'],
    c: 2,
    it: 'Con complemento oggetto diretto ("the ... script") dopo "before" serve il gerundio verbale "executing".',
    tag: 'Part 5 • Gerund vs Noun',
  },
  {
    stem: 'The Turin plant’s output rose by nine percent _______ a two-day power outage in February.',
    choices: ['(A) notwithstanding', '(B) even though', '(C) nevertheless', '(D) while'],
    c: 0,
    it: '"Notwithstanding" (= nonostante) può fungere da preposizione davanti a un sintagma nominale.',
    tag: 'Part 5 • Formal Prepositions',
  },
  {
    stem: 'Because raw lithium prices stabilized, battery pack costs remained _______ flat throughout Q4.',
    choices: ['(A) relative', '(B) relatively', '(C) relativity', '(D) relate'],
    c: 1,
    it: 'Avverbio "relatively" davanti all’aggettivo "flat" ("relativamente stabili").',
    tag: 'Part 5 • Adverb + Adjective',
  },
  {
    stem: 'The keynote speaker _______ plane was diverted to Bergamo will join the morning panel via video link.',
    choices: ['(A) who', '(B) whose', '(C) whom', '(D) that'],
    c: 1,
    it: '"Whose plane" = il cui aereo.',
    tag: 'Part 5 • Relative Clauses',
  },
  {
    stem: 'All chemical reagents must be stored in _______ with European Union laboratory safety standards.',
    choices: ['(A) accord', '(B) according', '(C) accordance', '(D) accordingly'],
    c: 2,
    it: 'Locuzione fissa: "in accordance with" (= in conformità con).',
    tag: 'Part 5 • Prepositional Phrases',
  },
  {
    stem: 'Once the concrete foundation _______ cured for seven days, structural steel erection may begin.',
    choices: ['(A) has', '(B) will', '(C) had', '(D) was'],
    c: 0,
    it: '"Once + Present Perfect" ("has cured") per esprimere il completamento di un’azione prima di una futura.',
    tag: 'Part 5 • Time Clauses',
  },
  {
    stem: 'Attendees gave overwhelmingly _______ reviews to the hands-on robotics lab in Wing 2.',
    choices: ['(A) favor', '(B) favorable', '(C) favorably', '(D) favorite'],
    c: 1,
    it: '"Favorable reviews" = recensioni favorevoli/positive.',
    tag: 'Part 5 • Collocations',
  },
  {
    stem: 'Not until the final lap _______ overtake the defending solar-car champion.',
    choices: ['(A) the Politecnico team did', '(B) did the Politecnico team', '(C) overtook the Politecnico team', '(D) has the Politecnico team'],
    c: 1,
    it: '"Not until..." a inizio periodo richiede l’inversione ausiliare-soggetto nella principale ("did the Politecnico team overtake").',
    tag: 'Part 5 • Inversion',
  },
  {
    stem: 'For security reasons, temporary Wi-Fi tokens expire _______ after twenty-four hours.',
    choices: ['(A) automatic', '(B) automate', '(C) automatically', '(D) automation'],
    c: 2,
    it: 'Avverbio "automatically" in funzione modificatrice del verbo intransitivo "expire".',
    tag: 'Part 5 • Adverbs',
  },
  {
    stem: 'Our legal counsel advised us _______ signing the exclusivity clause without a volume guarantee.',
    choices: ['(A) against', '(B) without', '(C) over', '(D) under'],
    c: 0,
    it: '"Advise someone AGAINST doing something" = sconsigliare di fare qualcosa.',
    tag: 'Part 5 • Collocations',
  },
  {
    stem: 'The newly renovated reading hall can _______ up to three hundred students during exam weeks.',
    choices: ['(A) accommodate', '(B) accommodation', '(C) accommodating', '(D) accommodated'],
    c: 0,
    it: 'Dopo il modale "can" serve l’infinito senza to: "accommodate" (= ospitare/accogliere).',
    tag: 'Part 5 • Modal Verbs',
  },
  {
    stem: '_______ who wishes to present a poster at the October symposium must submit an abstract by Friday.',
    choices: ['(A) Whoever', '(B) Anyone', '(C) Everyone of', '(D) Those'],
    c: 1,
    it: '"Anyone who wishes..." (singolare concordato con "wishes").',
    tag: 'Part 5 • Indefinite Pronouns',
  },
  {
    stem: 'This year’s graduate recruitment campaign yielded _______ twice as many qualified applicants as last year’s.',
    choices: ['(A) near', '(B) nearly', '(C) nearest', '(D) nears'],
    c: 1,
    it: '"Nearly twice as many" = quasi il doppio ("near" invece significa vicino nello spazio).',
    tag: 'Part 5 • Near vs Nearly',
  },
];

const NEW_P6_DATA = [
  {
    id: 'lr-exp2-p6-g11',
    title: 'Memo: Cleanroom Gowning Protocol Update',
    content: `To: Semiconductor Lab Personnel\nFrom: Cleanroom Operations Manager\n\nEffective June 1, revised gowning procedures will apply to ISO Class 5 Bays A and B. Personnel must put on nitrile gloves [1] donning their hooded coveralls so sleeve cuffs remain sealed. [2].\n\nReusable anti-fog goggles will be sanitized nightly by our facilities [3]. Please report any torn garments immediately so replacements can be [4] before your shift.`,
    blanks: [
      { stem: 'Select the best word for blank [1].', choices: ['(A) before', '(B) whereas', '(C) unless', '(D) despite'], correctIndex: 0, it: '"Before donning..." indica la sequenza corretta della vestizione sterile.' },
      { stem: 'Select the best sentence for blank [2].', choices: ['(A) Step-by-step illustrated posters have been mounted inside the airlock.', '(B) The campus cafeteria now serves gluten-free pasta.', '(C) Annual bonuses are paid in December.', '(D) Outdoor parking Lot D was repaved.'], correctIndex: 0, it: 'Coerente col protocollo di vestizione nella camera bianca (airlock).' },
      { stem: 'Select the best word for blank [3].', choices: ['(A) staff', '(B) staffed', '(C) staffing', '(D) staffs'], correctIndex: 0, it: 'Sostantivo collettivo: "facilities staff".' },
      { stem: 'Select the best word for blank [4].', choices: ['(A) issued', '(B) issuing', '(C) issue', '(D) issues'], correctIndex: 0, it: 'Passivo con modale: "can be issued".' },
    ],
  },
  {
    id: 'lr-exp2-p6-g12',
    title: 'Email: Trade Fair Shipping Deadline',
    content: `Dear Exhibitors,\n\nWe are excited to welcome your engineering teams to next month’s Bologna Automation Expo. All heavy machinery crates destined for Hall 3 must arrive at our advance warehouse [1] September 14. [2].\n\nForklift crews will position crates directly onto your numbered booth space according to your submitted floor [3]. Please attach waterproof tracking labels [4] on at least two sides of each crate.`,
    blanks: [
      { stem: 'Select the best word for blank [1].', choices: ['(A) by', '(B) until', '(C) since', '(D) during'], correctIndex: 0, it: '"By + data" indica il termine ultimo entro cui arrivare.' },
      { stem: 'Select the best sentence for blank [2].', choices: ['(A) Shipments arriving after this cutoff will incur an express handling surcharge.', '(B) Bologna is famous for medieval towers.', '(C) Our accounting office uses cloud software.', '(D) Please water the lobby plants.'], correctIndex: 0, it: 'Spiega cosa succede alle spedizioni che arrivano oltre la scadenza del 14 settembre.' },
      { stem: 'Select the best word for blank [3].', choices: ['(A) layout', '(B) laid', '(C) laying', '(D) outlays'], correctIndex: 0, it: '"Floor layout" = planimetria dello stand.' },
      { stem: 'Select the best word for blank [4].', choices: ['(A) securely', '(B) secure', '(C) security', '(D) securing'], correctIndex: 0, it: 'Avverbio "securely" per modificare il verbo "attach".' },
    ],
  },
  {
    id: 'lr-exp2-p6-g13',
    title: 'Customer Notice: EuroCity Night Train Sleeping Cars',
    content: `Thank you for booking a sleeper compartment on the Milan–Munich EuroCity Express. Boarding begins thirty minutes prior to [1] at Track 11. [2].\n\nEach private cabin features an individual thermostat, universal power outlets, and complimentary morning espresso service. Should you have [3] dietary requirements for the breakfast tray, please notify your car attendant [4] boarding.`,
    blanks: [
      { stem: 'Select the best word for blank [1].', choices: ['(A) departure', '(B) depart', '(C) departed', '(D) departing'], correctIndex: 0, it: '"Prior to departure" (sostantivo dopo preposizione).' },
      { stem: 'Select the best sentence for blank [2].', choices: ['(A) Please have your digital QR ticket and passport ready for the attendant.', '(B) Ferry crossings take two hours.', '(C) Bicycle helmets are sold on Floor 2.', '(D) The museum closes on Mondays.'], correctIndex: 0, it: 'Istruzione pertinente alle operazioni d’imbarco sul treno notturno internazionale.' },
      { stem: 'Select the best word for blank [3].', choices: ['(A) specific', '(B) specify', '(C) specifically', '(D) specification'], correctIndex: 0, it: 'Aggettivo: "specific dietary requirements".' },
      { stem: 'Select the best word for blank [4].', choices: ['(A) upon', '(B) into', '(C) onto', '(D) among'], correctIndex: 0, it: '"Upon boarding" = al momento di salire a bordo.' },
    ],
  },
  {
    id: 'lr-exp2-p6-g14',
    title: 'Internal Announcement: Mentorship Pairing Program',
    content: `Dear Colleagues,\n\nApplications are now open for our Autumn Engineering Mentorship Program, which pairs newly hired graduates with senior principal engineers across European offices. Over the past three years, participants have reported [1] higher confidence when leading cross-functional sprints. [2].\n\nPairs meet for forty-five minutes twice a month, either in person [3] over video call. Sign-ups close this Friday so HR can [4] matches before October 1.`,
    blanks: [
      { stem: 'Select the best word for blank [1].', choices: ['(A) measurably', '(B) measure', '(C) measurable', '(D) measurement'], correctIndex: 0, it: 'Avverbio "measurably" davanti al comparativo "higher".' },
      { stem: 'Select the best sentence for blank [2].', choices: ['(A) Senior mentors also gain fresh perspectives on emerging campus tools.', '(B) The warehouse forklift was repaired.', '(C) Flights to Tokyo take twelve hours.', '(D) Printer toner is stored in Cabinet B.'], correctIndex: 0, it: 'Completa il quadro dei benefici reciproci del programma di mentorship.' },
      { stem: 'Select the best word for blank [3].', choices: ['(A) or', '(B) nor', '(C) and', '(D) but'], correctIndex: 0, it: 'Correlativo "either ... or".' },
      { stem: 'Select the best word for blank [4].', choices: ['(A) finalize', '(B) final', '(C) finally', '(D) finality'], correctIndex: 0, it: 'Dopo il modale "can" serve il verbo base "finalize".' },
    ],
  },
];

const NEW_P7_DATA: Array<{
  id: string;
  passages: Array<{ label: string; docType: 'email' | 'memo' | 'notice' | 'article' | 'schedule'; body: string }>;
  qs: Array<{ stem: string; choices: [string, string, string, string]; c: number; it: string }>;
}> = [
  {
    id: 'lr-exp2-p7-g11',
    passages: [
      {
        label: 'Email 1: Sensor Calibration Quote (#cal-904)',
        docType: 'email',
        body: `From: quotes@precision-metrology.ch\nTo: a.conti@polimi-aero.it\nSubject: Turnaround & Pricing — 6 Pressure Transducers\n\nDear Ing. Conti,\n\nStandard ISO-17025 calibration for six differential pressure transducers costs €90 per unit with a seven-business-day turnaround. Express 48-hour calibration is available for an additional €35 per unit. Return insured courier shipping to Milan is complimentary on orders exceeding €500.`,
      },
      {
        label: 'Email 2: Reply from Ing. Conti',
        docType: 'email',
        body: `From: a.conti@polimi-aero.it\nTo: quotes@precision-metrology.ch\nSubject: Re: Turnaround & Pricing — 6 Pressure Transducers\n\nThank you! Since our wind-tunnel slot isn’t until next month, standard seven-day service works fine for all six units. We are shipping the transducers today via DHL in padded case #PC-12.`,
      },
    ],
    qs: [
      {
        stem: 'How much will Ing. Conti’s laboratory pay in total for calibration?',
        choices: ['(A) €450', '(B) €540', '(C) €750', '(D) €590'],
        c: 1,
        it: '6 trasduttori × €90 (servizio standard) = €540, e poiché supera €500 la spedizione di ritorno è gratuita!',
      },
      {
        stem: 'Why did Ing. Conti decline the express 48-hour option?',
        choices: ['(A) Express service is unavailable in Milan', '(B) Their wind-tunnel test is not until next month', '(C) Only four transducers need testing', '(D) DHL lost case #PC-12'],
        c: 1,
        it: 'Il turno in galleria del vento è fissato solo per il mese prossimo.',
      },
      {
        stem: 'What benefit applies to Ing. Conti’s order?',
        choices: ['(A) Free spare cables', '(B) Free insured return courier shipping', '(C) A 20% academic discount', '(D) On-site technician visit'],
        c: 1,
        it: 'Con €540 (> €500), la spedizione assicurata di rientro a Milano è gratuita ("complimentary").',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g12',
    passages: [
      {
        label: 'Notice: Bovisa Makerspace Laser-Cutter Certification',
        docType: 'notice',
        body: `Students wishing to reserve the CO2 laser cutters in Makerspace Room M-04 must first complete two steps: (1) pass the 20-minute online Fire & Fume Quiz with a score of 90% or higher, and (2) attend a 30-minute supervised test cut on Tuesday or Thursday at 17:00.\n\nApproved materials include birch plywood up to 6 mm, cast acrylic, and cardboard. PVC and polycarbonate are strictly banned because they release corrosive chlorine fumes.`,
      },
    ],
    qs: [
      {
        stem: 'What minimum quiz score is required before booking a laser cutter?',
        choices: ['(A) 60%', '(B) 75%', '(C) 80%', '(D) 90%'],
        c: 3,
        it: 'È richiesto un punteggio pari o superiore al 90% nel quiz online.',
      },
      {
        stem: 'When are supervised test cuts held?',
        choices: ['(A) Daily at noon', '(B) Tuesdays and Thursdays at 17:00', '(C) Saturdays only', '(D) Every Monday morning'],
        c: 1,
        it: 'Il martedì e il giovedì alle ore 17:00.',
      },
      {
        stem: 'Why is PVC prohibited in the laser cutters?',
        choices: ['(A) It melts the wooden table', '(B) It releases corrosive chlorine fumes', '(C) It is thicker than 6 mm', '(D) It reflects the red pointer'],
        c: 1,
        it: 'Il PVC è vietato perché sprigiona fumi corrosivi di cloro.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g13',
    passages: [
      {
        label: 'Article: Turin District Adopts Smart Inductive Bus Charging',
        docType: 'article',
        body: `TURIN — Municipal transit operator GTT has embedded wireless inductive charging pads beneath the asphalt at three terminus stops along Route 18. Whenever an electric bus pauses for four minutes between passenger runs, underground coils transfer 200 kilowatts automatically without cables.\n\nBecause buses top up continuously throughout the day, onboard battery packs were downsized by 35 percent, freeing space for eight additional seats per vehicle.`,
      },
    ],
    qs: [
      {
        stem: 'How do buses on Route 18 recharge during the day?',
        choices: ['(A) By swapping battery packs at a depot', '(B) Via wireless pads buried at terminus stops', '(C) Through overhead trolley wires', '(D) Using rooftop solar film only'],
        c: 1,
        it: 'Tramite piastre di ricarica wireless a induzione integrate nell’asfalto ai capolinea.',
      },
      {
        stem: 'How long does a typical terminus charging pause last?',
        choices: ['(A) Four minutes', '(B) Thirty-five minutes', '(C) Two hours', '(D) Overnight only'],
        c: 0,
        it: 'Quattro minuti di sosta al capolinea tra una corsa e l’altra.',
      },
      {
        stem: 'What secondary benefit resulted from downsizing the battery packs?',
        choices: ['(A) Higher top highway speed', '(B) Space for eight extra passenger seats', '(C) Quieter horn alerts', '(D) Smaller tires'],
        c: 1,
        it: 'Ridurre le batterie del 35% ha liberato spazio per otto posti a sedere aggiuntivi.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g14',
    passages: [
      {
        label: 'Schedule: NordTech Software Onboarding — Day 1',
        docType: 'schedule',
        body: `09:30 – 10:15 | Laptop & YubiKey Setup | IT Desk (Floor 2)\n10:30 – 11:45 | Monorepo & CI Pipeline Walkthrough | Ing. Elena Riva (Room 402)\n12:00 – 13:15 | Team Welcome Lunch | Rooftop Bistro\n13:30 – 15:00 | Security & GDPR Workshop | Legal & SecOps (Room 305*)\n\n*Note: Engineers joining the Mobile iOS Squad should attend the Swift Accessibility Clinic in Room 210 instead of the 13:30 general workshop; they will complete Security & GDPR on Wednesday.`,
      },
      {
        label: 'Email: Welcome Note to Samuele Villa',
        docType: 'email',
        body: `Hi Samuele,\n\nWelcome to the Mobile iOS Squad! I’ll meet you at Reception at 09:20 Monday to walk you up to Floor 2. Don’t forget to bring a government photo ID so IT can issue your hardware YubiKey.\n\nBest,\nChiara`,
      },
    ],
    qs: [
      {
        stem: 'What must Samuele bring on Monday morning?',
        choices: ['(A) His personal laptop', '(B) A government photo ID', '(C) Printed tax forms', '(D) Safety shoes'],
        c: 1,
        it: 'Deve portare un documento d’identità con foto per il rilascio della YubiKey.',
      },
      {
        stem: 'Where should Samuele go at 13:30 on Monday?',
        choices: ['(A) Room 305', '(B) Room 402', '(C) Room 210', '(D) Rooftop Bistro'],
        c: 2,
        it: 'Incrociando i due testi: Samuele entra nella Mobile iOS Squad, quindi alle 13:30 deve andare in Room 210 (Swift Accessibility Clinic)!',
      },
      {
        stem: 'When will Samuele complete the Security & GDPR Workshop?',
        choices: ['(A) Monday morning', '(B) Tuesday afternoon', '(C) Wednesday', '(D) Next month'],
        c: 2,
        it: 'La nota specifica che i membri del team iOS completeranno Security & GDPR mercoledì.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g15',
    passages: [
      {
        label: 'Memo: Corporate Rail-First Travel Policy',
        docType: 'memo',
        body: `To: All European Consultants\nFrom: Sustainability & Travel Office\n\nStarting November 1, employees traveling between offices connected by direct high-speed rail under four hours—such as Milan–Rome, Milan–Zurich, or Paris–Lyon—are required to book train travel rather than short-haul flights.\n\nExceptions require pre-approval from a practice partner and are granted only when connecting directly to an intercontinental flight on the same ticket.`,
      },
    ],
    qs: [
      {
        stem: 'When must employees choose rail over flying?',
        choices: ['(A) For all trips regardless of distance', '(B) When direct high-speed rail takes under four hours', '(C) Only during summer months', '(D) Only for domestic Italian trips'],
        c: 1,
        it: 'Quando esiste un collegamento ferroviario diretto ad alta velocità inferiore alle quattro ore.',
      },
      {
        stem: 'Which route is explicitly mentioned as covered by the policy?',
        choices: ['(A) Milan–London', '(B) Milan–Zurich', '(C) Rome–Madrid', '(D) Zurich–Berlin'],
        c: 1,
        it: 'Nel testo sono citate esplicitamente Milan–Rome, Milan–Zurich e Paris–Lyon.',
      },
      {
        stem: 'Under what condition is an exception granted?',
        choices: ['(A) Whenever airfare is €10 cheaper', '(B) When connecting to an intercontinental flight with partner approval', '(C) If the employee prefers airline miles', '(D) On Fridays'],
        c: 1,
        it: 'Solo in coincidenza con un volo intercontinentale sullo stesso biglietto e previa approvazione di un partner.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g16',
    passages: [
      {
        label: 'Notice: Library Rare Engineering Archives Digitization',
        docType: 'notice',
        body: `From October 5 through October 23, the Historical Aeronautics Collection on Level B1 will be closed to walk-in browsing while archivists scan fragile 1920s wind-tunnel notebooks.\n\nResearchers needing specific folios during this period may submit up to three call numbers via the Online Request Form; scanned high-resolution TIFF files will be delivered by email within 48 hours at no cost.`,
      },
    ],
    qs: [
      {
        stem: 'Why is Level B1 closed to walk-in visitors in October?',
        choices: ['(A) Flood damage repair', '(B) Digitization of historical 1920s notebooks', '(C) Asbestos removal', '(D) New carpet installation'],
        c: 1,
        it: 'Gli archivisti stanno scansionando i delicati taccuini della galleria del vento degli anni ’20.',
      },
      {
        stem: 'How many items may a researcher request online?',
        choices: ['(A) One per month', '(B) Up to three call numbers', '(C) Ten printed volumes', '(D) Unlimited folders'],
        c: 1,
        it: 'Fino a tre segnature ("up to three call numbers").',
      },
      {
        stem: 'How will requested materials be provided?',
        choices: ['(A) By postal courier', '(B) As free high-resolution TIFF scans within 48 hours', '(C) At the main bookstore for €5', '(D) After November 1 only'],
        c: 1,
        it: 'Come file TIFF ad alta risoluzione inviati gratuitamente via email entro 48 ore.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g17',
    passages: [
      {
        label: 'Email: Firmware Update v2.4 for SmartTherm Valves',
        docType: 'email',
        body: `Dear Building Manager,\n\nTonight at 23:00 CET, our cloud gateway will push Firmware v2.4 to all 180 SmartTherm radiator valves in Tower B. The update introduces open-window detection, automatically pausing heating for twenty minutes if room temperature drops sharply by more than 2°C.\n\nValves will recalibrate motor pins briefly at 23:15, producing a soft three-second hum. No tenant action is required.`,
      },
    ],
    qs: [
      {
        stem: 'What new capability does Firmware v2.4 add?',
        choices: ['(A) Voice assistant speaker music', '(B) Automatic open-window heating pause', '(C) Smoke alarm sirens', '(D) Water leak shutoff'],
        c: 1,
        it: 'Rilevamento finestra aperta con pausa automatica del riscaldamento per 20 minuti.',
      },
      {
        stem: 'What triggers the twenty-minute pause?',
        choices: ['(A) A sharp temperature drop exceeding 2°C', '(B) Midnight timer schedules', '(C) Pressing a wall switch', '(D) High outdoor humidity'],
        c: 0,
        it: 'Un brusco calo della temperatura ambiente superiore a 2°C.',
      },
      {
        stem: 'What will happen at 23:15 CET?',
        choices: ['(A) Building electricity will shut off', '(B) Valves will make a brief hum during pin recalibration', '(C) Tenants must reset thermostats', '(D) Technicians will enter each room'],
        c: 1,
        it: 'Le valvole emetteranno un leggero ronzio di tre secondi ricalibrando il perno motore.',
      },
    ],
  },
  {
    id: 'lr-exp2-p7-g18',
    passages: [
      {
        label: 'Article: Emilia Packaging S.p.A. Wins Recyclable Blister Contract',
        docType: 'article',
        body: `BOLOGNA — Emilia Packaging S.p.A. has signed a four-year supply agreement with Swiss pharmaceutical maker Helvetia Med to replace multi-layer PVC-aluminum pill packs with mono-material polypropylene blisters.\n\nUnlike laminated packs that require energy-intensive chemical separation, the single-polymer blisters can enter standard household recycling streams while maintaining an equivalent moisture barrier for thirty-six months.`,
      },
    ],
    qs: [
      {
        stem: 'What is the main advantage of the new pill blisters?',
        choices: ['(A) They dissolve in water', '(B) They are made of a single recyclable polymer', '(C) They contain twice as many pills', '(D) They are made of thick glass'],
        c: 1,
        it: 'Essendo monomateriale in polipropilene, possono entrare nei normali flussi di riciclo domestico.',
      },
      {
        stem: 'Why were older PVC-aluminum packs difficult to recycle?',
        choices: ['(A) They required energy-intensive chemical separation', '(B) They were painted black', '(C) They weighed over one kilogram', '(D) They rusted in transit'],
        c: 0,
        it: 'Richiedevano una separazione chimica ad alto consumo energetico.',
      },
      {
        stem: 'How long does the new blister maintain its moisture barrier?',
        choices: ['(A) Four months', '(B) Twelve months', '(C) Twenty-four months', '(D) Thirty-six months'],
        c: 3,
        it: 'Mantiene una barriera contro l’umidità equivalente per trentasei mesi ("thirty-six months").',
      },
    ],
  },
];

export const EXTRA_LR_POOL: LRStimulusGroup[] = [
  // Part 1 (10 new groups)
  ...NEW_P1_DATA.map((item, idx) => ({
    id: item.id,
    part: 1 as const,
    section: 'listening' as const,
    packId: 'ext-pack-2',
    accent: item.accent,
    svgScene: item.svgScene,
    audioScript: item.choices.join(' '),
    questions: [
      {
        id: `${item.id}-q`,
        groupId: item.id,
        part: 1 as const,
        section: 'listening' as const,
        questionNumber: 11 + idx,
        stem: 'Look at the photograph and select the statement that best describes what you see.',
        choices: item.choices,
        correctIndex: item.correctIndex,
        explanationEn: `Correct statement: ${item.choices[item.correctIndex]}`,
        explanationIt: item.it,
        grammarTag: 'Part 1 • Photographs',
      },
    ],
  })),

  // Part 2 (36 new groups)
  ...NEW_P2_DATA.map((item, idx) => {
    const id = `lr-exp2-p2-g${15 + idx}`;
    return {
      id,
      part: 2 as const,
      section: 'listening' as const,
      packId: 'ext-pack-2',
      accent: ACCENTS[idx % ACCENTS.length],
      audioScript: `Question: ${item.q} ${item.choices.join(' ')}`,
      questions: [
        {
          id: `${id}-q`,
          groupId: id,
          part: 2 as const,
          section: 'listening' as const,
          questionNumber: 15 + idx,
          stem: 'Listen to the question and three responses. Choose the best response.',
          choices: item.choices,
          correctIndex: item.c,
          explanationEn: `Best response: ${item.choices[item.c]}`,
          explanationIt: item.it,
          grammarTag: 'Part 2 • Question-Response',
        },
      ],
    };
  }),

  // Part 3 (6 new conversations = 18 Q)
  ...NEW_P3_DATA.map((conv, idx) => ({
    id: conv.id,
    part: 3 as const,
    section: 'listening' as const,
    packId: 'ext-pack-2',
    accent: conv.accent,
    audioScript: conv.script,
    questions: conv.qs.map((q, qIdx) => ({
      id: `${conv.id}-q${qIdx + 1}`,
      groupId: conv.id,
      part: 3 as const,
      section: 'listening' as const,
      questionNumber: 50 + idx * 3 + qIdx,
      stem: q.stem,
      choices: q.choices,
      correctIndex: q.c,
      explanationEn: `Correct answer: ${q.choices[q.c]}`,
      explanationIt: q.it,
      grammarTag: 'Part 3 • Conversation',
    })),
  })),

  // Part 4 (6 new talks = 18 Q)
  ...NEW_P4_DATA.map((talk, idx) => ({
    id: talk.id,
    part: 4 as const,
    section: 'listening' as const,
    packId: 'ext-pack-2',
    accent: talk.accent,
    audioScript: talk.script,
    questions: talk.qs.map((q, qIdx) => ({
      id: `${talk.id}-q${qIdx + 1}`,
      groupId: talk.id,
      part: 4 as const,
      section: 'listening' as const,
      questionNumber: 80 + idx * 3 + qIdx,
      stem: q.stem,
      choices: q.choices,
      correctIndex: q.c,
      explanationEn: `Correct answer: ${q.choices[q.c]}`,
      explanationIt: q.it,
      grammarTag: 'Part 4 • Talk',
    })),
  })),

  // Part 5 (38 new single-sentence items)
  ...NEW_P5_DATA.map((item, idx) => {
    const id = `lr-exp2-p5-g${23 + idx}`;
    return {
      id,
      part: 5 as const,
      section: 'reading' as const,
      packId: 'ext-pack-2',
      questions: [
        {
          id: `${id}-q`,
          groupId: id,
          part: 5 as const,
          section: 'reading' as const,
          questionNumber: 120 + idx,
          stem: item.stem,
          choices: item.choices,
          correctIndex: item.c,
          explanationEn: `Correct choice: ${item.choices[item.c]}`,
          explanationIt: item.it,
          grammarTag: item.tag,
        },
      ],
    };
  }),

  // Part 6 (4 new 4-blank passages = 16 Q)
  ...NEW_P6_DATA.map((p, pIdx) => ({
    id: p.id,
    part: 6 as const,
    section: 'reading' as const,
    packId: 'ext-pack-2',
    passages: [{ label: p.title, docType: 'memo' as const, body: p.content }],
    questions: p.blanks.map((b, bIdx) => ({
      id: `${p.id}-q${bIdx + 1}`,
      groupId: p.id,
      part: 6 as const,
      section: 'reading' as const,
      questionNumber: 160 + pIdx * 4 + bIdx,
      stem: b.stem,
      choices: b.choices as [string, string, string, string],
      correctIndex: b.correctIndex,
      explanationEn: `Correct choice: ${b.choices[b.correctIndex]}`,
      explanationIt: b.it,
      grammarTag: 'Part 6 • Text Completion',
    })),
  })),

  // Part 7 (8 new 3-question reading sets = 24 Q)
  ...NEW_P7_DATA.map((p, idx) => ({
    id: p.id,
    part: 7 as const,
    section: 'reading' as const,
    packId: 'ext-pack-2',
    passages: p.passages,
    questions: p.qs.map((q, qIdx) => ({
      id: `${p.id}-q${qIdx + 1}`,
      groupId: p.id,
      part: 7 as const,
      section: 'reading' as const,
      questionNumber: 180 + idx * 3 + qIdx,
      stem: q.stem,
      choices: q.choices,
      correctIndex: q.c,
      explanationEn: `Correct answer: ${q.choices[q.c]}`,
      explanationIt: q.it,
      grammarTag: 'Part 7 • Reading Comprehension',
    })),
  })),
];
