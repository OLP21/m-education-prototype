// n8n Code node "Préparer la demande" (mode : Run Once for Each Item)
// Normalise une demande (formulaire n8n ou jeu de test) et construit la requête Gemini.
const MODEL = 'gemini-3.5-flash-lite'; // à remplacer par le modèle Gemini disponible dans Google AI Studio si besoin

// Liste d'écoles FICTIVE pour le prototype (à remplacer par la vraie liste M Education)
const ECOLES = [
  { nom: 'École A – Paris 7e', arrondissements: ['7e', '6e', '15e'] },
  { nom: 'École B – Paris 8e', arrondissements: ['8e', '9e', '17e'] },
  { nom: 'École C – Paris 15e', arrondissements: ['15e', '14e'] },
  { nom: 'École D – Paris 16e', arrondissements: ['16e'] },
  { nom: 'École E – Paris 17e', arrondissements: ['17e', '18e'] },
  { nom: 'École F – Paris 11e', arrondissements: ['11e', '3e', '4e', '12e', '20e'] }
];

const src = $json;
const pick = (...keys) => { for (const k of keys) if (src[k] !== undefined && src[k] !== null && src[k] !== '') return src[k]; return ''; };
const demande = {
  parent: pick('parent', 'Nom du parent'),
  email: pick('email', 'Email'),
  age_enfant: pick('age_enfant', "Âge de l'enfant"),
  arrondissement: pick('arrondissement', 'Arrondissement souhaité'),
  rentree: pick('rentree', 'Date de rentrée souhaitée'),
  langue_maison: pick('langue_maison', 'Langue(s) parlée(s) à la maison'),
  message: pick('message', 'Message'),
  recue_le: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
};

// Faits calculés en code (fiables) plutôt que par le modèle : délai avant la rentrée et tranche d'âge
const jours = demande.rentree ? Math.round((new Date(demande.rentree) - new Date(demande.recue_le)) / 86400000) : null;
const age = demande.age_enfant === '' ? null : Number(demande.age_enfant);
const faits = {
  delai_rentree_jours: jours,
  delai_rentree_mois: jours === null ? null : Math.round(jours / 30.4 * 10) / 10,
  age_dans_la_tranche_2_6_ans: age === null ? null : (age >= 2 && age <= 6)
};

const consignes = `Tu es l'assistant de l'équipe admissions d'un réseau d'écoles maternelles bilingues (français-anglais) à Paris, qui accueille les enfants de 2 à 6 ans.
Tu qualifies chaque demande d'une famille et prépares un brouillon de réponse que l'équipe relira avant envoi.

Les faits calculés (délai avant la rentrée, tranche d'âge) sont fiables : utilise-les tels quels, ne recalcule jamais une date.

Règles de priorité :
- "haute" : enfant de 2 à 6 ans ET délai de rentrée de 92 jours ou moins, OU urgence clairement exprimée par la famille (dans ce cas, urgence = true).
- "moyenne" : enfant de 2 à 6 ans et délai de rentrée entre 93 et 365 jours.
- "basse" : rentrée dans plus de 12 mois, enfant hors de la tranche 2-6 ans, ou demande trop incomplète pour être évaluée.

École suggérée : recopie exactement le nom d'une école de cette liste qui couvre l'arrondissement demandé ; si aucune ne convient ou si l'enfant est hors tranche d'âge, réponds "à déterminer".
${ECOLES.map(e => `- ${e.nom} (secteurs : ${e.arrondissements.join(', ')})`).join('\n')}

Brouillon : rédige dans la langue du message du parent ("fr" ou "en"). Ton chaleureux et professionnel, 80 à 150 mots.
Ne promets jamais de place ni de tarif. Propose une visite ou un appel. Si des informations manquent, demande-les poliment.
Si l'enfant est hors tranche d'âge, explique-le avec tact.
N'invente aucune information absente de la demande (sexe ou prénom de l'enfant, situation familiale…) : si tu ne sais pas, écris "votre enfant".
Signe "L'équipe admissions" (ou "The admissions team" en anglais). N'utilise aucun texte entre crochets.`;

const schema = {
  type: 'OBJECT',
  properties: {
    priorite: { type: 'STRING', enum: ['haute', 'moyenne', 'basse'] },
    urgence: { type: 'BOOLEAN' },
    justification: { type: 'STRING' },
    ecole_suggeree: { type: 'STRING', enum: [...ECOLES.map(e => e.nom), 'à déterminer'] },
    langue_reponse: { type: 'STRING', enum: ['fr', 'en'] },
    informations_manquantes: { type: 'ARRAY', items: { type: 'STRING' } },
    brouillon_objet: { type: 'STRING' },
    brouillon_corps: { type: 'STRING' }
  },
  required: ['priorite', 'urgence', 'justification', 'ecole_suggeree', 'langue_reponse', 'informations_manquantes', 'brouillon_objet', 'brouillon_corps']
};

return {
  json: {
    demande,
    faits,
    model: MODEL,
    ecoles: ECOLES.map(e => e.nom),
    gemini_body: {
      systemInstruction: { parts: [{ text: consignes }] },
      contents: [{ role: 'user', parts: [{ text: 'Demande reçue le ' + demande.recue_le + ' :\n' + JSON.stringify(demande, null, 2) + '\n\nFaits calculés :\n' + JSON.stringify(faits, null, 2) }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: schema }
    }
  }
};
