// n8n Code node "Contrôle du JSON" (mode : Run Once for Each Item)
// Vérifie la sortie de Gemini avant toute action. Si quelque chose ne va pas, la demande part en circuit manuel.
const prep = $('Préparer la demande').item.json;
const erreurs = [];
let r = null;

const texte = $json?.candidates?.[0]?.content?.parts?.[0]?.text;
if (!texte) erreurs.push('réponse Gemini vide ou bloquée (' + ($json?.candidates?.[0]?.finishReason || $json?.promptFeedback?.blockReason || 'raison inconnue') + ')');
else {
  try { r = JSON.parse(texte); } catch (e) { erreurs.push('JSON illisible'); }
}

if (r) {
  for (const champ of ['priorite', 'justification', 'ecole_suggeree', 'langue_reponse', 'brouillon_objet', 'brouillon_corps'])
    if (typeof r[champ] !== 'string' || !r[champ].trim()) erreurs.push('champ manquant : ' + champ);
  if (r.priorite && !['haute', 'moyenne', 'basse'].includes(r.priorite)) erreurs.push('priorité inconnue : ' + r.priorite);
  if (r.langue_reponse && !['fr', 'en'].includes(r.langue_reponse)) erreurs.push('langue inconnue : ' + r.langue_reponse);
  if (r.ecole_suggeree && r.ecole_suggeree !== 'à déterminer' && !prep.ecoles.includes(r.ecole_suggeree)) erreurs.push('école inventée : ' + r.ecole_suggeree);
  // Contrôle de cohérence avec les faits calculés en code
  const f = prep.faits || {};
  if (r.priorite === 'haute' && f.delai_rentree_jours > 92 && r.urgence !== true) erreurs.push('priorité haute incohérente : rentrée dans ' + f.delai_rentree_jours + ' jours sans urgence');
  if (r.priorite === 'moyenne' && f.delai_rentree_jours !== null && f.delai_rentree_jours > 365) erreurs.push('priorité moyenne incohérente : rentrée dans plus d\'un an');
  const corps = r.brouillon_corps || '';
  const mots = corps.split(/\s+/).filter(Boolean).length;
  if (mots < 40 || mots > 250) erreurs.push('brouillon de ' + mots + ' mots (attendu 40 à 250)');
  if (/\[[^\]]*\]/.test(corps)) erreurs.push('texte à compléter entre crochets dans le brouillon');
  if (/\d+\s?(€|euros?)/i.test(corps)) erreurs.push('le brouillon mentionne un tarif');
}

return {
  json: {
    valide: erreurs.length === 0,
    erreurs,
    demande: prep.demande,
    qualification: r
  }
};
