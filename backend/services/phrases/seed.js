import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const dbPath = resolve(__dirname, '../../../databases/phrases/phrases.db');

mkdirSync(dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

const presetUserId = '00000000-0000-0000-0000-000000000000';
const now = new Date();

const makeCategoryId = (index) => `10000000-0000-0000-0000-${String(index).padStart(12, '0')}`;
const makePhraseId = (index) => `30000000-0000-0000-0000-${String(index).padStart(12, '0')}`;

const baseCategoryDefinitions = [
  {
    name: 'greeting',
    description: 'Friendly openers for project meetings',
    icon: '👋',
    color: '#8b5cf6',
    sortOrder: 1,
  },
  {
    name: 'question',
    description: 'Questions to clarify work and blockers',
    icon: '❓',
    color: '#38bdf8',
    sortOrder: 2,
  },
  {
    name: 'proposal',
    description: 'Ways to suggest next steps or improvements',
    icon: '💡',
    color: '#f59e0b',
    sortOrder: 3,
  },
  {
    name: 'agreement',
    description: 'Short confirmations and alignment phrases',
    icon: '✅',
    color: '#22c55e',
    sortOrder: 4,
  },
  {
    name: 'transition',
    description: 'Phrases to move the meeting forward',
    icon: '➡️',
    color: '#ec4899',
    sortOrder: 5,
  },
  {
    name: 'closing',
    description: 'Wrap-up lines for calls and follow-ups',
    icon: '🏁',
    color: '#f97316',
    sortOrder: 6,
  },
];

const additionalCategoryDefinitions = [
  {
    name: 'clarification',
    description: 'Phrases to make sure the request is understood',
    icon: '🧭',
    color: '#0ea5e9',
    sortOrder: 7,
  },
  {
    name: 'update',
    description: 'Project status and progress updates',
    icon: '📈',
    color: '#14b8a6',
    sortOrder: 8,
  },
  {
    name: 'escalation',
    description: 'Ways to highlight priority and urgency',
    icon: '🚨',
    color: '#ef4444',
    sortOrder: 9,
  },
  {
    name: 'blocker',
    description: 'Language for dependencies and impediments',
    icon: '🧱',
    color: '#a855f7',
    sortOrder: 10,
  },
  {
    name: 'alignment',
    description: 'Phrases to align the team and agree on approach',
    icon: '🧩',
    color: '#84cc16',
    sortOrder: 11,
  },
  {
    name: 'frequent',
    description: "Dana's frequently used meeting phrases",
    icon: '⭐',
    color: '#f59e0b',
    sortOrder: 12,
  },
  {
    name: 'useful_expressions',
    description: 'Bilingual expressions and reusable meeting lines',
    icon: '🗣️',
    color: '#06b6d4',
    sortOrder: 13,
  },
];

const categories = [
  ...baseCategoryDefinitions.map((category, index) => ({
    id: makeCategoryId(index + 1),
    ...category,
  })),
  ...additionalCategoryDefinitions.map((category, index) => ({
    id: makeCategoryId(baseCategoryDefinitions.length + index + 1),
    ...category,
  })),
];

const basePhrases = [
  {
    id: '20000000-0000-0000-0000-000000000001',
    phrase: 'Could you share the latest update on this task?',
    translation: 'Pide una actualización breve y directa sobre una tarea.',
    category: 'question',
    context: { topic: 'project update', intent: 'status check', meeting: 'standup' },
  },
  {
    id: '20000000-0000-0000-0000-000000000002',
    phrase: "Let's align on the next steps before we wrap up.",
    translation: 'Sugiere alinear los próximos pasos antes de cerrar.',
    category: 'proposal',
    context: { topic: 'next steps', intent: 'alignment', meeting: 'project meeting' },
  },
  {
    id: '20000000-0000-0000-0000-000000000003',
    phrase: "I'll follow up in Slack after the meeting.",
    translation: 'Indica que continuarás por Slack después de la reunión.',
    category: 'transition',
    context: { topic: 'follow-up', intent: 'handoff', channel: 'Slack' },
  },
  {
    id: '20000000-0000-0000-0000-000000000004',
    phrase: 'That makes sense, thanks for clarifying.',
    translation: 'Confirma entendimiento y agradece la aclaración.',
    category: 'agreement',
    context: { topic: 'clarification', intent: 'confirm understanding' },
  },
  {
    id: '20000000-0000-0000-0000-000000000005',
    phrase: 'I need a bit more time to review this before I confirm.',
    translation: 'Pide tiempo adicional para revisar antes de confirmar.',
    category: 'transition',
    context: { topic: 'review', intent: 'delay response', meeting: 'planning' },
  },
  {
    id: '20000000-0000-0000-0000-000000000006',
    phrase: 'Can we revisit this after I check the numbers?',
    translation: 'Propone volver al tema después de revisar los números.',
    category: 'question',
    context: { topic: 'numbers', intent: 'follow up later', meeting: 'review' },
  },
  {
    id: '20000000-0000-0000-0000-000000000007',
    phrase: "I'll send a summary with action items right after this call.",
    translation: 'Promete enviar un resumen con acciones después de la llamada.',
    category: 'closing',
    context: { topic: 'meeting summary', intent: 'commitment', deliverable: 'action items' },
  },
  {
    id: '20000000-0000-0000-0000-000000000008',
    phrase: "I'm blocked by a dependency from the backend team.",
    translation: 'Explica que hay un bloqueo por una dependencia del equipo backend.',
    category: 'agreement',
    context: { topic: 'blocker', intent: 'raise issue', team: 'backend' },
  },
  {
    id: '20000000-0000-0000-0000-000000000009',
    phrase: "Let's keep this thread focused on the project scope.",
    translation: 'Sugiere mantener el hilo enfocado en el alcance del proyecto.',
    category: 'proposal',
    context: { topic: 'scope', intent: 'focus discussion', channel: 'thread' },
  },
  {
    id: '20000000-0000-0000-0000-000000000010',
    phrase: 'Thanks everyone, I will take the next action item.',
    translation: 'Cierra con agradecimiento y acepta una acción siguiente.',
    category: 'closing',
    context: { topic: 'action item', intent: 'commitment', meeting: 'wrap-up' },
  },
];

const additionalPhraseGroups = [
  {
    category: 'greeting',
    items: [
      {
        phrase: 'Hi, good morning. Thank you everyone for joining this call.',
        translation: 'Saludos de apertura y agradecimiento por asistir a la llamada.',
        context: { meeting: 'kickoff', intent: 'opening' },
      },
      {
        phrase: "I'm showing the agenda.",
        translation: 'Indica que vas a mostrar la agenda.',
        context: { meeting: 'agenda review', intent: 'opening' },
      },
      {
        phrase: 'The goal of this call is to get on the same page about these issues.',
        translation: 'Explica el objetivo de alinear a todos sobre los temas.',
        context: { meeting: 'project sync', intent: 'alignment' },
      },
      {
        phrase: "I think we can start. Let's just go ahead and get started.",
        translation: 'Propone comenzar la reunión.',
        context: { meeting: 'start', intent: 'opening' },
      },
      {
        phrase: 'I guess we could get going with a couple of updates.',
        translation: 'Sugiere comenzar con un par de actualizaciones.',
        context: { meeting: 'updates', intent: 'opening' },
      },
      {
        phrase: 'This will be our standing weekly project team touchpoint meeting.',
        translation: 'Introduce la reunión semanal recurrente del equipo.',
        context: { meeting: 'weekly touchpoint', intent: 'opening' },
      },
      {
        phrase: 'We will review the project plan, dates, resources, blockers and completion percentage.',
        translation: 'Explica los temas a revisar en la reunión.',
        context: { meeting: 'weekly touchpoint', intent: 'agenda' },
      },
    ],
  },
  {
    category: 'clarification',
    items: [
      {
        phrase: 'I have a question. I want to make sure I understand this correctly.',
        translation: 'Pide clarificación para confirmar que entendiste bien.',
        context: { intent: 'clarify', meeting: 'discussion' },
      },
      {
        phrase: 'From what I understand...',
        translation: 'Introduce una confirmación de lo que se entendió.',
        context: { intent: 'paraphrase', meeting: 'discussion' },
      },
      {
        phrase: 'Did that help clarify?',
        translation: 'Pregunta si la aclaración fue suficiente.',
        context: { intent: 'clarify', meeting: 'discussion' },
      },
      {
        phrase: 'Can you clarify what the acceptance criteria is for this?',
        translation: 'Pide precisión sobre los criterios de aceptación.',
        context: { topic: 'acceptance criteria', intent: 'clarification' },
      },
      {
        phrase: "Just to make sure I'm not missing something.",
        translation: 'Verifica que no se esté pasando algo por alto.',
        context: { intent: 'double check', meeting: 'discussion' },
      },
    ],
  },
  {
    category: 'update',
    items: [
      {
        phrase: 'We are on track for the September 20th date, with the caveat that the dependency is getting the right certificates to work.',
        translation: 'Da una actualización de avance con una advertencia sobre una dependencia.',
        context: { topic: 'timeline', intent: 'status update' },
      },
      {
        phrase: 'So this is what we have so far.',
        translation: 'Resume el estado actual de lo que se tiene.',
        context: { topic: 'status', intent: 'summary' },
      },
      {
        phrase: 'I would say that in the next one or two weeks we will have a much clearer picture because we are ahead of schedule.',
        translation: 'Explica que habrá más claridad en una o dos semanas.',
        context: { topic: 'forecast', intent: 'progress update' },
      },
      {
        phrase: "We're just working through the technical issues.",
        translation: 'Indica que están resolviendo problemas técnicos.',
        context: { topic: 'technical issues', intent: 'status' },
      },
      {
        phrase: "We're doing what we can on our end.",
        translation: 'Aclara que se está haciendo todo lo posible del lado del equipo.',
        context: { topic: 'effort', intent: 'status' },
      },
    ],
  },
  {
    category: 'escalation',
    items: [
      {
        phrase: "I'll reiterate that this is a high priority item and it's very critical for us to move forward.",
        translation: 'Reitera que el tema es de alta prioridad y crítico para avanzar.',
        context: { priority: 'high', intent: 'escalate' },
      },
      {
        phrase: "If there's any update within today, let us know.",
        translation: 'Pide una actualización dentro del día.',
        context: { priority: 'urgent', intent: 'follow up' },
      },
      {
        phrase: "I don't know if that's been escalated.",
        translation: 'Consulta si ya fue escalado.',
        context: { intent: 'check escalation' },
      },
      {
        phrase: 'If it needs to be escalated or prioritized, let\'s do it.',
        translation: 'Sugiere escalar o priorizar si hace falta.',
        context: { intent: 'escalate', priority: 'important' },
      },
      {
        phrase: 'She has kind of brought it into their attention so they don\'t lose track of it.',
        translation: 'Explica que lo llevó a su atención para que no se pierda.',
        context: { intent: 'raise awareness' },
      },
      {
        phrase: 'An issue was brought up. Let me reach out.',
        translation: 'Indica que surgió un problema y que vas a contactar al responsable.',
        context: { intent: 'follow up', action: 'reach out' },
      },
    ],
  },
  {
    category: 'blocker',
    items: [
      {
        phrase: "We don't know what the acceptance criteria is yet.",
        translation: 'Explica que todavía no se conocen los criterios de aceptación.',
        context: { blocker: 'requirements', intent: 'clarify' },
      },
      {
        phrase: 'We need to define what is the minimum necessary scope to begin with.',
        translation: 'Propone definir el alcance mínimo para comenzar.',
        context: { blocker: 'scope', intent: 'define minimum' },
      },
      {
        phrase: 'We have raised them and we met with them last Thursday.',
        translation: 'Indica que ya se levantaron y que hubo una reunión el jueves pasado.',
        context: { blocker: 'dependency', intent: 'status' },
      },
      {
        phrase: 'We need to know the requirements before we can move forward.',
        translation: 'Explica que faltan requisitos para avanzar.',
        context: { blocker: 'requirements', intent: 'move forward' },
      },
      {
        phrase: 'There has to be a sign off from the client.',
        translation: 'Señala que se necesita aprobación del cliente.',
        context: { blocker: 'approval', intent: 'sign off' },
      },
      {
        phrase: 'In order to move from build to UAT, our internal QA has to sign off.',
        translation: 'Indica que QA debe aprobar antes de pasar a UAT.',
        context: { blocker: 'qa', intent: 'approval' },
      },
      {
        phrase: 'We created a ticket because that\'s what they requested.',
        translation: 'Explica que se creó un ticket porque eso fue lo solicitado.',
        context: { blocker: 'ticket', intent: 'follow instructions' },
      },
    ],
  },
  {
    category: 'alignment',
    items: [
      {
        phrase: 'Sounds like a good plan.',
        translation: 'Expresa acuerdo con el plan.',
        context: { intent: 'align', tone: 'positive' },
      },
      {
        phrase: "Let's talk about the project timeline and share some feedback.",
        translation: 'Propone hablar del cronograma y compartir retroalimentación.',
        context: { topic: 'timeline', intent: 'alignment' },
      },
      {
        phrase: "I'll leave that up to you.",
        translation: 'Deja la decisión en manos de otra persona.',
        context: { intent: 'defer decision' },
      },
      {
        phrase: 'I would say that may be a better approach.',
        translation: 'Sugiere que ese podría ser un mejor enfoque.',
        context: { intent: 'recommendation' },
      },
      {
        phrase: "Somehow we're going to get them going in parallel.",
        translation: 'Sugiere trabajar en paralelo.',
        context: { intent: 'parallel work' },
      },
      {
        phrase: 'Wanted to get everybody on the call so we could communicate that back to them.',
        translation: 'Explica que convocó a todos para comunicarles la información.',
        context: { intent: 'communication' },
      },
    ],
  },
  {
    category: 'closing',
    items: [
      {
        phrase: 'Alright, any other questions before we wrap?',
        translation: 'Pregunta si hay más dudas antes de cerrar.',
        context: { intent: 'close', meeting: 'wrap-up' },
      },
      {
        phrase: "I'll give you 20 minutes back.",
        translation: 'Indica que devolverás tiempo.',
        context: { intent: 'close', tone: 'courteous' },
      },
      {
        phrase: 'OK, I will confirm and let you know.',
        translation: 'Promete confirmar y avisar.',
        context: { intent: 'follow up', meeting: 'wrap-up' },
      },
      {
        phrase: 'Before we hand it over and submit...',
        translation: 'Introduce el cierre antes de entregar o enviar.',
        context: { intent: 'handoff', meeting: 'wrap-up' },
      },
      {
        phrase: 'Keep in touch. Circle back.',
        translation: 'Sugiere mantener el contacto y retomar luego.',
        context: { intent: 'follow up', tone: 'friendly' },
      },
      {
        phrase: 'Guys, should we have a touch base maybe?',
        translation: 'Propone un seguimiento breve.',
        context: { intent: 'follow up', meeting: 'closing' },
      },
      {
        phrase: 'Anything that comes up, feel free to reach out.',
        translation: 'Invita a contactar si surge algo.',
        context: { intent: 'support', tone: 'friendly' },
      },
    ],
  },
  {
    category: 'frequent',
    items: [
      {
        phrase: 'I was talking with the team after our morning meeting.',
        translation: 'Estuve hablando con el equipo después de nuestra reunión de la mañana.',
        context: { intent: 'context setting', meeting: 'morning sync' },
      },
      {
        phrase: 'I really want to know about the status of...',
        translation: 'Quiero saber realmente el estado de...',
        context: { intent: 'status question' },
      },
      {
        phrase: "We've got several tickets involved with this client.",
        translation: 'Tenemos varios tickets involucrados con este cliente.',
        context: { intent: 'project complexity' },
      },
      {
        phrase: 'Yeah, the same as you mentioned.',
        translation: 'Sí, igual que lo que mencionaste.',
        context: { intent: 'agreement', tone: 'casual' },
      },
      {
        phrase: "Are you saying that...?",
        translation: '¿Estás diciendo que...?',
        context: { intent: 'clarification' },
      },
    ],
  },
  {
    category: 'useful_expressions',
    items: [
      {
        phrase: "We're getting up to speed on:",
        translation: 'Nos estamos poniendo al día en:',
        context: { intent: 'onboarding', tone: 'neutral' },
      },
      {
        phrase: 'We will be getting to the client:',
        translation: 'Llegaremos con el cliente:',
        context: { intent: 'timeline', tone: 'neutral' },
      },
      {
        phrase: "I'm gonna attempt to create:",
        translation: 'Voy a intentar crear:',
        context: { intent: 'attempt', tone: 'informal' },
      },
      {
        phrase: 'Do you want to go through this right now?',
        translation: '¿Quieres revisar esto ahora mismo?',
        context: { intent: 'check availability' },
      },
      {
        phrase: "I'm not sure if we're missing something.",
        translation: 'No estoy seguro de si nos falta algo.',
        context: { intent: 'uncertainty' },
      },
      {
        phrase: 'We are the right players here.',
        translation: 'Somos las personas adecuadas para esto.',
        context: { intent: 'ownership' },
      },
      {
        phrase: 'Then anything else you would like to call out?',
        translation: '¿Entonces hay algo más que te gustaría destacar?',
        context: { intent: 'open floor' },
      },
      {
        phrase: 'Anything that needs attention at this point?',
        translation: '¿Hay algo que requiera atención en este momento?',
        context: { intent: 'triage' },
      },
      {
        phrase: 'I have no further questions as well.',
        translation: 'Yo tampoco tengo más preguntas.',
        context: { intent: 'close discussion' },
      },
    ],
  },
];

const additionalPhrases = additionalPhraseGroups.flatMap((group, groupIndex) => {
  return group.items.map((item, itemIndex) => ({
    id: makePhraseId(groupIndex * 100 + itemIndex + 1),
    userId: presetUserId,
    phrase: item.phrase,
    translation: item.translation,
    category: group.category,
    context: JSON.stringify(item.context),
    frequency: 1,
    lastUsed: now.getTime(),
    confidence: 0.85,
    isAutoLearned: 0,
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
  }));
});

const phrases = [
  ...basePhrases.map((phrase) => ({
    ...phrase,
    userId: presetUserId,
    context: JSON.stringify(phrase.context),
    frequency: 1,
    lastUsed: now.getTime(),
    confidence: 0.85,
    isAutoLearned: 0,
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
  })),
  ...additionalPhrases,
];

const insertCategory = db.prepare(`
  INSERT OR IGNORE INTO phrase_categories
    (id, name, description, icon, color, sort_order, created_at)
  VALUES
    (@id, @name, @description, @icon, @color, @sortOrder, @createdAt)
`);

const insertPhrase = db.prepare(`
  INSERT OR IGNORE INTO learned_phrases
    (id, user_id, phrase, translation, category, context, frequency, last_used, confidence, is_auto_learned, created_at, updated_at)
  VALUES
    (@id, @userId, @phrase, @translation, @category, @context, @frequency, @lastUsed, @confidence, @isAutoLearned, @createdAt, @updatedAt)
`);

const transaction = db.transaction(() => {
  for (const category of categories) {
    insertCategory.run({
      ...category,
      createdAt: now.getTime(),
    });
  }

  for (const phrase of phrases) {
    insertPhrase.run(phrase);
  }
});

transaction();

console.log(`Seeded ${categories.length} categories and ${phrases.length} preset phrases in ${dbPath}`);

db.close();
