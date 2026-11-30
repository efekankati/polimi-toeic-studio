import type { SpeakingTaskSpec } from '../../shared/types';
import { SEED_SPEAKING_TASKS } from '../seedBank';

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

export function getSpeakingTasksForTest(testNum: number): SpeakingTaskSpec[] {
  const t = Math.max(1, Math.min(10, testNum));
  const packId = `speaking-pack-${t}`;

  // If Test 1, return curated base tasks with updated packId
  if (t === 1) {
    return SEED_SPEAKING_TASKS.map((task) => ({ ...task, packId }));
  }

  const agenda = AGENDAS[t - 1];
  const opinion = OPINIONS[t - 1];

  return [
    {
      id: `spk-t${t}-q1`,
      packId,
      questionNumber: 1,
      category: 'read_aloud',
      title: `Q1 • Read a Text Aloud (Announcement — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText:
        'In this part of the test, you will read aloud the text on the screen. You will have 45 seconds to prepare. Then you will have 45 seconds to read the text aloud.',
      readAloudText:
        `Attention passengers on Platform 3. The delayed 10:15 InterCity express train to Bologna and Florence will arrive in approximately ten minutes. Please stand behind the yellow safety line and ensure you have your validated digital tickets ready for ticket inspection upon boarding.`,
      accent: t % 2 === 0 ? 'UK' : 'US',
    },
    {
      id: `spk-t${t}-q2`,
      packId,
      questionNumber: 2,
      category: 'read_aloud',
      title: `Q2 • Read a Text Aloud (Facility Briefing — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 45,
      maxRubricScore: 3,
      promptText:
        'Read aloud the text on the screen clearly and naturally, paying close attention to stress on lists, pauses at commas, and final intonation.',
      readAloudText:
        `Welcome to the Politecnico Energy Innovation Center. Before starting the laboratory tour, visitors must deposit backpacks in the lockers, wear protective safety glasses, and follow the designated guide path at all times. Photography is strictly prohibited inside the cleanroom facility.`,
      accent: t % 3 === 0 ? 'AU' : 'CA',
    },
    {
      id: `spk-t${t}-q3`,
      packId,
      questionNumber: 3,
      category: 'describe_picture',
      title: `Q3 • Describe a Picture (Workplace Setting — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText:
        'Describe the picture on your screen in as much detail as you can. You will have 45 seconds to prepare your response and 30 seconds to speak.',
      svgScene: SEED_SPEAKING_TASKS[2].svgScene,
    },
    {
      id: `spk-t${t}-q4`,
      packId,
      questionNumber: 4,
      category: 'describe_picture',
      title: `Q4 • Describe a Picture (Transit / Transit Hub — Test ${t})`,
      prepSeconds: 45,
      speakSeconds: 30,
      maxRubricScore: 3,
      promptText:
        'Describe the picture on your screen in as much detail as you can. Mention the setting, the main people or objects, and background details.',
      svgScene: SEED_SPEAKING_TASKS[3].svgScene,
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
      promptText:
        `Imagine that an international marketing research firm is interviewing you about daily commuting and workspace preferences. Question 5: How do you usually commute to your university or workplace, and how long does it take?`,
      audioPromptScript:
        'How do you usually commute to your university or workplace, and how long does it take?',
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
      promptText:
        `Question 6: When you need to concentrate on difficult reading or technical problem solving, what kind of environment do you prefer?`,
      audioPromptScript:
        'When you need to concentrate on difficult reading or technical problem solving, what kind of environment do you prefer?',
      accent: 'US',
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
      promptText:
        `Question 7: What factors are most important to you when deciding whether to apply for a new job or internship? Give specific reasons.`,
      audioPromptScript:
        'What factors are most important to you when deciding whether to apply for a new job or internship? Give specific reasons.',
      accent: 'US',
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
      promptText:
        `You are assisting an attendee over the phone using the schedule below. Caller: "Hi, I am planning to arrive around 9:30 A.M. What is the opening keynote lecture, and who is delivering it?"`,
      audioPromptScript:
        'Hi, I am planning to arrive around nine thirty A.M. What is the opening keynote lecture, and who is delivering it?',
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
      promptText:
        `Caller Question 9: "I heard that the specialized technical clinic before lunch was cancelled. Could you confirm if that is correct?"`,
      audioPromptScript:
        'I heard that the specialized technical clinic before lunch was cancelled. Could you confirm if that is correct?',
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
      promptText:
        `Caller Question 10 (Played Twice): "I am especially interested in the specialized breakout workshops or laboratory sessions. Could you tell me all the details about those sessions throughout the day?"`,
      audioPromptScript:
        'I am especially interested in the specialized breakout workshops or laboratory sessions. Could you tell me all the details about those sessions throughout the day?',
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
