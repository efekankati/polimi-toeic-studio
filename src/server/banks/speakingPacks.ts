import type { SpeakingTaskSpec } from '../../shared/types';
import { SEED_SPEAKING_TASKS } from '../seedBank';
import { ALL_SVG_SCENES } from './svgScenes';

export const SPEAKING_REFERENCE_ANSWERS: Record<string, string> = {
  // Test 1 (Milan Sustainable Engineering Forum)
  'spk-test1-q8': 'The first keynote lecture is "Grid-Scale Battery Storage" by Dr. Hannah Lindqvist from 10:00 to 11:15 A.M. in Auditorium A.',
  'spk-test1-q9': 'No—although the time (11:30–12:45) is unchanged, Prof. Matteo Ferri’s Urban Micro-Mobility workshop was moved from Room B-101 to Room B-204 due to AV upgrades.',
  'spk-test1-q10': 'There are two workshops: (1) 11:30–12:45, "Urban Micro-Mobility Design" with Prof. Matteo Ferri in Room B-204 (relocated from B-101); and (2) 16:00–17:15, "Hydrogen Fuel-Cell Testing" with Dr. Kenji Sato in Lab C-12.',

  // Generic fallback per question number if needed
  '8': 'The first scheduled session begins at 10:00 A.M. in the main hall with the lead speaker.',
  '9': 'No, according to the schedule update, that session has been moved to room 204.',
  '10': 'There are two sessions scheduled: one at 11:30 A.M. and another at 4:00 P.M.',
};

// 10 distinct schedule agendas for tests 1 through 10
const AGENDAS = [
  {
    title: 'Milan Sustainable Engineering Forum — Tuesday, May 12 (Campus Bovisa)',
    headers: ['Time', 'Session Title', 'Speaker', 'Location'],
    rows: [
      ['09:00 – 09:45', 'Registration & Welcome Coffee', 'Organizing Committee', 'Main Atrium'],
      ['10:00 – 11:15', 'Keynote: Grid-Scale Battery Storage', 'Dr. Hannah Lindqvist', 'Auditorium A'],
      ['11:30 – 12:45', 'Workshop: Urban Micro-Mobility Design', 'Prof. Matteo Ferri', 'Room B-204 (Moved from B-101)*'],
      ['12:45 – 14:00', 'Networking Buffet Lunch (Vegetarian included)', 'All Delegates', 'Terrace Hall'],
      ['14:15 – 15:45', 'Panel: AI in Smart Manufacturing', 'Industry Leads', 'Auditorium A'],
      ['16:00 – 17:15', 'Workshop: Hydrogen Fuel-Cell Testing', 'Dr. Kenji Sato', 'Lab C-12'],
    ],
    footerNote: '*Note: Prof. Ferri’s 11:30 workshop was relocated from Room B-101 to Room B-204.',
  },
  {
    title: 'European AI & Robotics Symposium — Thursday, June 18 (Milan Tech Park)',
    headers: ['Time', 'Event / Presentation', 'Presenter', 'Hall'],
    rows: [
      ['08:30 – 09:15', 'Badge Pick-up & Breakfast', 'Reception Desk', 'North Foyer'],
      ['09:30 – 10:45', 'Keynote: Autonomous Drone Logistics', 'Dr. Elena Rossi', 'Grand Hall 1'],
      ['11:00 – 12:15', 'Hands-on Lab: Computer Vision in PyTorch', 'Ing. David Chen', 'Computing Lab 4*'],
      ['12:15 – 13:30', 'Executive Networking Luncheon', 'Registered Guests', 'Dining Suite'],
      ['13:45 – 15:00', 'Roundtable: Ethical AI Standards', 'Panel of Experts', 'Seminar Room C'],
      ['15:15 – 16:30', 'Hands-on Lab: ROS2 Robotic Arm Control', 'Dr. Marcus Vogt', 'Robotics Wing 2'],
    ],
    footerNote: '*Lab 4 requires attendee laptops with pre-installed Docker.',
  },
  {
    title: 'Politecnico Aerospace & Propulsion Seminar — Wednesday, Oct 14',
    headers: ['Time', 'Topic', 'Leader', 'Venue'],
    rows: [
      ['09:15 – 10:00', 'Introductory Address & Coffee', 'Department Chair', 'Leonardo Wing'],
      ['10:15 – 11:30', 'Opening Lecture: Methane-Oxygen Rocket Stages', 'Prof. Gianluca Bellini', 'Lecture Hall L-1'],
      ['11:45 – 13:00', 'Technical Session: Composite Cryogenic Tanks', 'Dr. Sarah Jenkins', 'Conference Room 3'],
      ['13:00 – 14:15', 'Catered Lunch & Poster Session', 'Student Researchers', 'Central Courtyard'],
      ['14:30 – 15:45', 'Technical Session: Supersonic Aerodynamics CFD', 'Ing. Marco Valli', 'Conference Room 3'],
      ['16:00 – 17:00', 'Concluding Remarks & Industry Q&A', 'ESA Representatives', 'Lecture Hall L-1'],
    ],
    footerNote: '*Visitor parking is reserved in Lot C.',
  },
  {
    title: 'Clean Energy & Smart Grid Conference — Friday, Sept 25 (Bovisa Campus)',
    headers: ['Time', 'Session Description', 'Speaker', 'Room'],
    rows: [
      ['09:00 – 09:30', 'Check-in & Materials Distribution', 'Staff', 'Entrance Lobby'],
      ['09:45 – 11:00', 'Morning Plenary: HVDC Transmission Networks', 'Dr. Claire Laurent', 'Auditorium Green'],
      ['11:15 – 12:30', 'Specialized Clinic: Distributed Solar Inverters', 'Ing. Paolo Fontana', 'Lab E-01*'],
      ['12:30 – 13:45', 'Lunch Break & Exhibition Viewing', 'Open to All', 'Exhibition Marquee'],
      ['14:00 – 15:15', 'Case Study: Milan District Heating Integration', 'Municipal Board', 'Hall B'],
      ['15:30 – 16:45', 'Specialized Clinic: Offshore Wind Turbine SCADA', 'Dr. Astrid Lind', 'Lab E-01*'],
    ],
    footerNote: '*Safety goggles required for both clinics in Lab E-01.',
  },
  {
    title: 'Industrial Design & UX Congress — Monday, November 9',
    headers: ['Time', 'Presentation Title', 'Key Contributor', 'Studio'],
    rows: [
      ['08:45 – 09:30', 'Arrivals & Espresso Bar', 'Sponsor Team', 'Design Lounge'],
      ['09:45 – 11:00', 'Keynote: Circular Design in Consumer Electronics', 'Prof. Alberto Sassi', 'Main Amphitheatre'],
      ['11:15 – 12:30', 'Workshop: Ergonomic 3D Surface Prototyping', 'Studio Alchimia', 'Studio 102*'],
      ['12:30 – 14:00', 'Networking Lunch', 'Attendees', 'Garden Terrace'],
      ['14:15 – 15:30', 'Panel: Accessibility in Mobile Operating Systems', 'Tech Consortium', 'Main Amphitheatre'],
      ['15:45 – 17:00', 'Workshop: Inclusive Design Sprint for Voice UIs', 'Ing. Federica Riva', 'Studio 102*'],
    ],
    footerNote: '*Materials provided in Studio 102.',
  },
  {
    title: 'Biomedical & Neural Engineering Symposium — Tuesday, March 23',
    headers: ['Time', 'Talk Title', 'Principal Speaker', 'Auditorium'],
    rows: [
      ['09:00 – 09:45', 'Registration & Continental Breakfast', 'Host Committee', 'Foyer Bio'],
      ['10:00 – 11:15', 'Keynote: Neural Interfaces for Prosthetics', 'Dr. Katherine Meyer', 'Auditorium Bio-1'],
      ['11:30 – 12:45', 'Seminar: Microfluidic Biosensors for Diagnostics', 'Prof. Carlo Neri', 'Room 205'],
      ['12:45 – 14:00', 'Lunch & Research Poster Walk', 'PhD Candidates', 'Bio Atrium'],
      ['14:15 – 15:30', 'Industry Forum: EU Medical Device Regulations', 'Regulatory Council', 'Auditorium Bio-1'],
      ['15:45 – 17:00', 'Seminar: Surgical Robotics Machine Vision', 'Dr. Shinji Takahashi', 'Room 205'],
    ],
    footerNote: '*Certificates of attendance distributed at Foyer Bio from 17:00.',
  },
  {
    title: 'International Supply Chain & Smart Ports Forum — Wednesday, April 15',
    headers: ['Time', 'Topic', 'Presenter', 'Meeting Room'],
    rows: [
      ['08:30 – 09:15', 'Delegate Badge Collection & Coffee', 'Registration Desk', 'East Concourse'],
      ['09:30 – 10:45', 'Keynote: Automated Container Gantry Cranes', 'Ing. Willem De Boer', 'Port Hall A'],
      ['11:00 – 12:15', 'Breakout: Predictive Maintenance in Marine Fleets', 'Dr. Laura Zanetti', 'Seminar 4'],
      ['12:15 – 13:45', 'Networking Buffet Lunch', 'Delegates', 'Harbor View Hall'],
      ['14:00 – 15:15', 'Roundtable: Decarbonizing Rail Freight Routes', 'Logistics Alliance', 'Port Hall A'],
      ['15:30 – 16:45', 'Breakout: Blockchain Bill-of-Lading Compliance', 'Dr. Robert King', 'Seminar 4'],
    ],
    footerNote: '*Simultaneous Italian/English translation available on channel 2.',
  },
  {
    title: 'Telecom 6G & Quantum Communications Workshop — Friday, October 30',
    headers: ['Time', 'Session', 'Speaker', 'Location'],
    rows: [
      ['09:00 – 09:30', 'Morning Coffee & Welcome', 'Telecom Faculty', 'Piazza Hall'],
      ['09:45 – 11:00', 'Keynote: Quantum Key Distribution in Fiber Rings', 'Prof. Maria Santos', 'Aula Magna'],
      ['11:15 – 12:30', 'Technical Track: Terahertz Beamforming Antennas', 'Dr. Viktor Horvath', 'Room T-10'],
      ['12:30 – 13:45', 'Lunch & Demonstrations', 'Research Labs', 'Patio'],
      ['14:00 – 15:15', 'Special Session: Edge Computing in Connected Cars', 'Automotive WG', 'Aula Magna'],
      ['15:30 – 16:45', 'Technical Track: Low-Earth Orbit Satellite Routing', 'Ing. Giulia Marchesi', 'Room T-10'],
    ],
    footerNote: '*Video recordings will be uploaded to the portal after 48 hours.',
  },
  {
    title: 'European Chemical & Materials Summit — Monday, May 4',
    headers: ['Time', 'Lecture / Forum', 'Chairperson', 'Auditorium'],
    rows: [
      ['08:45 – 09:30', 'Welcome & Material Exhibits', 'Secretariat', 'Gallery Level'],
      ['09:45 – 11:00', 'Keynote: Bio-Based Polymers from Agricultural Waste', 'Dr. Antoine Dubois', 'Auditorium C'],
      ['11:15 – 12:30', 'Workshop: Catalyst Recycling in Petrochemistry', 'Prof. Monica Riva', 'Chemical Lab 2*'],
      ['12:30 – 14:00', 'Executive Lunch', 'Speakers & Guests', 'Salon A'],
      ['14:15 – 15:30', 'Panel: REACH Compliance and Global Trade', 'Legal Advisory', 'Auditorium C'],
      ['15:45 – 17:00', 'Workshop: Graphene Composite Thermal Barriers', 'Dr. Aris Thorne', 'Chemical Lab 2*'],
    ],
    footerNote: '*Lab coats provided at entry of Chemical Lab 2.',
  },
  {
    title: 'Polimi Executive Leadership & Tech Innovation Summit — Thursday, Dec 3',
    headers: ['Time', 'Scheduled Event', 'Speaker', 'Room'],
    rows: [
      ['09:00 – 09:30', 'Breakfast & Executive Welcome', 'Dean of Studies', 'Executive Suite'],
      ['09:45 – 11:00', 'Keynote: Leading Multinational Engineering Teams', 'Ing. Beatrice Morandi', 'Auditorium 1'],
      ['11:15 – 12:30', 'Masterclass: Intellectual Property & Patent Filing', 'Avv. Andrea Bernardi', 'Boardroom B'],
      ['12:30 – 14:00', 'Seated Luncheon', 'Participants', 'Panoramic Dining'],
      ['14:15 – 15:30', 'Case Study: Scaling Deep-Tech Spin-Offs in Europe', 'Venture Partners', 'Auditorium 1'],
      ['15:45 – 17:00', 'Masterclass: Navigating Public Research Grants', 'Dr. Lucas Lindemann', 'Boardroom B'],
    ],
    footerNote: '*Dress code: Business formal.',
  },
];

// 10 Opinion prompts (Q11)
const OPINIONS = [
  'Some companies require new engineering graduates to work in the office five days a week during their first year, while others offer hybrid schedules immediately. Which approach do you think is more effective for young professionals? Give specific reasons and examples to support your opinion.',
  'Do you agree or disagree with the following statement? In a team setting, it is better for decisions to be made by consensus rather than having a single project manager make the final call. Support your position with specific arguments.',
  'Many organizations now favor internal promotion over hiring experienced external candidates for leadership roles. Do you think promoting from within is a better strategy for company performance? Why or why not?',
  'Some people prefer working for a small startup company, while others prefer working for a large multinational corporation. Which type of employer would you choose for your career development, and why?',
  'Do you believe universities should require all engineering students to complete a mandatory industrial internship before receiving their degree? Explain your reasons.',
  'With advances in remote collaboration tools, some companies have eliminated business travel completely. Do you think face-to-face meetings are still essential in modern international business? Why or why not?',
  'Should employees be evaluated and rewarded primarily on their individual accomplishments or on the overall performance of their team? Provide reasons and examples.',
  'Some companies encourage employees to spend up to 20 percent of their work time on independent creative projects. Do you think this policy benefits businesses in the long run? Why or why not?',
  'Do you agree or disagree that artificial intelligence and automated decision systems should be used in evaluating job applicants during recruitment? Give specific reasons.',
  'Is it better for companies to invest heavily in continuous training for existing employees, or to hire new specialists whenever new technologies emerge? Support your opinion.',
];

const READ_ALOUD_Q1 = [
  '', // Test 1 uses SEED_SPEAKING_TASKS[0]
  'Attention passengers on Platform 3. The 10:15 InterCity express train to Bologna and Florence will arrive in approximately ten minutes. Please stand behind the yellow safety line and have your validated digital tickets ready for inspection upon boarding.',
  'Good morning, and thank you for calling AeroTech Customer Care. Our engineering support desk is open Monday through Friday from 8:00 A.M. to 6:00 P.M. For urgent warranty replacements, please have your serial number ready before speaking with a specialist.',
  'Welcome to tonight’s broadcast of European Design Today. Later in the program, we will tour Milan’s newly renovated industrial district, interview three young robotics founders, and preview upcoming solar-powered transit prototypes.',
  'Attention all exhibitors in Hall B. Before the trade show doors open at nine o’clock, please verify that all power cables are taped securely to the floor, display monitors are set to demonstration mode, and spare brochures are stacked neatly.',
  'This is a weather advisory for regional commuters. Due to heavy mountain snowfall north of Turin, express bus routes 42 and 48 will operate on a twenty-minute delay throughout the morning rush hour. Rail services remain unaffected.',
  'Welcome aboard Flight 408 to Zurich. In preparation for takeoff, please stow your carry-on bags in the overhead bins, fasten your seatbelts securely, and switch all personal electronic devices to airplane mode.',
  'Thank you for visiting the Maritime History Museum. Our guided audio tour is available in six languages at the main reception desk. Please remember that flash photography is not permitted inside the navigation instruments gallery.',
  'Attention campus library patrons. The quiet study wing on the third floor will close early tonight at 8:00 P.M. for lighting maintenance. Group study rooms on the ground floor will remain open until midnight as usual.',
  'Good afternoon, everyone, and welcome to the Annual Supply Chain Forum. Before our keynote panel begins, please silence your mobile phones, pick up a printed program at the entrance, and enjoy the refreshments in the foyer.',
];

const READ_ALOUD_Q2 = [
  '', // Test 1 uses SEED_SPEAKING_TASKS[1]
  'Welcome to the Politecnico Energy Innovation Center. Before starting the laboratory tour, visitors must deposit backpacks in the lockers, wear protective safety glasses, and follow the designated guide path at all times.',
  'If you are looking for reliable cloud backup for your engineering team, try Helvetia Vault. Our automated system encrypts project files every hour, protects against accidental deletion, and restores large CAD archives in minutes.',
  'To assemble your new ergonomic desk chair, first attach the five caster wheels to the aluminum base. Next, insert the gas lift cylinder, secure the seat plate with four bolts, and adjust the lumbar support to your preferred height.',
  'Our quarterly sustainability report highlights three major achievements this year: a twenty-five percent drop in warehouse electricity use, full transition to recyclable shipping crates, and zero workplace safety incidents.',
  'Good evening, guests. Tonight’s special tasting menu features handmade chestnut pasta, roasted Mediterranean sea bass with fennel, and a warm dark-chocolate tart served with locally roasted espresso.',
  'Before submitting your expense claim in the Finance Portal, please attach clear photos of all itemized receipts, select the correct project cost center, and obtain digital approval from your team supervisor.',
  'Thank you for attending our webinar on predictive maintenance. A recording of today’s slides, along with sample Python scripts and sensor datasets, will be emailed to all registered participants within twenty-four hours.',
  'Drivers entering the Bovisa campus parking garage must scan their university badge at the barrier, observe the fifteen-kilometer speed limit, and park only in spaces marked for visitors or staff.',
  'Congratulations on completing the first phase of the Software Quality Bootcamp. Over the next two weeks, you will pair-program automated API tests, review pull requests, and deploy a live microservice.',
];

const INTERVIEW_QUESTIONS: Array<{
  context: string;
  q5: string;
  q6: string;
  q7: string;
}> = [
  { context: '', q5: '', q6: '', q7: '' }, // Test 1 uses SEED_SPEAKING_TASKS
  {
    context: 'Imagine that an international marketing research firm is interviewing you about daily commuting and workspace preferences.',
    q5: 'How do you usually commute to your university or workplace, and how long does it take?',
    q6: 'When you need to concentrate on difficult reading or technical problem solving, what kind of environment do you prefer?',
    q7: 'What factors are most important to you when deciding whether to apply for a new job or internship? Give specific reasons.',
  },
  {
    context: 'Imagine that a technology magazine is interviewing you about how you learn new software tools and digital skills.',
    q5: 'What software application or digital tool do you use most often in your daily studies or work?',
    q6: 'Do you prefer learning a new technical skill from video tutorials or from written documentation? Why?',
    q7: 'Describe a recent technical or academic challenge you solved and explain what helped you overcome it.',
  },
  {
    context: 'Imagine that a travel and hospitality survey is asking you about your habits when planning trips.',
    q5: 'How far in advance do you usually book tickets and accommodation when planning a trip?',
    q6: 'When visiting a new city, do you prefer using public transportation or walking? Why?',
    q7: 'What qualities make a hotel or short-term rental comfortable for a business or study trip? Give specific details.',
  },
  {
    context: 'Imagine that a campus career center is interviewing you about teamwork and project management.',
    q5: 'How often do you work in a team rather than individually on your projects?',
    q6: 'What role do you usually take when collaborating in a group project, such as organizer, researcher, or presenter?',
    q7: 'What do you think is the biggest challenge of working in an international or remote team, and how can teams solve it?',
  },
  {
    context: 'Imagine that a consumer research agency is asking you about your shopping and product research habits.',
    q5: 'Where do you usually look for product reviews before buying new electronics?',
    q6: 'When choosing between two similar products, do you care more about price or warranty support? Why?',
    q7: 'Do you prefer shopping for technical equipment online or in a physical store? Explain your reasons.',
  },
  {
    context: 'Imagine that a university newspaper is interviewing you about time management and study breaks.',
    q5: 'What time of day do you feel most productive for studying or completing complex tasks?',
    q6: 'What do you usually do during short breaks to recharge between long study or work sessions?',
    q7: 'How do you prioritize your tasks when you have several important deadlines in the same week?',
  },
  {
    context: 'Imagine that a city urban-planning team is surveying residents about public spaces and green mobility.',
    q5: 'What public park, library, or community space in your city do you visit most often?',
    q6: 'Do you think cities should invest more in bike lanes or in late-night public transit? Why?',
    q7: 'What single improvement would make daily life more convenient for students and commuters in your neighborhood?',
  },
  {
    context: 'Imagine that an international conference organizer is asking you about attending professional events.',
    q5: 'Have you ever attended a workshop, seminar, or exhibition related to your field of study?',
    q6: 'Do you prefer attending live lectures in person or watching recorded sessions online? Why?',
    q7: 'What makes a conference or technical workshop genuinely valuable for participants? Give specific examples.',
  },
  {
    context: 'Imagine that a workplace wellness group is interviewing you about balancing work, meals, and exercise.',
    q5: 'What kind of physical activity or sport do you enjoy doing in your free time?',
    q6: 'Do you usually bring lunch from home or buy meals near your campus or office? Why?',
    q7: 'How can companies and universities help employees and students maintain a healthy work-life balance?',
  },
];

const MINI_OPINIONS = [
  'Do you agree or disagree that engineering courses should replace timed written exams with open-book design projects? Give specific reasons and examples.',
  'Some commuters prefer living in a lively city center in a small apartment, while others prefer a larger home in a quiet suburb. Which option do you prefer and why?',
  'Should companies ban internal work emails and instant messages outside official business hours? Support your opinion with clear examples.',
  'Is it better for university libraries to invest most of their budget in digital e-books and journals or in physical quiet study spaces? Explain your view.',
  'When learning a foreign language for your career, is speaking fluency more important than grammatical accuracy? Support your answer.',
  'Some teams hold short fifteen-minute stand-up meetings every morning, while others meet only once a week. Which approach helps teams work better, and why?',
  'Do you think cities should make public buses and trams completely free for all residents to reduce car traffic? Give reasons for your position.',
  'When buying electronics or appliances, do you prefer adopting the newest technology right away or waiting until products have been tested on the market? Why?',
  'Should graduate students be required to teach at least one undergraduate lab tutorial during their master’s program? Explain why or why not.',
  'Some companies reward employees with extra vacation days rather than cash bonuses for completing major projects. Which reward would motivate you more, and why?',
];

const SCENE_LABELS = [
  'Corporate Boardroom Presentation',
  'Warehouse Inventory Inspection',
  'Co-Working Café Discussion',
  'High-Speed Railway Platform',
  'Biomedical Research Laboratory',
  'Airport Departure Gate B12',
  'University Reading Library',
  'Tower Crane Construction Site',
  'Retail Store Checkout Counter',
  'Tech Summit Main Auditorium',
  'Hotel Reception & Bellhop Cart',
  'Rooftop Solar Inverter Check',
  'Community Pharmacy Counter',
  'Office Bike-Share Docking Station',
  'Data Center Server Racks',
  'Container Ship & Port Gantry Crane',
  'Artisan Bakery Glass Display',
  'Conference Foyer Registration Desk',
  'Express Train Passenger Coach',
  'Architectural Model Design Studio',
];

export function getSpeakingTasksForTest(testNum: number, mode?: string): SpeakingTaskSpec[] {
  const t = Math.max(1, Math.min(10, testNum));

  if (mode === 'mini') {
    // Build a 5-task Express Mini-Test that has ZERO overlap with Full Speaking Mock Test `t`!
    const altTest = (t % 10) + 1;
    const baseAlt = getSpeakingTasksForTest(altTest, 'mock');
    const q2 = baseAlt.find((x) => x.questionNumber === 2)!;
    const q4 = baseAlt.find((x) => x.questionNumber === 4)!;
    const q7 = baseAlt.find((x) => x.questionNumber === 7)!;
    const q9 = baseAlt.find((x) => x.questionNumber === 9)!;
    const q11Base = baseAlt.find((x) => x.questionNumber === 11)!;
    const miniPack = `speaking-mini-${t}`;

    return [
      { ...q2, id: `spk-mini-t${t}-q1`, packId: miniPack, questionNumber: 1, title: `Mini Q1 • Read Aloud (Mini-Test ${t})` },
      { ...q4, id: `spk-mini-t${t}-q3`, packId: miniPack, questionNumber: 3, title: `Mini Q2 • Describe a Picture (Mini-Test ${t})` },
      { ...q7, id: `spk-mini-t${t}-q6`, packId: miniPack, questionNumber: 6, title: `Mini Q3 • Interview Response (Mini-Test ${t})` },
      { ...q9, id: `spk-mini-t${t}-q9`, packId: miniPack, questionNumber: 9, title: `Mini Q4 • Schedule Verification (Mini-Test ${t})` },
      {
        ...q11Base,
        id: `spk-mini-t${t}-q11`,
        packId: miniPack,
        questionNumber: 11,
        title: `Mini Q5 • Express an Opinion (Mini-Test ${t})`,
        promptText: MINI_OPINIONS[t - 1],
        audioPromptScript: MINI_OPINIONS[t - 1],
      },
    ];
  }

  const packId = `speaking-pack-${t}`;

  // If Test 1, return curated base tasks with updated packId
  if (t === 1) {
    return SEED_SPEAKING_TASKS.map((task) => ({
      ...task,
      packId,
      referenceAnswer: SPEAKING_REFERENCE_ANSWERS[task.id],
    }));
  }

  const agenda = AGENDAS[t - 1];
  const opinion = OPINIONS[t - 1];
  const interview = INTERVIEW_QUESTIONS[t - 1];
  const q3Idx = ((t - 1) * 2) % ALL_SVG_SCENES.length;
  const q4Idx = ((t - 1) * 2 + 1) % ALL_SVG_SCENES.length;
  const q3Scene = ALL_SVG_SCENES[q3Idx];
  const q4Scene = ALL_SVG_SCENES[q4Idx];

  // Dynamically extract tailored Q8/Q9/Q10 details from this test's specific agenda
  const keynoteRow = agenda.rows[1];
  const morningWorkshopRow = agenda.rows[2];
  const afternoonWorkshopRow = agenda.rows[5];

  const eventShortName = agenda.title.split('—')[0].trim();
  const q8Caller = `Hi, I am calling about the ${eventShortName} and planning to arrive around ${keynoteRow[0].split('–')[0].trim()}. What is the opening keynote session, and who is presenting it?`;
  const q8Ref = `The opening keynote at the ${eventShortName} is "${keynoteRow[1].replace(/^Keynote:\s*/i, '')}" delivered by ${keynoteRow[2]} from ${keynoteRow[0]} in ${keynoteRow[3]}.`;

  const q9Caller = `I heard that "${morningWorkshopRow[1]}" scheduled for ${morningWorkshopRow[0]} was cancelled. Could you confirm if that is still taking place?`;
  const q9Ref = `No, it has not been cancelled—"${morningWorkshopRow[1]}" with ${morningWorkshopRow[2]} is still scheduled from ${morningWorkshopRow[0]} in ${morningWorkshopRow[3]}. ${agenda.footerNote}`;

  const q10Caller = `I am calling about the ${agenda.title.split('—')[0].trim()}. Could you give me all the details about the specialized workshops or technical sessions on the schedule?`;
  const q10Ref = `There are two specialized sessions: (1) ${morningWorkshopRow[0]}, "${morningWorkshopRow[1]}" led by ${morningWorkshopRow[2]} in ${morningWorkshopRow[3]}; and (2) ${afternoonWorkshopRow[0]}, "${afternoonWorkshopRow[1]}" led by ${afternoonWorkshopRow[2]} in ${afternoonWorkshopRow[3]}.`;

  return [
    {
      id: `spk-t${t}-q1`,
      packId,
      questionNumber: 1,
      category: 'read_aloud',
      title: `Q1 • Read a Text Aloud (Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText:
        'In this part of the test, you will read aloud the text on the screen. You will have 45 seconds to prepare. Then you will have 45 seconds to read the text aloud.',
      readAloudText: READ_ALOUD_Q1[t - 1],
      accent: t % 2 === 0 ? 'UK' : 'US',
    },
    {
      id: `spk-t${t}-q2`,
      packId,
      questionNumber: 2,
      category: 'read_aloud',
      title: `Q2 • Read a Text Aloud (Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText:
        'Read aloud the text on the screen clearly and naturally, paying close attention to stress on lists, pauses at commas, and final intonation.',
      readAloudText: READ_ALOUD_Q2[t - 1],
      accent: t % 3 === 0 ? 'AU' : 'CA',
    },
    {
      id: `spk-t${t}-q3`,
      packId,
      questionNumber: 3,
      category: 'describe_picture',
      title: `Q3 • Describe a Picture (${SCENE_LABELS[q3Idx]} — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: `Describe the "${SCENE_LABELS[q3Idx]}" scene on your screen in detail (45s prep, 30s speak). Cover the location, people’s actions, and foreground/background objects.`,
      svgScene: q3Scene,
    },
    {
      id: `spk-t${t}-q4`,
      packId,
      questionNumber: 4,
      category: 'describe_picture',
      title: `Q4 • Describe a Picture (${SCENE_LABELS[q4Idx]} — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: `Describe the "${SCENE_LABELS[q4Idx]}" scene on your screen in detail (45s prep, 30s speak). Mention the overall setting, key equipment or items, and spatial relationships.`,
      svgScene: q4Scene,
    },
    {
      id: `spk-t${t}-q5`,
      packId,
      questionNumber: 5,
      category: 'respond_questions',
      title: `Q5 • Respond to Questions (15s — Test ${t})`,
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      promptText: `${interview.context} Question 5: ${interview.q5}`,
      audioPromptScript: interview.q5,
      accent: 'US',
    },
    {
      id: `spk-t${t}-q6`,
      packId,
      questionNumber: 6,
      category: 'respond_questions',
      title: `Q6 • Respond to Questions (15s — Test ${t})`,
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      promptText: `Question 6: ${interview.q6}`,
      audioPromptScript: interview.q6,
      accent: 'UK',
    },
    {
      id: `spk-t${t}-q7`,
      packId,
      questionNumber: 7,
      category: 'respond_questions',
      title: `Q7 • Respond to Questions (30s — Test ${t})`,
      prepSeconds: 3,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: `Question 7: ${interview.q7}`,
      audioPromptScript: interview.q7,
      accent: 'AU',
    },
    {
      id: `spk-t${t}-q8`,
      packId,
      questionNumber: 8,
      category: 'respond_using_info',
      title: `Q8 • Respond Using Schedule Info (15s — Test ${t})`,
      infoReadSeconds: 45,
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      scheduleTable: agenda,
      referenceAnswer: q8Ref,
      promptText: `You are assisting an attendee over the phone using the schedule below. Caller: "${q8Caller}"`,
      audioPromptScript: q8Caller,
      accent: 'CA',
    },
    {
      id: `spk-t${t}-q9`,
      packId,
      questionNumber: 9,
      category: 'respond_using_info',
      title: `Q9 • Respond Using Schedule Info — Verification (15s — Test ${t})`,
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      scheduleTable: agenda,
      referenceAnswer: q9Ref,
      promptText: `Caller Question 9: "${q9Caller}"`,
      audioPromptScript: q9Caller,
      accent: 'CA',
    },
    {
      id: `spk-t${t}-q10`,
      packId,
      questionNumber: 10,
      category: 'respond_using_info',
      title: `Q10 • Respond Using Schedule Summary (30s, 2x Playback — Test ${t})`,
      prepSeconds: 3,
      speakSeconds: 30,
      playPromptTwice: true,
      maxRubricScore: 3,
      scheduleTable: agenda,
      referenceAnswer: q10Ref,
      promptText: `Caller Question 10 (Played Twice): "${q10Caller}"`,
      audioPromptScript: q10Caller,
      accent: 'CA',
    },
    {
      id: `spk-t${t}-q11`,
      packId,
      questionNumber: 11,
      category: 'express_opinion',
      title: `Q11 • Express an Opinion (60s — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 60,
      maxRubricScore: 5,
      promptText: opinion,
      audioPromptScript: opinion,
      accent: 'UK',
    },
  ];
}

// Dedicated Practice Studio tasks (100% distinct from Speaking Tests 1-10!)
export function getSpeakingPracticeTasks(): SpeakingTaskSpec[] {
  const packId = 'speaking-practice-studio';
  const practiceAgenda = {
    title: 'Polimi Career & Research Expo — Wednesday, July 8 (Leonardo Campus)',
    headers: ['Time', 'Session', 'Host', 'Location'],
    rows: [
      ['09:00 – 09:45', 'CV Check & Portfolio Desk', 'Career Service', 'Main Cloister'],
      ['10:00 – 11:15', 'Keynote: Careers in European Space Tech', 'Dr. Luca Ferretti', 'Aula Magna'],
      ['11:30 – 12:30', 'Workshop: Technical Interview Prep', 'HR Consortium', 'Room L-14'],
      ['12:30 – 14:00', 'Networking Sandwich Lunch', 'All Visitors', 'Garden Lawn'],
      ['14:15 – 15:30', 'Company Pitch: Clean Hydrogen Startups', 'Industry Partners', 'Aula Magna'],
      ['15:45 – 16:45', 'Workshop: Negotiating Engineering Offers', 'Alumni Network', 'Room L-14'],
    ],
    footerNote: '*Bring two printed copies of your English CV for the morning desk.',
  };

  return [
    {
      id: 'spk-prac-q1',
      packId,
      questionNumber: 1,
      category: 'read_aloud',
      title: 'Q1 • Practice Read Aloud (Campus Tour)',
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText: 'Read aloud the text clearly and naturally, pausing briefly at commas.',
      readAloudText:
        'Welcome to the Leonardo Campus Architecture Tour. Over the next forty minutes, we will visit the historic main courtyard, the modern solar-roofed engineering wing, and the underground wind-tunnel testing gallery.',
      accent: 'US',
    },
    {
      id: 'spk-prac-q2',
      packId,
      questionNumber: 2,
      category: 'read_aloud',
      title: 'Q2 • Practice Read Aloud (Tech Announcement)',
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText: 'Read aloud the announcement with clear intonation and natural pacing.',
      readAloudText:
        'Starting next Monday, all campus bike-sharing stations will integrate directly with your student ID card. Simply tap your badge on the handlebar reader, wait for the green light, and enjoy thirty minutes of free riding.',
      accent: 'UK',
    },
    {
      id: 'spk-prac-q3',
      packId,
      questionNumber: 3,
      category: 'describe_picture',
      title: 'Q3 • Practice Describe a Picture (Research Lab)',
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: 'Describe the picture on your screen in as much detail as you can.',
      svgScene: ALL_SVG_SCENES[4],
    },
    {
      id: 'spk-prac-q4',
      packId,
      questionNumber: 4,
      category: 'describe_picture',
      title: 'Q4 • Practice Describe a Picture (University Library)',
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: 'Describe the setting, people, and objects visible in the scene.',
      svgScene: ALL_SVG_SCENES[6],
    },
    {
      id: 'spk-prac-q5',
      packId,
      questionNumber: 5,
      category: 'respond_questions',
      title: 'Q5 • Practice Respond (15s)',
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      promptText: 'Question 5: What kind of music or ambient sound helps you focus while studying?',
      audioPromptScript: 'What kind of music or ambient sound helps you focus while studying?',
      accent: 'US',
    },
    {
      id: 'spk-prac-q6',
      packId,
      questionNumber: 6,
      category: 'respond_questions',
      title: 'Q6 • Practice Respond (15s)',
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      promptText: 'Question 6: Do you prefer taking handwritten notes or typing notes on a laptop? Why?',
      audioPromptScript: 'Do you prefer taking handwritten notes or typing notes on a laptop? Why?',
      accent: 'CA',
    },
    {
      id: 'spk-prac-q7',
      packId,
      questionNumber: 7,
      category: 'respond_questions',
      title: 'Q7 • Practice Respond (30s)',
      prepSeconds: 3,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText: 'Question 7: Tell me about a skill you would like to learn this year and why it interests you.',
      audioPromptScript: 'Tell me about a skill you would like to learn this year and why it interests you.',
      accent: 'AU',
    },
    {
      id: 'spk-prac-q8',
      packId,
      questionNumber: 8,
      category: 'respond_using_info',
      title: 'Q8 • Practice Schedule Info (15s)',
      infoReadSeconds: 45,
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      scheduleTable: practiceAgenda,
      referenceAnswer: 'The keynote "Careers in European Space Tech" is delivered by Dr. Luca Ferretti from 10:00 to 11:15 in Aula Magna.',
      promptText: 'Caller: "Hi! Who is giving the 10:00 A.M. keynote at the Career Expo, and which room is it in?"',
      audioPromptScript: 'Hi! Who is giving the 10:00 A.M. keynote at the Career Expo, and which room is it in?',
      accent: 'US',
    },
    {
      id: 'spk-prac-q9',
      packId,
      questionNumber: 9,
      category: 'respond_using_info',
      title: 'Q9 • Practice Schedule Verification (15s)',
      prepSeconds: 3,
      speakSeconds: 15,
      maxRubricScore: 3,
      scheduleTable: practiceAgenda,
      referenceAnswer: 'No, you should bring two printed copies of your English CV for the morning CV Check & Portfolio Desk.',
      promptText: 'Caller: "Do I need to bring printed copies of my CV, or is a PDF enough?"',
      audioPromptScript: 'Do I need to bring printed copies of my CV, or is a PDF enough?',
      accent: 'US',
    },
    {
      id: 'spk-prac-q10',
      packId,
      questionNumber: 10,
      category: 'respond_using_info',
      title: 'Q10 • Practice Schedule Summary (30s, 2x Playback)',
      prepSeconds: 3,
      speakSeconds: 30,
      playPromptTwice: true,
      maxRubricScore: 3,
      scheduleTable: practiceAgenda,
      referenceAnswer: 'There are two workshops in Room L-14: "Technical Interview Prep" (11:30–12:30) with HR Consortium, and "Negotiating Engineering Offers" (15:45–16:45) with the Alumni Network.',
      promptText: 'Caller (Played Twice): "Could you tell me about all the workshops taking place during the Expo?"',
      audioPromptScript: 'Could you tell me about all the workshops taking place during the Expo?',
      accent: 'US',
    },
    {
      id: 'spk-prac-q11',
      packId,
      questionNumber: 11,
      category: 'express_opinion',
      title: 'Q11 • Practice Express an Opinion (60s)',
      prepSeconds: 45,
      speakSeconds: 60,
      maxRubricScore: 5,
      promptText:
        'Some universities grade students primarily through final exams, while others emphasize continuous lab projects throughout the semester. Which evaluation method do you think is fairer and more effective? Explain your view.',
      audioPromptScript:
        'Some universities grade students primarily through final exams, while others emphasize continuous lab projects throughout the semester. Which evaluation method do you think is fairer and more effective? Explain your view.',
      accent: 'UK',
    },
  ];
}
