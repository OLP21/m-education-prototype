# Prototype – Qualification des demandes d'admission (n8n + Gemini)

Prototype réalisé pour le cas pratique M Education (stage Ingénieur IA & Automatisation).
**Données 100 % fictives** (familles et écoles). HubSpot et l'envoi d'emails sont simulés.

## Démo (4 min)

https://github.com/user-attachments/assets/97e1bdac-e175-4dc1-b3db-40d831956356

Dans la vidéo : envoi d'une demande par le formulaire (enfant de 9 ans, hors tranche d'âge : refus poli, école « à déterminer »), puis exécution sur les 10 demandes de test, toutes qualifiées, et lecture des fiches pour l'équipe admissions. Le fichier est aussi dans le dépôt : [`demo.mp4`](demo.mp4).

![Fiches équipe admissions : priorité, justification, école, brouillon](docs/apercu_resultats.jpg)

## Ce que fait le workflow

```
Formulaire d'admission ─┐
                        ├─► Préparer la demande ─► Gemini (JSON structuré) ─► Contrôle du JSON ─► JSON valide ?
10 demandes fictives ───┘                               │ erreur HTTP                              │ oui → Fiche équipe admissions
                                                        └──────────────► Circuit manuel ◄──────────┘ non
```

1. **Préparer la demande** : normalise la demande et construit la requête Gemini (consignes, liste d'écoles, schéma JSON imposé).
2. **Gemini – qualification** : renvoie priorité (haute / moyenne / basse) + justification, école suggérée, langue, informations manquantes, brouillon de réponse.
3. **Contrôle du JSON** : refuse toute sortie inutilisable : JSON illisible, champ manquant, école inventée, priorité incohérente avec le délai de rentrée calculé, tarif cité, texte entre crochets, brouillon trop court ou trop long.
4. **Fiche équipe admissions** : ce que l'équipe relit (le brouillon n'est jamais envoyé automatiquement) et l'action prévue (tâche HubSpot si priorité haute).
5. **Circuit manuel** : si Gemini échoue ou si le contrôle échoue, la demande n'est pas perdue, elle repart vers l'équipe avec la raison.

## Fiabilité : ce que les tests ont montré (21/12/2026, 10 demandes fictives)

- Passage 1 : les 10 demandes en circuit manuel (erreur 404 : `gemini-2.5-flash` n'est plus ouvert aux nouveaux utilisateurs) → passage à `gemini-3.5-flash-lite`.
- Passage 2 : 8 demandes qualifiées, 1 refusée par le contrôle, 1 erreur de l'API, et deux erreurs du modèle repérées en relisant.

Corrections apportées :
- **calcul de date faux** : rentrée dans ~4 mois classée « haute » → le délai et la tranche d'âge sont désormais **calculés en code** et transmis au modèle comme faits, et le contrôle refuse une priorité incohérente avec ces faits ;
- **information inventée** (« votre fille » alors que le parent ne le précisait pas) → consigne explicite de rester neutre (« votre enfant ») ;
- **école recopiée avec du texte en trop** → la liste des écoles est imposée par le **schéma JSON** (enum) ;
- **surcharge de l'API Gemini** (« high demand ») → un appel toutes les 4 s, 3 tentatives espacées de 5 s, puis circuit manuel.

- Passage 3 : **10/10 demandes qualifiées**, priorités conformes aux règles, aucune information inventée, brouillons de 85 à 121 mots dans la langue du parent.
- Passage 4 (enregistrement de contrôle) : 7 qualifiées, 3 en circuit manuel à cause d'une surcharge de l'API Gemini, chacune avec sa raison, aucune perdue.

Limite : le contrôle vérifie la forme et la cohérence, pas la justesse du ton ou du contenu. C'est pourquoi l'équipe relit toujours le brouillon avant envoi.

## Lancer le prototype

1. Démarrer n8n en local :
   ```bash
   docker run -it --rm -p 5678:5678 -v n8n_data:/home/node/.n8n n8nio/n8n
   ```
   puis ouvrir http://localhost:5678 et créer le compte propriétaire local.
2. **Import from file** → `workflow_n8n.json`.
3. Clé Gemini : créer une clé sur https://aistudio.google.com, puis dans le nœud *Gemini – qualification* créer un credential **Header Auth** : nom `x-goog-api-key`, valeur = la clé.
4. Cliquer **Execute workflow** → *From Tester avec 10 demandes*, ou ouvrir l'URL de test du *Formulaire d'admission*.

Si Gemini répond « model not found », remplacer `MODEL` en haut du nœud *Préparer la demande* par un modèle listé dans Google AI Studio.

## Fichiers

- `workflow_n8n.json` : le workflow à importer.
- `demandes_fictives.json` : les 10 cas de test (urgence, anglophone, enfant hors tranche d'âge, demande incomplète, rentrée lointaine…).
- `src/` : le code de chaque nœud Code, lisible séparément, et `build_workflow.py` qui génère `workflow_n8n.json` à partir de ces fichiers.
- `demo.mp4` et `docs/` : la démo vidéo et ses captures.
