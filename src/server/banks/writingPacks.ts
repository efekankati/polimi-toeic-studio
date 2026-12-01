import type { WritingTaskSpec } from '../../shared/types';
import { SEED_WRITING_TASKS } from '../seedBank';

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
];

export function getWritingTasksForTest(testNum: number): WritingTaskSpec[] {
  const t = Math.max(1, Math.min(10, testNum));
  const packId = `writing-pack-${t}`;

  // If Test 1, return the curated baseline tasks with packId updated
  if (t === 1) {
    return SEED_WRITING_TASKS.map((task) => ({ ...task, packId }));
  }

  const essayPrompt = ESSAY_PROMPTS[t - 1];
  const emailPair = EMAIL_SCENARIOS[(t - 2) % EMAIL_SCENARIOS.length];

  // Specific word pairs per test for Questions 1 to 5
  const wordPairs: Array<[string, string]> = [
    ['discuss', 'table'],
    ['inspect', 'shelf'],
    ['collaborate', 'computer'],
    ['wait', 'platform'],
    ['review', 'document'],
  ];

  return [
    {
      id: `wrt-t${t}-q1`,
      packId,
      questionNumber: 1,
      category: 'picture_sentence',
      title: `Q1 • Picture Sentence (Meeting Room — Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText:
        'Write ONE complete grammatical sentence based on the picture using BOTH mandatory words below (you may change verb tense or noun plural forms).',
      svgScene: SEED_WRITING_TASKS[0].svgScene,
      mandatoryWords: wordPairs[0],
    },
    {
      id: `wrt-t${t}-q2`,
      packId,
      questionNumber: 2,
      category: 'picture_sentence',
      title: `Q2 • Picture Sentence (Storage Facility — Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText:
        'Write ONE sentence based on the picture using BOTH words below. Form a single coherent grammatical clause.',
      svgScene: SEED_WRITING_TASKS[1].svgScene,
      mandatoryWords: wordPairs[1],
    },
    {
      id: `wrt-t${t}-q3`,
      packId,
      questionNumber: 3,
      category: 'picture_sentence',
      title: `Q3 • Picture Sentence (Co-working Space — Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[2].svgScene,
      mandatoryWords: wordPairs[2],
    },
    {
      id: `wrt-t${t}-q4`,
      packId,
      questionNumber: 4,
      category: 'picture_sentence',
      title: `Q4 • Picture Sentence (Railway Station — Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[3].svgScene,
      mandatoryWords: wordPairs[3],
    },
    {
      id: `wrt-t${t}-q5`,
      packId,
      questionNumber: 5,
      category: 'picture_sentence',
      title: `Q5 • Picture Sentence (Office Desk — Test ${t})`,
      allocatedMinutes: 8,
      maxRubricScore: 3,
      promptText: 'Write ONE sentence based on the picture using BOTH words below.',
      svgScene: SEED_WRITING_TASKS[0].svgScene,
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
      promptText: essayPrompt,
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
      title: 'Q1 � Practice Picture Sentence (Warehouse)',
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
      title: 'Q2 � Practice Picture Sentence (Co-working Caf�)',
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
      title: 'Q3 � Practice Picture Sentence (Train Platform)',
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
      title: 'Q4 � Practice Picture Sentence (Boardroom)',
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
      title: 'Q5 � Practice Picture Sentence (Logistics)',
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
      title: 'Q6 � Practice Email Request (IT Helpdesk)',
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
      title: 'Q7 � Practice Email Request (Conference Travel)',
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
      title: 'Q8 � Practice Opinion Essay (30m, =300 words)',
      allocatedMinutes: 30,
      maxRubricScore: 5,
      targetMinWords: 300,
      promptText:
        'Many universities now offer recorded online lectures alongside traditional in-person classes. Do you think mandatory in-person attendance improves student learning, or should students be free to study remotely using recorded lectures? Support your opinion with specific reasons and examples.',
    },
  ];
}
