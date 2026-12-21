// n8n Code node "Circuit manuel" (mode : Run Once for Each Item)
// Si Gemini échoue ou renvoie une sortie invalide, la demande n'est pas perdue : elle repart vers l'équipe, avec la raison.
let d = $json.demande, raison = ($json.erreurs || []).join('; ');
if ($json.error) { // cas d'une erreur HTTP (clé invalide, quota, modèle introuvable…)
  const m = String($json.error.message || $json.error);
  raison = 'appel Gemini en échec : ' + (m.match(/"message\\*":\s*\\*"([^"\\]+)/)?.[1] || m.slice(0, 200));
}
return {
  json: {
    statut: 'à traiter manuellement',
    famille: d.parent,
    email: d.email,
    message: d.message,
    raison,
    action_prevue: 'Alerte envoyée à l\'équipe admissions + entrée dans le journal des erreurs'
  }
};
