// n8n Code node "Fiche équipe admissions" (mode : Run Once for Each Item)
// Ce que l'équipe verrait : la priorité, l'école, le brouillon à relire, et l'action prévue.
const q = $json.qualification, d = $json.demande;
const actions = {
  haute: 'Tâche HubSpot prioritaire pour l\'équipe admissions (rappel sous 24 h, relance si non traitée)',
  moyenne: 'Brouillon de réponse à relire et envoyer',
  basse: 'Brouillon de réponse à relire ; contact ajouté au suivi long terme'
};
return {
  json: {
    statut: 'qualifiée',
    famille: d.parent,
    email: d.email,
    priorite: q.priorite,
    justification: q.justification,
    ecole_suggeree: q.ecole_suggeree,
    informations_manquantes: q.informations_manquantes.join(', ') || 'aucune',
    action_prevue: actions[q.priorite],
    brouillon_objet: q.brouillon_objet,
    brouillon_corps: q.brouillon_corps
  }
};
