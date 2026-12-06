import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Lightbulb,
  Search,
  Plus,
  Check,
  X,
  FileText,
  Sparkles,
} from 'lucide-react';

export type VocabCategory =
  | 'All'
  | 'Linking'
  | 'Business Verbs'
  | 'Adjectives & Adverbs'
  | 'Email Phrases';

export type StarterRoleId =
  | 'intro'
  | 'reason1'
  | 'reason2'
  | 'example'
  | 'conclusion'
  | 'email_open'
  | 'email_body'
  | 'email_close';

export interface StarterChip {
  label: string;
  insertText: string;
  hintIt: string;
  hintEn: string;
}

export interface StarterRoleGroup {
  id: StarterRoleId;
  forTasks: 'essay' | 'email';
  titleEn: string;
  titleIt: string;
  chips: StarterChip[];
}

export const STARTER_ROLE_GROUPS: StarterRoleGroup[] = [
  {
    id: 'intro',
    forTasks: 'essay',
    titleEn: 'Opinion / Intro',
    titleIt: 'Opinione / Introduzione',
    chips: [
      {
        label: 'In my opinion, ...',
        insertText: 'In my opinion, ',
        hintIt: 'Dichiara subito la tua opinione in modo chiaro',
        hintEn: 'State your clear position right away',
      },
      {
        label: 'I strongly believe that ...',
        insertText: 'I strongly believe that ',
        hintIt: 'Formula decisa da livello B2/C1',
        hintEn: 'Confident B2/C1 thesis opener',
      },
      {
        label: 'While some people argue that ..., I think ...',
        insertText: 'While some people argue that , I think ',
        hintIt: 'Riconosci il lato opposto prima della tua tesi',
        hintEn: 'Acknowledge the other view before your thesis',
      },
      {
        label: 'From my perspective, ...',
        insertText: 'From my perspective, ',
        hintIt: 'Alternativa naturale a "In my opinion"',
        hintEn: 'Natural alternative to "In my opinion"',
      },
    ],
  },
  {
    id: 'reason1',
    forTasks: 'essay',
    titleEn: 'Reason 1',
    titleIt: 'Primo Motivo',
    chips: [
      {
        label: 'First of all, ...',
        insertText: 'First of all, ',
        hintIt: 'Apri il primo paragrafo centrale',
        hintEn: 'Open your first body paragraph cleanly',
      },
      {
        label: 'The main reason for this is that ...',
        insertText: 'The main reason for this is that ',
        hintIt: 'Spiega il motivo principale in modo diretto',
        hintEn: 'Introduce your strongest core reason',
      },
      {
        label: 'One key benefit is that ...',
        insertText: 'One key benefit is that ',
        hintIt: 'Evidenzia subito un vantaggio pratico',
        hintEn: 'Highlight a concrete practical benefit',
      },
    ],
  },
  {
    id: 'reason2',
    forTasks: 'essay',
    titleEn: 'Reason 2',
    titleIt: 'Secondo Motivo',
    chips: [
      {
        label: 'In addition, ...',
        insertText: 'In addition, ',
        hintIt: 'Aggiungi un secondo motivo distinto',
        hintEn: 'Add a second distinct supporting point',
      },
      {
        label: 'Another important advantage is that ...',
        insertText: 'Another important advantage is that ',
        hintIt: 'Formula B2+ chiara per il secondo argomento',
        hintEn: 'High-scoring B2+ second reason opener',
      },
      {
        label: 'Furthermore, ...',
        insertText: 'Furthermore, ',
        hintIt: 'Connettivo formale per rafforzare la tesi',
        hintEn: 'Formal transition to reinforce your stance',
      },
    ],
  },
  {
    id: 'example',
    forTasks: 'essay',
    titleEn: 'Giving Examples',
    titleIt: 'Dare Esempi Concreti',
    chips: [
      {
        label: 'For example, ...',
        insertText: 'For example, ',
        hintIt: 'Introduci un caso concreto (lavoro/università)',
        hintEn: 'Introduce a concrete workplace or university case',
      },
      {
        label: 'In my experience, ...',
        insertText: 'In my experience, ',
        hintIt: 'Usa un esempio vissuto facile da raccontare',
        hintEn: 'Use a personal example that is easy to explain',
      },
      {
        label: 'A clear example of this is ...',
        insertText: 'A clear example of this is ',
        hintIt: 'Ottima struttura B2+ per collegare teoria e pratica',
        hintEn: 'Strong B2+ bridge from claim to concrete case',
      },
    ],
  },
  {
    id: 'conclusion',
    forTasks: 'essay',
    titleEn: 'Conclusion',
    titleIt: 'Conclusione',
    chips: [
      {
        label: 'In conclusion, ...',
        insertText: 'In conclusion, ',
        hintIt: 'Segnala chiaramente il paragrafo finale',
        hintEn: 'Clearly signal your closing paragraph',
      },
      {
        label: 'To sum up, for these reasons I believe that ...',
        insertText: 'To sum up, for these reasons I believe that ',
        hintIt: 'Riassumi la tua posizione in una frase completa',
        hintEn: 'Restate your stance cleanly in one closing sentence',
      },
      {
        label: 'Overall, taking these points into account, ...',
        insertText: 'Overall, taking these points into account, ',
        hintIt: 'Chiusura elegante da fascia alta',
        hintEn: 'Polished high-band summary closer',
      },
    ],
  },
  {
    id: 'email_open',
    forTasks: 'email',
    titleEn: '1–2. Greeting & Purpose',
    titleIt: '1–2. Saluto e Scopo Email',
    chips: [
      {
        label: 'Thank you for reaching out regarding ...',
        insertText: 'Thank you for reaching out regarding ',
        hintIt: 'Ringrazia e cita subito il tema della mail ricevuta',
        hintEn: 'Acknowledge the sender and topic politely',
      },
      {
        label: 'I am writing in response to your email about ...',
        insertText: 'I am writing in response to your email about ',
        hintIt: 'Apertura formale chiara per Q6–Q7',
        hintEn: 'Clean formal purpose line for Q6–Q7',
      },
    ],
  },
  {
    id: 'email_body',
    forTasks: 'email',
    titleEn: '3. Addressing Directives & Polite Requests',
    titleIt: '3. Rispondere ai Punti Richiesti',
    chips: [
      {
        label: 'Regarding your first question, ...',
        insertText: 'Regarding your first question, ',
        hintIt: 'Rispondi in ordine al primo punto richiesto',
        hintEn: 'Address the first prompt directive cleanly',
      },
      {
        label: 'Could you please confirm whether ...',
        insertText: 'Could you please confirm whether ',
        hintIt: 'Fai una domanda cortese e professionale',
        hintEn: 'Polite indirect question for business emails',
      },
      {
        label: 'In addition, please note that ...',
        insertText: 'In addition, please note that ',
        hintIt: 'Introduci un dettaglio o una condizione importante',
        hintEn: 'Introduce an important policy or detail',
      },
    ],
  },
  {
    id: 'email_close',
    forTasks: 'email',
    titleEn: '4–5. Offer Help & Sign-off',
    titleIt: '4–5. Disponibilità e Saluto Finale',
    chips: [
      {
        label: 'Please let me know if you need any further information.',
        insertText: 'Please let me know if you need any further information.',
        hintIt: 'Chiusura cortese standard prima dei saluti',
        hintEn: 'Polite helpful closing sentence',
      },
      {
        label: 'Best regards,',
        insertText: '\n\nBest regards,\n',
        hintIt: 'Saluto professionale versatile',
        hintEn: 'Clean professional sign-off',
      },
    ],
  },
];

interface VocabItem {
  term: string;
  insertText: string;
  category: Exclude<VocabCategory, 'All'>;
  note: string;
  example: string;
}

const B2_VOCAB: VocabItem[] = [
  {
    term: 'Furthermore / Moreover',
    insertText: 'Furthermore, ',
    category: 'Linking',
    note: 'Add a strong supporting point',
    example: 'Furthermore, flexible hours improve employee retention.',
  },
  {
    term: 'In addition / Additionally',
    insertText: 'In addition, ',
    category: 'Linking',
    note: 'Introduce an extra reason or detail',
    example: 'In addition, remote work reduces commuting costs.',
  },
  {
    term: 'However / Nevertheless',
    insertText: 'However, ',
    category: 'Linking',
    note: 'Contrast with the previous idea',
    example: 'However, this approach requires strict time management.',
  },
  {
    term: 'On the other hand',
    insertText: 'On the other hand, ',
    category: 'Linking',
    note: 'Present the opposite perspective',
    example: 'On the other hand, in-person meetings build stronger trust.',
  },
  {
    term: 'Despite (+ noun / -ing)',
    insertText: 'Despite ',
    category: 'Linking',
    note: 'Contrast without a full clause',
    example: 'Despite the tight deadline, the team delivered on time.',
  },
  {
    term: 'Therefore / Consequently',
    insertText: 'Therefore, ',
    category: 'Linking',
    note: 'State a logical result',
    example: 'Therefore, I recommend upgrading our scheduling software.',
  },
  {
    term: 'As a result',
    insertText: 'As a result, ',
    category: 'Linking',
    note: 'Show cause and effect clearly',
    example: 'As a result, overall productivity increased by 15%.',
  },
  {
    term: 'For instance / Specifically',
    insertText: 'For instance, ',
    category: 'Linking',
    note: 'Give a concrete example',
    example: 'For instance, staff can complete training modules online.',
  },
  {
    term: 'In conclusion / To sum up',
    insertText: 'In conclusion, ',
    category: 'Linking',
    note: 'Signal your final summary paragraph',
    example: 'In conclusion, investing in employee training benefits everyone.',
  },
  {
    term: 'schedule / reschedule',
    insertText: 'reschedule ',
    category: 'Business Verbs',
    note: 'Plan or move a meeting/appointment',
    example: 'Could we reschedule our meeting for Thursday afternoon?',
  },
  {
    term: 'confirm / clarify',
    insertText: 'confirm ',
    category: 'Business Verbs',
    note: 'Verify details, dates, or requirements',
    example: 'I am writing to confirm my attendance at the workshop.',
  },
  {
    term: 'inquire about',
    insertText: 'inquire about ',
    category: 'Business Verbs',
    note: 'Polite B2 verb for asking about something',
    example: 'I am writing to inquire about the status of order #402.',
  },
  {
    term: 'apologize for',
    insertText: 'apologize for ',
    category: 'Business Verbs',
    note: 'Formal apology for delay or error',
    example: 'We sincerely apologize for the inconvenience caused.',
  },
  {
    term: 'attach / enclose',
    insertText: 'attached ',
    category: 'Business Verbs',
    note: 'Reference a file or document',
    example: 'Please find the updated invoice attached to this email.',
  },
  {
    term: 'implement / propose',
    insertText: 'implement ',
    category: 'Business Verbs',
    note: 'Put a plan, policy, or solution into action',
    example: 'The company plans to implement a hybrid work policy.',
  },
  {
    term: 'collaborate / coordinate',
    insertText: 'collaborate ',
    category: 'Business Verbs',
    note: 'Work together across teams',
    example: 'Departments must collaborate closely to meet the target.',
  },
  {
    term: 'resolve / address',
    insertText: 'address ',
    category: 'Business Verbs',
    note: 'Handle an issue, complaint, or concern',
    example: 'Our support team will address this issue promptly.',
  },
  {
    term: 'efficient / reliable',
    insertText: 'efficient ',
    category: 'Adjectives & Adverbs',
    note: 'Describe smooth, dependable systems or work',
    example: 'Digital invoicing is a more efficient and reliable process.',
  },
  {
    term: 'convenient / beneficial',
    insertText: 'beneficial ',
    category: 'Adjectives & Adverbs',
    note: 'Highlight practical advantages',
    example: 'Mentorship programs are highly beneficial for new hires.',
  },
  {
    term: 'essential / thorough',
    insertText: 'essential ',
    category: 'Adjectives & Adverbs',
    note: 'Emphasize importance or completeness',
    example: 'Clear communication is essential for project success.',
  },
  {
    term: 'urgent / unexpected',
    insertText: 'unexpected ',
    category: 'Adjectives & Adverbs',
    note: 'Explain sudden changes or priority',
    example: 'Due to an unexpected delay, the shipment will arrive Friday.',
  },
  {
    term: 'promptly / effectively',
    insertText: 'promptly ',
    category: 'Adjectives & Adverbs',
    note: 'Adverbs of speed and quality',
    example: 'Thank you for responding to my request so promptly.',
  },
  {
    term: 'significantly / currently',
    insertText: 'significantly ',
    category: 'Adjectives & Adverbs',
    note: 'Describe degree or present status',
    example: 'Automated tools significantly reduce manual errors.',
  },
  {
    term: 'I am writing to inquire about…',
    insertText: 'I am writing to inquire about ',
    category: 'Email Phrases',
    note: 'Standard professional email opener',
    example: 'I am writing to inquire about the upcoming conference.',
  },
  {
    term: 'Thank you for your prompt reply.',
    insertText: 'Thank you for your prompt reply. ',
    category: 'Email Phrases',
    note: 'Polite acknowledgment opener',
    example: 'Thank you for your prompt reply regarding the schedule.',
  },
  {
    term: 'I would appreciate it if you could…',
    insertText: 'I would appreciate it if you could ',
    category: 'Email Phrases',
    note: 'Polite B2 request structure',
    example: 'I would appreciate it if you could send the revised contract.',
  },
  {
    term: 'Please let me know if you need any further assistance.',
    insertText: 'Please let me know if you need any further assistance.',
    category: 'Email Phrases',
    note: 'Helpful closing line',
    example: 'Please let me know if you need any further assistance.',
  },
  {
    term: 'I look forward to hearing from you.',
    insertText: 'I look forward to hearing from you.',
    category: 'Email Phrases',
    note: 'Classic formal sign-off',
    example: 'I look forward to hearing from you.',
  },
];

interface SkillGuide {
  id: 'photo' | 'email' | 'essay';
  title: string;
  range: string;
  summary: string;
  tips: string[];
  templateLabel?: string;
  templateText?: string;
}

const SKILL_GUIDES: SkillGuide[] = [
  {
    id: 'photo',
    title: 'Photo Sentences',
    range: 'Q1–Q5',
    summary: '1 clear, grammatical sentence using both target words.',
    tips: [
      'Include both given words/phrases (conjugate verbs if needed, keep nouns exact).',
      'Use the reliable formula: Subject + Verb + Object + Place/Time.',
      'One clean simple or compound sentence beats a risky complex sentence with errors.',
      'Check articles (a / an / the) and present continuous (is/are + -ing) for actions in photos.',
    ],
  },
  {
    id: 'email',
    title: 'Email Responses',
    range: 'Q6–Q7',
    summary: 'Address all 3 directives in a polite, well-structured business email.',
    tips: [
      'Tick off every required directive on the left checklist — missing one caps your score.',
      'Keep paragraphs short: Greeting → Purpose → Required Directives → Help → Sign-off.',
      'Match the register: polite, direct, and solution-oriented.',
      'Reserve 60 seconds at the end to verify verb tenses, prepositions, and spelling.',
    ],
    templateLabel: 'Insert Email Skeleton',
    templateText:
      'Dear [Name],\n\nThank you for reaching out regarding [topic].\n\nRegarding your first question, ...\nIn addition, ...\nCould you please confirm whether...?\n\nPlease let me know if you need any further information.\n\nBest regards,\n[Your Name]',
  },
  {
    id: 'essay',
    title: 'Opinion Essay',
    range: 'Q8',
    summary: '300+ words across 4 clear paragraphs (or 150w in 3 blocks for Warm-Up).',
    tips: [
      'Paragraph 1 (Intro): Paraphrase the prompt + state a clear opinion ("In my opinion...").',
      'Paragraph 2 (Reason 1): First simple reason + 1 concrete example ("For example...").',
      'Paragraph 3 (Reason 2): Second distinct reason + 1 concrete example ("In addition...").',
      'Paragraph 4 (Conclusion): Restate your opinion in fresh words ("In conclusion...").',
    ],
    templateLabel: 'Insert 4-Paragraph Essay Skeleton',
    templateText:
      'In recent years, [topic] has become a widely discussed topic. In my opinion, [your clear position] because it improves efficiency and supports long-term results.\n\nFirst of all, [main reason 1]. For example, [concrete workplace or university example].\n\nIn addition, [main reason 2]. In my experience, [second specific example].\n\nIn conclusion, for these reasons I strongly believe that [restate your opinion].',
  },
];

interface Props {
  activeQuestionNumber: number;
  isLocked: boolean;
  guideLang?: 'it' | 'en';
  onInsertText: (text: string) => void;
  onClose: () => void;
}

export default function WritingB2Toolkit({
  activeQuestionNumber,
  isLocked,
  guideLang = 'it',
  onInsertText,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'starters' | 'vocab' | 'skills'>(
    activeQuestionNumber >= 6 ? 'starters' : 'vocab'
  );
  const [category, setCategory] = useState<VocabCategory>('All');
  const [query, setQuery] = useState('');
  const [justInserted, setJustInserted] = useState<string | null>(null);

  useEffect(() => {
    if (activeQuestionNumber >= 6) {
      setTab('starters');
    }
  }, [activeQuestionNumber]);

  const activeSkillId: SkillGuide['id'] =
    activeQuestionNumber <= 5 ? 'photo' : activeQuestionNumber <= 7 ? 'email' : 'essay';

  const starterGroups = useMemo(() => {
    if (activeQuestionNumber === 8) {
      return STARTER_ROLE_GROUPS.filter((g) => g.forTasks === 'essay');
    }
    if (activeQuestionNumber >= 6) {
      return STARTER_ROLE_GROUPS.filter((g) => g.forTasks === 'email');
    }
    return STARTER_ROLE_GROUPS;
  }, [activeQuestionNumber]);

  const filteredVocab = useMemo(() => {
    const q = query.trim().toLowerCase();
    return B2_VOCAB.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  function handleInsert(text: string, label: string) {
    if (isLocked) return;
    onInsertText(text);
    setJustInserted(label);
    setTimeout(() => {
      setJustInserted((prev) => (prev === label ? null : prev));
    }, 1200);
  }

  return (
    <div className="ios-card p-4 sm:p-5 border border-[#007AFF]/25 bg-[#007AFF]/[0.03] dark:bg-[#007AFF]/[0.06] space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#007AFF]/15 text-[#007AFF] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              B2 Writing Toolkit
            </h3>
            <p className="text-[11px] text-slate-500">
              {guideLang === 'it'
                ? 'Tocca una frase per inserirla direttamente dove si trova il cursore'
                : 'Tap any starter chip to insert directly at your cursor'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-1 text-[11px] sm:text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('starters')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                tab === 'starters'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Starters
            </button>
            <button
              type="button"
              onClick={() => setTab('vocab')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                tab === 'vocab'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Vocab
            </button>
            <button
              type="button"
              onClick={() => setTab('skills')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                tab === 'skills'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#5856D6] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" /> Blueprints
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close B2 Writing Toolkit"
            className="w-8 h-8 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tab === 'starters' ? (
        <div className="space-y-3">
          {starterGroups.map((group) => (
            <div
              key={group.id}
              className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 space-y-2"
            >
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {guideLang === 'it' ? group.titleIt : group.titleEn}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {group.chips.map((chip) => {
                  const key = `${group.id}-${chip.label}`;
                  const inserted = justInserted === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={isLocked}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleInsert(chip.insertText, key)}
                      title={guideLang === 'it' ? chip.hintIt : chip.hintEn}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition disabled:opacity-40 text-left ${
                        inserted
                          ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                          : 'bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/20 active:scale-[0.98]'
                      }`}
                    >
                      {inserted ? (
                        <Check className="w-3 h-3 shrink-0" />
                      ) : (
                        <Plus className="w-3 h-3 shrink-0" />
                      )}
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'vocab' ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search B2 words, linking phrases, examples..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 text-xs focus:outline-none focus:border-[#007AFF]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                ['All', 'Linking', 'Business Verbs', 'Adjectives & Adverbs', 'Email Phrases'] as VocabCategory[]
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                    category === cat
                      ? 'bg-[#007AFF] text-white'
                      : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {filteredVocab.map((item) => {
              const inserted = justInserted === item.term;
              return (
                <div
                  key={item.term}
                  className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.term}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-500 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{item.note}</p>
                    <p className="text-[11px] italic text-slate-600 dark:text-slate-300">
                      “{item.example}”
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isLocked}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsert(item.insertText, item.term)}
                    className={`self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition disabled:opacity-40 ${
                      inserted
                        ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                        : 'bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/20'
                    }`}
                  >
                    {inserted ? (
                      <>
                        <Check className="w-3 h-3" /> Inserted
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" /> Insert
                      </>
                    )}
                  </button>
                </div>
              );
            })}
            {filteredVocab.length === 0 && (
              <div className="col-span-full text-center py-6 text-xs text-slate-500">
                No B2 vocabulary matches “{query}”.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-3">
          {SKILL_GUIDES.map((guide) => {
            const isActive = guide.id === activeSkillId;
            const inserted = justInserted === guide.id;
            return (
              <div
                key={guide.id}
                className={`p-3.5 rounded-xl border space-y-2.5 flex flex-col justify-between ${
                  isActive
                    ? 'bg-white dark:bg-[#1C1C1E] border-[#5856D6]/50 ring-1 ring-[#5856D6]/20'
                    : 'bg-white/70 dark:bg-[#1C1C1E]/70 border-black/5 dark:border-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {guide.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-[#5856D6]/15 text-[#5856D6]'
                          : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-500'
                      }`}
                    >
                      {guide.range}
                      {isActive ? ' • Current' : ''}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {guide.summary}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400 list-disc pl-4">
                    {guide.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>

                {guide.templateText && guide.templateLabel && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsert(guide.templateText!, guide.id)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition disabled:opacity-40 ${
                      inserted
                        ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                        : 'bg-[#5856D6]/12 text-[#5856D6] hover:bg-[#5856D6]/20'
                    }`}
                  >
                    {inserted ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Template Added
                      </>
                    ) : (
                      <>
                        <FileText className="w-3.5 h-3.5" /> {guide.templateLabel}
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
