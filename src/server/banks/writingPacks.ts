import type { WritingQ8Ideas, WritingTaskSpec } from '../../shared/types';
import { SEED_WRITING_TASKS } from '../seedBank';
import { ALL_SVG_SCENES } from './svgScenes';

const ESSAY_SIDE_LABELS: Array<{ agree: string; disagree: string }> = [
  { agree: 'Side A — Hybrid / Remote Schedule', disagree: 'Side B — Full-Time In-Office' },
  { agree: 'Agree — Promote & Train Current Staff', disagree: 'Disagree — Hire External Managers' },
  { agree: 'Side A — Mandatory Internships First', disagree: 'Side B — Faster Academic Coursework' },
  { agree: 'Side A — Individual Achievements', disagree: 'Side B — Overall Team Success' },
  { agree: 'Agree — Paperless Cloud Offices', disagree: 'Disagree — Keep Physical Key Contracts' },
  { agree: 'Agree — In-Person Trips Still Essential', disagree: 'Disagree — Video Calls Are Enough' },
  { agree: 'Recommend — Take a Gap Year', disagree: 'Recommend — Start Master’s Immediately' },
  { agree: 'Agree — Open-Plan Offices', disagree: 'Disagree — Private Offices / Cubicles' },
  { agree: 'Agree — Use AI Customer Chatbots', disagree: 'Disagree — Keep Human Representatives' },
  { agree: 'Side A — Large Multinational', disagree: 'Side B — Small Agile Startup' },
];

const ESSAY_PROMPTS = [
  'Some companies require employees to work in the office five days a week, while others allow them to work remotely or on a hybrid schedule. Which working arrangement do you think is better for overall productivity and employee satisfaction? Support your opinion with specific reasons and examples.',
  'Do you agree or disagree with the following statement? Companies should invest more resources in promoting and training current employees rather than hiring external candidates for managerial positions. Support your position with specific arguments.',
  'Many universities are introducing mandatory internships for all undergraduate and graduate students before they can graduate. Do you think practical work experience is more valuable for students than completing traditional academic coursework faster? Explain your perspective.',
  'When evaluating an employee for an annual performance bonus, should an organization base the decision mainly on individual achievements or on the success of the team as a whole? Give reasons and examples.',
  'Some business organizations are moving entirely toward paperless offices and digital cloud archives, while others still maintain physical documentation for key contracts. Do you think completely paperless offices are practical and secure? Why or why not?',
  'With modern video conferencing and digital collaboration platforms, many companies have reduced international business travel. Do you believe that in-person business trips are still necessary for building strong international partnerships? Support your view.',
  'Some experts recommend that university students should take a one-year break (a gap year) to gain work experience or travel before beginning their master’s degree. What are the advantages and disadvantages of this choice? What do you recommend?',
  'Do you agree or disagree that companies should implement open-plan office spaces rather than individual private offices or partitioned cubicles? Explain your reasons.',
  'Should businesses replace routine customer service representatives with artificial intelligence chatbots to cut costs? Provide specific reasons and examples for your stance.',
  'Is it better for a professional starting their career to work for a large multinational corporation or a small agile startup company? Defend your choice with specific arguments.',
];

// 9 distinct email pairs for Tests 2..10 (Test 1 uses SEED_WRITING_TASKS Q6 & Q7)
const EMAIL_SCENARIOS = [
  {
    q6: {
      from: 'Marco Galli <m.galli@milano-logistics.it>',
      to: 'Candidate / Facility Manager <operations@polimi-client.com>',
      subject: 'Inquiry regarding shipment delivery window for project sensors',
      sent: 'Monday, May 18, 08:45 AM',
      body: 'Dear Facility Manager,\n\nI am contacting you regarding the sensor batch (Tracking #IT-88421) scheduled for delivery to your Bovisa laboratory this Wednesday. Our driver requires access confirmation to loading dock 3.\n\nCould you please let us know what time dock 3 will be open, whether any security badges are required for vehicle entry, and who will be on site to inspect the shipment?\n\nSincerely,\nMarco Galli\nMilano Logistics S.p.A.',
      directives: [
        'Confirm the loading dock operating hours on Wednesday',
        'Explain the security badge procedure for the driver',
        'Identify the staff member who will receive and sign for the shipment',
      ],
    },
    q7: {
      from: 'Dr. Evelyn Ward <e.ward@cambridge-materials.ac.uk>',
      to: 'Research Team <research@polimi-consortium.eu>',
      subject: 'Proposed date for consortium quarterly review meeting',
      sent: 'Tuesday, May 19, 14:15 PM',
      body: 'Dear Colleagues,\n\nWe need to reschedule our upcoming European Consortium quarterly progress review originally planned for next month in Milan. Due to unforeseen university commitments in Cambridge, neither Professor Adams nor I can travel on June 15.\n\nCould you please propose two alternative dates later in June, indicate whether virtual hybrid attendance will be supported, and suggest which agenda items should be prioritized?\n\nBest regards,\nDr. Evelyn Ward',
      directives: [
        'Propose two alternative dates in late June for the meeting',
        'Confirm hybrid video-conferencing availability and platform details',
        'Recommend at least two high-priority agenda topics for discussion',
      ],
    },
  },
  {
    q6: {
      from: 'Sara Leone <s.leone@polimi-events.it>',
      to: 'Exhibition Coordinator <events@tech-summit.com>',
      subject: 'Audio-Visual equipment requirements for keynote hall',
      sent: 'Wednesday, June 3, 10:20 AM',
      body: 'Dear Coordinator,\n\nWe are preparing the final floor plan for the upcoming engineering summit. Several keynote speakers have requested wireless lapel microphones and high-definition laser projectors.\n\nCould you please confirm the current AV equipment inventory in Hall A, state whether technical staff will be on standby during the morning session, and provide the Wi-Fi credentials for the presenters?\n\nBest regards,\nSara Leone',
      directives: [
        'Confirm the available microphones and projection equipment in Hall A',
        'State whether technical support staff will be present during the morning',
        'Provide the requested presenter Wi-Fi access details',
      ],
    },
    q7: {
      from: 'Davide Conti <d.conti@autotech-solutions.de>',
      to: 'Procurement Specialist <procurement@polimi-energy.it>',
      subject: 'Follow-up on quotation #QT-4402 for battery testing chambers',
      sent: 'Thursday, June 4, 16:30 PM',
      body: 'Dear Procurement Team,\n\nWe submitted quotation #QT-4402 last week for two environmental test chambers. As mentioned previously, our manufacturing facility has limited production slots available for delivery before September.\n\nCould you please inform us about the status of your internal approval, clarify your tax exemption status, and confirm your preferred delivery address?\n\nKind regards,\nDavide Conti',
      directives: [
        'Provide an update on the purchase order approval timeline',
        'Clarify the organization’s tax exemption documentation',
        'Confirm the exact shipping address and laboratory contact',
      ],
    },
  },
  {
    q6: {
      from: 'Hannah Lindqvist <h.lindqvist@nordic-grid.se>',
      to: 'Lab Coordinator <lab-coord@polimi-energy.it>',
      subject: 'Visiting researcher badge & safety briefing for July',
      sent: 'Friday, June 12, 09:15 AM',
      body: 'Hello,\n\nTwo of my doctoral researchers will visit your Milan smart-grid testbed from July 6 to July 17.\n\nCould you let me know what safety training is required before they enter the high-voltage bay, where they should collect their temporary access badges, and whether campus guest housing is available nearby?\n\nThank you,\nDr. Hannah Lindqvist',
      directives: [
        'Specify the mandatory safety briefing for the high-voltage bay',
        'Explain where and when to pick up temporary visitor badges',
        'Provide information or a link for campus guest housing options',
      ],
    },
    q7: {
      from: 'Thomas Weber <t.weber@munich-sensors.de>',
      to: 'Customer Relations <support@aerotech-italia.it>',
      subject: 'Warranty replacement request for thermal camera #TC-902',
      sent: 'Monday, June 15, 11:05 AM',
      body: 'Dear Support Team,\n\nOne of the three thermal imaging cameras we purchased in January (#TC-902) has developed a calibration drift during outdoor drone flights.\n\nPlease let us know how to initiate a warranty return, whether a loaner unit can be dispatched during repair, and how long the calibration turnaround typically takes.\n\nRegards,\nThomas Weber',
      directives: [
        'Explain the step-by-step warranty RMA return procedure',
        'Confirm whether a temporary loaner camera is available',
        'State the estimated repair and recalibration turnaround time',
      ],
    },
  },
  {
    q6: {
      from: 'Chiara Moretti <c.moretti@genoa-ports.it>',
      to: 'Operations Desk <ops@ligurian-shipping.eu>',
      subject: 'Berth assignment change for vessel MV Aurora',
      sent: 'Tuesday, July 7, 07:50 AM',
      body: 'Good morning,\n\nDue to scheduled crane maintenance at Pier 2, MV Aurora will need an alternative berth upon arrival this Friday.\n\nCould you confirm the new pier number, tell us whether tugboat assistance is included, and indicate the deadline for submitting the updated cargo manifest?\n\nBest regards,\nChiara Moretti',
      directives: [
        'Confirm the newly assigned pier number for Friday’s arrival',
        'Clarify whether tugboat assistance is included in port fees',
        'State the exact deadline for submitting the updated manifest',
      ],
    },
    q7: {
      from: 'Liam O’Connor <liam@celtic-cloud.ie>',
      to: 'Enterprise Client <it-admin@euronet-fiber.eu>',
      subject: 'Scheduled API v3 migration & downtime notice',
      sent: 'Wednesday, July 8, 15:40 PM',
      body: 'Hi IT Team,\n\nWe are planning to upgrade your Dublin analytics cluster to API v3 next Sunday.\n\nBefore we lock in the maintenance window, could you confirm that 02:00–04:00 UTC works for your users, verify who will act as your on-call contact, and tell us if you need a sandbox key for pre-flight testing?\n\nCheers,\nLiam O’Connor',
      directives: [
        'Approve or propose an adjustment to the 02:00–04:00 UTC window',
        'Provide the name and phone number of the on-call engineer',
        'Request or decline a sandbox API key for pre-flight testing',
      ],
    },
  },
  {
    q6: {
      from: 'Prof. Matteo Ferri <m.ferri@polimi-design.it>',
      to: 'Workshop Vendors <printing@tuscan-design.it>',
      subject: 'Quote request for 3D-printed exhibition models',
      sent: 'Thursday, July 16, 13:10 PM',
      body: 'Dear Printing Team,\n\nOur architecture department needs twelve scale models printed in matte white resin for the October Design Congress.\n\nCould you send an estimated unit price, confirm whether STL or STEP files are preferred, and let us know if express courier delivery to Milan is available?\n\nBest,\nProf. Matteo Ferri',
      directives: [
        'Provide a unit price estimate or quote timeline for 12 models',
        'Specify the preferred 3D CAD file format (STL vs STEP)',
        'Confirm express courier delivery availability to Milan',
      ],
    },
    q7: {
      from: 'Nadia Al-Mansoor <n.almansoor@zurich-med.ch>',
      to: 'Quality Assurance <qa@helvetia-biotech.ch>',
      subject: 'Follow-up on ISO-13485 audit corrective actions',
      sent: 'Friday, July 17, 16:00 PM',
      body: 'Dear QA Lead,\n\nThank you for sending the preliminary ISO-13485 audit report. We noted two minor observations regarding cleanroom log signatures.\n\nCould you clarify the deadline for submitting our corrective action plan, confirm whether digital signatures are acceptable, and let us know when the follow-up review will occur?\n\nSincerely,\nNadia Al-Mansoor',
      directives: [
        'State the submission deadline for the corrective action plan',
        'Confirm whether electronic/digital signatures meet compliance rules',
        'Propose a date or timeframe for the follow-up audit review',
      ],
    },
  },
  {
    q6: {
      from: 'Giulia Rinaldi <g.rinaldi@emilia-robotics.it>',
      to: 'Career Fair Coordinator <careers@polimi.it>',
      subject: 'Booth setup & power requirements for Autumn Career Day',
      sent: 'Monday, Sept 7, 10:05 AM',
      body: 'Hello Career Service,\n\nEmilia Robotics will bring a live collaborative robotic arm to our booth at next month’s Career Day.\n\nCould you confirm the dimensions of our assigned booth, let us know if a 230V power outlet is provided, and tell us when our setup van can enter the campus courtyard?\n\nThank you,\nGiulia Rinaldi',
      directives: [
        'Confirm the booth dimensions in meters',
        'Verify 230V power outlet availability at the booth',
        'Specify the vehicle access hours for unloading equipment',
      ],
    },
    q7: {
      from: 'Robert King <r.king@global-logistics.co.uk>',
      to: 'Finance Team <billing@polimi-studio.it>',
      subject: 'Discrepancy on Invoice #INV-2026-819',
      sent: 'Tuesday, Sept 8, 14:45 PM',
      body: 'Dear Finance Team,\n\nWe received Invoice #INV-2026-819 for last month’s freight forwarding services, but the customs brokerage fee appears to be billed twice.\n\nCould you review the itemized charges, issue a corrected PDF invoice if needed, and confirm an extended payment due date while this is resolved?\n\nKind regards,\nRobert King',
      directives: [
        'Acknowledge the duplicate charge review on Invoice #INV-2026-819',
        'State when the corrected PDF invoice will be issued',
        'Confirm a revised payment due date without late fees',
      ],
    },
  },
  {
    q6: {
      from: 'Claire Laurent <c.laurent@lyon-energy.fr>',
      to: 'Conference Secretariat <info@smartgrid-forum.eu>',
      subject: 'Speaker slide deck format & rehearsal slot',
      sent: 'Wednesday, Sept 23, 09:30 AM',
      body: 'Dear Secretariat,\n\nI will be delivering the morning plenary on HVDC networks next Friday.\n\nCould you tell me whether 16:9 PowerPoint or PDF slides are preferred, when I can test my laptop with the auditorium projector, and whether my talk will be livestreamed?\n\nBest regards,\nDr. Claire Laurent',
      directives: [
        'Confirm the preferred slide aspect ratio and file format',
        'Offer a specific time slot for the AV rehearsal',
        'Clarify whether the plenary session will be livestreamed',
      ],
    },
    q7: {
      from: 'Paolo Fontana <p.fontana@solar-inverters.it>',
      to: 'Warehouse Manager <warehouse@bavaria-energy.de>',
      subject: 'Return pickup for 15 pallets of surplus solar brackets',
      sent: 'Thursday, Sept 24, 17:10 PM',
      body: 'Hi Warehouse Team,\n\nOur Munich installation finished early and we have fifteen unopened pallets of mounting brackets ready to return to your central depot.\n\nCould you confirm your restocking fee policy, let us know which days your receiving bay accepts returns, and tell us which reference code to print on the pallets?\n\nThanks,\nPaolo Fontana',
      directives: [
        'Explain the restocking fee policy for unopened pallets',
        'List the receiving bay operating days and hours',
        'Provide the exact return reference code to label the pallets',
      ],
    },
  },
  {
    q6: {
      from: 'Kenji Sato <k.sato@hydrogen-labs.jp>',
      to: 'Safety Office <safety@polimi-campus.it>',
      subject: 'Storage permit for compressed nitrogen cylinders',
      sent: 'Friday, Oct 2, 11:25 AM',
      body: 'Dear Safety Office,\n\nOur fuel-cell testing bench requires four high-purity nitrogen cylinders starting next week.\n\nCould you tell us which safety form we must file, where empty cylinders should be stored, and whether automatic leak sensors must be inspected prior to delivery?\n\nSincerely,\nDr. Kenji Sato',
      directives: [
        'Name the required safety permit form and where to submit it',
        'Specify the designated storage cage for empty cylinders',
        'Confirm whether a pre-delivery leak-sensor inspection is needed',
      ],
    },
    q7: {
      from: 'Federica Riva <f.riva@voice-ux.it>',
      to: 'HR Recruiting <talent@polimi-innovations.it>',
      subject: 'Follow-up after Senior UX Engineer interview',
      sent: 'Monday, Oct 5, 10:40 AM',
      body: 'Dear Recruiting Team,\n\nThank you for the engaging panel interview yesterday for the Senior UX Engineer role. I am very excited about the accessibility roadmap.\n\nCould you share the expected timeline for the final hiring decision, let me know if any additional portfolio samples are needed, and confirm whether relocation support is included?\n\nBest regards,\nFederica Riva',
      directives: [
        'Provide an estimated timeline for the final hiring decision',
        'Indicate whether any additional portfolio materials are required',
        'Clarify the company’s relocation support policy',
      ],
    },
  },
  {
    q6: {
      from: 'Viktor Horvath <v.horvath@terahertz-comm.hu>',
      to: 'Journal Editor <editor@ieee-symposium.org>',
      subject: 'Camera-ready manuscript revision for Paper #412',
      sent: 'Tuesday, Oct 13, 15:00 PM',
      body: 'Dear Editor,\n\nWe have incorporated all three reviewers’ comments into our Terahertz Antenna manuscript (#412).\n\nCould you confirm the final upload deadline for the camera-ready PDF, state whether high-resolution EPS figures are mandatory, and confirm if at least one author must register by Friday?\n\nBest regards,\nDr. Viktor Horvath',
      directives: [
        'Confirm the final upload deadline for camera-ready PDFs',
        'Clarify the figure format requirements (EPS vs PNG/PDF)',
        'Confirm the author registration requirement and deadline',
      ],
    },
    q7: {
      from: 'Beatrice Morandi <b.morandi@exec-tech.it>',
      to: 'Hotel Events <events@grandhotel-milano.it>',
      subject: 'Executive dinner reservation & AV setup for December 3',
      sent: 'Wednesday, Oct 14, 16:55 PM',
      body: 'Good afternoon,\n\nWe would like to book the Panoramic Dining Room for 45 engineering executives on December 3.\n\nCould you confirm room availability for that evening, send two three-course menu options including vegetarian dishes, and let us know if a wireless microphone is included?\n\nKind regards,\nIng. Beatrice Morandi',
      directives: [
        'Confirm availability of the Panoramic Dining Room on December 3',
        'Outline two three-course menu options with vegetarian choices',
        'State whether a wireless microphone is included in the room fee',
      ],
    },
  },
];

// 9 distinct 5-pair sets of mandatory words for Q1–Q5 in Tests 2..10 (100% disjoint from SEED_WRITING_TASKS)
const TEST_WORD_PAIRS: Array<Array<[string, string]>> = [
  [
    ['gesture', 'whiteboard'],
    ['count', 'rack'],
    ['collaborate', 'computer'],
    ['stand', 'yellow'],
    ['examine', 'microscope'],
  ],
  [
    ['compare', 'bar'],
    ['organize', 'warehouse'],
    ['type', 'laptop'],
    ['board', 'train'],
    ['record', 'inventory'],
  ],
  [
    ['confer', 'window'],
    ['stack', 'box'],
    ['read', 'lamp'],
    ['carry', 'suitcase'],
    ['measure', 'monitor'],
  ],
  [
    ['point', 'screen'],
    ['wear', 'helmet'],
    ['study', 'bookshelf'],
    ['depart', 'gate'],
    ['review', 'blueprint'],
  ],
  [
    ['meet', 'colleague'],
    ['store', 'pallet'],
    ['drink', 'coffee'],
    ['arrive', 'station'],
    ['pay', 'counter'],
  ],
  [
    ['explain', 'graph'],
    ['label', 'crate'],
    ['open', 'window'],
    ['stand', 'line'],
    ['speak', 'podium'],
  ],
  [
    ['gather', 'conference'],
    ['deliver', 'package'],
    ['work', 'desk'],
    ['park', 'airplane'],
    ['test', 'equipment'],
  ],
  [
    ['listen', 'audience'],
    ['verify', 'stock'],
    ['research', 'book'],
    ['travel', 'luggage'],
    ['build', 'crane'],
  ],
  [
    ['prepare', 'report'],
    ['sort', 'shipment'],
    ['share', 'screen'],
    ['schedule', 'flight'],
    ['purchase', 'store'],
  ],
];

const MINI_ESSAY_PROMPTS = [
  'Do you agree or disagree that companies should adopt a four-day workweek with longer daily hours instead of a traditional five-day schedule? Support your opinion with specific reasons and examples.',
  'Some universities grade group engineering projects with a single shared mark for all members, while others grade each student individually. Which policy is fairer and more effective? Explain why.',
  'Should municipal governments restrict private cars from entering historic city centers on weekdays? Provide specific arguments and examples to support your stance.',
  'When choosing a first engineering job, is having an experienced mentor more important than receiving a higher starting salary? Defend your opinion.',
  'Do you think automated translation tools will eventually make learning foreign languages unnecessary for international business professionals? Why or why not?',
  'Some organizations rotate young graduates across three different departments during their first year, while others assign them to one specialized team immediately. Which program is better for career growth?',
  'Should public research funding prioritize immediate industrial applications or curiosity-driven fundamental science? Support your view with concrete examples.',
  'Many companies now conduct initial job interviews asynchronously via pre-recorded video prompts rather than live conversations. Do you think this is a positive trend for candidates and employers?',
  'Is it better to study for major exams individually in silence or collaboratively in a small peer study group? Explain your preference with examples.',
  'Should manufacturers be legally required to stock spare parts and repair manuals for consumer electronics for at least seven years? Give reasons for your answer.',
];

export function getWritingTasksForTest(testNum: number, mode?: string): WritingTaskSpec[] {
  const t = Math.max(1, Math.min(10, testNum));

  if (mode === 'mini') {
    // Build a 3-task Express Writing Mini-Test completely disjoint from Full Writing Mock `t`!
    const altTest = (t % 10) + 1;
    const baseAlt = getWritingTasksForTest(altTest, 'mock');
    const qPic = baseAlt.find((x) => x.questionNumber === ((t % 5) + 1))!;
    const qEmail = baseAlt.find((x) => x.questionNumber === (t % 2 === 0 ? 6 : 7))!;
    const qEssay = baseAlt.find((x) => x.questionNumber === 8)!;
    const miniPack = `writing-mini-${t}`;

    return [
      {
        ...qPic,
        id: `wrt-mini-t${t}-q1`,
        packId: miniPack,
        questionNumber: 1,
        allocatedMinutes: 2,
        title: `Mini Q1 • Picture Sentence (2m — Mini-Test ${t})`,
      },
      {
        ...qEmail,
        id: `wrt-mini-t${t}-q6`,
        packId: miniPack,
        questionNumber: 6,
        allocatedMinutes: 4,
        title: `Mini Q2 • Email Response (4m — Mini-Test ${t})`,
      },
      {
        ...qEssay,
        id: `wrt-mini-t${t}-q8`,
        packId: miniPack,
        questionNumber: 8,
        allocatedMinutes: 6,
        targetMinWords: 120,
        title: `Mini Q3 • Express Opinion Essay (6m, ≥120 words — Mini-Test ${t})`,
        promptText: MINI_ESSAY_PROMPTS[t - 1],
      },
    ];
  }

  const packId = `writing-pack-${t}`;

  // If Test 1, return the curated baseline tasks with packId updated
  if (t === 1) {
    return SEED_WRITING_TASKS.map((task) => ({ ...task, packId }));
  }

  const essayPrompt = ESSAY_PROMPTS[t - 1];
  const emailPair = EMAIL_SCENARIOS[t - 2];
  const wordPairs = TEST_WORD_PAIRS[t - 2];
  const sceneOffset = t - 2;

  return [
    {
      id: `wrt-t${t}-q1`,
      packId,
      questionNumber: 1,
      category: 'picture_sentence',
      title: `Q1 • Picture Sentence (Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText:
        'Write ONE complete grammatical sentence based on the picture using BOTH mandatory words below (you may change verb tense or noun plural forms).',
      svgScene: ALL_SVG_SCENES[(0 + sceneOffset) % ALL_SVG_SCENES.length],
      mandatoryWords: wordPairs[0],
    },
    {
      id: `wrt-t${t}-q2`,
      packId,
      questionNumber: 2,
      category: 'picture_sentence',
      title: `Q2 • Picture Sentence (Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText:
        'Write ONE sentence based on the picture using BOTH words below. Form a single coherent grammatical clause.',
      svgScene: ALL_SVG_SCENES[(1 + sceneOffset) % ALL_SVG_SCENES.length],
      mandatoryWords: wordPairs[1],
    },
    {
      id: `wrt-t${t}-q3`,
      packId,
      questionNumber: 3,
      category: 'picture_sentence',
      title: `Q3 • Picture Sentence (Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: ALL_SVG_SCENES[(2 + sceneOffset) % ALL_SVG_SCENES.length],
      mandatoryWords: wordPairs[2],
    },
    {
      id: `wrt-t${t}-q4`,
      packId,
      questionNumber: 4,
      category: 'picture_sentence',
      title: `Q4 • Picture Sentence (Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: ALL_SVG_SCENES[(3 + sceneOffset) % ALL_SVG_SCENES.length],
      mandatoryWords: wordPairs[3],
    },
    {
      id: `wrt-t${t}-q5`,
      packId,
      questionNumber: 5,
      category: 'picture_sentence',
      title: `Q5 • Picture Sentence (Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: ALL_SVG_SCENES[(4 + sceneOffset) % ALL_SVG_SCENES.length],
      mandatoryWords: wordPairs[4],
    },
    {
      id: `wrt-t${t}-q6`,
      packId,
      questionNumber: 6,
      category: 'email_response',
      title: `Q6 • Respond to an Email Request (10m — Test ${t})`,
      allocatedMinutes: 10,
      maxRubricScore: 4,
      promptText:
        'Read the email below. Respond as if you are the recipient. In your response, fulfill all three mandatory directives clearly and professionally.',
      sourceEmail: emailPair.q6,
      directivesChecklist: emailPair.q6.directives,
    },
    {
      id: `wrt-t${t}-q7`,
      packId,
      questionNumber: 7,
      category: 'email_response',
      title: `Q7 • Respond to an Email Request (10m — Test ${t})`,
      allocatedMinutes: 10,
      maxRubricScore: 4,
      promptText:
        'Read the email below. Respond as if you are the coordinator. Address all three directives with appropriate business tone and detail.',
      sourceEmail: emailPair.q7,
      directivesChecklist: emailPair.q7.directives,
    },
    {
      id: `wrt-t${t}-q8`,
      packId,
      questionNumber: 8,
      category: 'opinion_essay',
      title: `Q8 • Write an Opinion Essay (30m, ≥300 words — Test ${t})`,
      allocatedMinutes: 30,
      maxRubricScore: 5,
      targetMinWords: 300,
      promptText: essayPrompt,
      ideaSideLabels: ESSAY_SIDE_LABELS[(t - 1) % ESSAY_SIDE_LABELS.length],
    },
  ];
}

// Dedicated Practice Studio tasks (100% distinct from Writing Tests 1-10!)
export function getWritingPracticeTasks(): WritingTaskSpec[] {
  const packId = 'writing-practice-studio';
  return [
    {
      id: 'wrt-prac-q1',
      packId,
      questionNumber: 1,
      category: 'picture_sentence',
      title: 'Q1 • Practice Picture Sentence (Warehouse)',
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText:
        'Write ONE complete grammatical sentence based on the picture using BOTH mandatory words below.',
      svgScene: SEED_WRITING_TASKS[1].svgScene,
      mandatoryWords: ['stack', 'beside'],
    },
    {
      id: 'wrt-prac-q2',
      packId,
      questionNumber: 2,
      category: 'picture_sentence',
      title: 'Q2 • Practice Picture Sentence (Co-working Café)',
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[2].svgScene,
      mandatoryWords: ['laptop', 'across'],
    },
    {
      id: 'wrt-prac-q3',
      packId,
      questionNumber: 3,
      category: 'picture_sentence',
      title: 'Q3 • Practice Picture Sentence (Train Platform)',
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[3].svgScene,
      mandatoryWords: ['luggage', 'depart'],
    },
    {
      id: 'wrt-prac-q4',
      packId,
      questionNumber: 4,
      category: 'picture_sentence',
      title: 'Q4 • Practice Picture Sentence (Boardroom)',
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[0].svgScene,
      mandatoryWords: ['gesture', 'audience'],
    },
    {
      id: 'wrt-prac-q5',
      packId,
      questionNumber: 5,
      category: 'picture_sentence',
      title: 'Q5 • Practice Picture Sentence (Logistics)',
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[1].svgScene,
      mandatoryWords: ['helmet', 'checklist'],
    },
    {
      id: 'wrt-prac-q6',
      packId,
      questionNumber: 6,
      category: 'email_response',
      title: 'Q6 • Practice Email Request (IT Helpdesk)',
      allocatedMinutes: 10,
      maxRubricScore: 4,
      promptText:
        'Read the email below. Respond as if you are the IT Support Lead. Address all three directives clearly.',
      sourceEmail: {
        from: 'Elena Conti <e.conti@polimi-lab.it>',
        to: 'IT Support <helpdesk@polimi-lab.it>',
        subject: 'Access request for GPU compute cluster before Thursday deadline',
        sent: 'Monday, 09:10 AM',
        body: 'Hello IT Team,\n\nMy research group needs temporary access to two NVIDIA A100 nodes on the campus cluster to finish our simulation runs before Thursday.\n\nCould you tell us which form to submit, how long account provisioning takes, and whether external datasets over 50 GB are allowed?\n\nThank you,\nElena Conti',
      },
      directivesChecklist: [
        'Explain which online form Ms. Conti needs to complete',
        'State the expected provisioning turnaround time',
        'Clarify the storage policy for datasets larger than 50 GB',
      ],
    },
    {
      id: 'wrt-prac-q7',
      packId,
      questionNumber: 7,
      category: 'email_response',
      title: 'Q7 • Practice Email Request (Conference Travel)',
      allocatedMinutes: 10,
      maxRubricScore: 4,
      promptText:
        'Read the email below. Respond as if you are the Travel Coordinator. Fulfill all three directives.',
      sourceEmail: {
        from: 'Luca Bianchi <l.bianchi@polimi-eng.it>',
        to: 'Travel Office <travel@polimi-eng.it>',
        subject: 'Rail reimbursement & hotel booking for Zurich workshop',
        sent: 'Tuesday, 11:40 AM',
        body: 'Dear Travel Office,\n\nI will attend the Zurich Smart Grid Workshop next week and plan to travel by EuroCity train from Milano Centrale.\n\nCould you confirm the maximum nightly hotel rate, let me know if first-class rail tickets are reimbursed, and tell me where to upload my receipts?\n\nBest,\nLuca Bianchi',
      },
      directivesChecklist: [
        'Confirm the maximum nightly hotel reimbursement limit',
        'Clarify the policy on first-class vs. second-class rail tickets',
        'Explain how and when to upload travel receipts',
      ],
    },
    {
      id: 'wrt-prac-q8',
      packId,
      questionNumber: 8,
      category: 'opinion_essay',
      title: 'Q8 • Practice Opinion Essay (30m, ≥300 words)',
      allocatedMinutes: 30,
      maxRubricScore: 5,
      targetMinWords: 300,
      promptText:
        'Many universities now offer recorded online lectures alongside traditional in-person classes. Do you think mandatory in-person attendance improves student learning, or should students be free to study remotely using recorded lectures? Support your opinion with specific reasons and examples.',
      ideaSideLabels: {
        agree: 'Side A — Mandatory In-Person Classes',
        disagree: 'Side B — Freedom to Use Recorded Lectures',
      },
    },
  ];
}

export function getBuiltInFallbackQ8Ideas(task: WritingTaskSpec): WritingQ8Ideas {
  return {
    taskId: task.id,
    agreeLabel: task.ideaSideLabels?.agree || 'Agree (Side A)',
    disagreeLabel: task.ideaSideLabels?.disagree || 'Disagree (Side B)',
    agree: [
      {
        reasonEn: 'It improves direct communication, focus, and daily accountability.',
        exampleEn: 'For example, university project teams resolve technical doubts in minutes when meeting face to face.',
        glossIt: 'Migliora comunicazione diretta, concentrazione e responsabilità quotidiana.',
      },
      {
        reasonEn: 'It builds stronger long-term professional skills and teamwork habits.',
        exampleEn: 'In my experience, regular structured routines help students and employees meet deadlines reliably.',
        glossIt: 'Rafforza il lavoro di squadra e il rispetto costante delle scadenze.',
      },
    ],
    disagree: [
      {
        reasonEn: 'Greater flexibility saves commuting time and adapts to individual schedules.',
        exampleEn: 'For example, students who commute an hour each way can replay complex lectures at their own pace.',
        glossIt: 'Più flessibilità: fa risparmiare tempo sui trasporti e rispetta i ritmi personali.',
      },
      {
        reasonEn: 'Modern digital tools already allow efficient collaboration and measurable results.',
        exampleEn: 'For instance, shared cloud platforms let teams track deliverables clearly from anywhere.',
        glossIt: 'Gli strumenti digitali permettono già di collaborare in modo chiaro ed efficace.',
      },
    ],
    fromCache: true,
  };
}
