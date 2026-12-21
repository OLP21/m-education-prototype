import json, uuid, pathlib, sys
root = pathlib.Path(sys.argv[1]); src = root / 'src'
code = lambda f: (src / f).read_text()
demandes = json.loads((root / 'demandes_fictives.json').read_text())
jeu = code('jeu_de_test.js').replace('__DEMANDES__', json.dumps(demandes, ensure_ascii=False, indent=1))
def node(name, typ, ver, pos, params, **extra):
    n = {"parameters": params, "id": str(uuid.uuid4()), "name": name, "type": typ, "typeVersion": ver, "position": pos}
    n.update(extra); return n
def codenode(name, pos, js, each=True):
    p = {"jsCode": js}
    if each: p["mode"] = "runOnceForEachItem"
    return node(name, "n8n-nodes-base.code", 2, pos, p)
fields = [
 ("Nom du parent", "text", True), ("Email", "email", True), ("Âge de l'enfant", "number", False),
 ("Arrondissement souhaité", "text", False), ("Date de rentrée souhaitée", "date", False),
 ("Langue(s) parlée(s) à la maison", "text", False), ("Message", "textarea", True)]
nodes = [
 node("Formulaire d'admission", "n8n-nodes-base.formTrigger", 2.2, [0, 0], {
   "formTitle": "Demande d'information – admissions",
   "formDescription": "Prototype : formulaire de démonstration (données fictives uniquement).",
   "formFields": {"values": [{"fieldLabel": l, "fieldType": t, "requiredField": r} for l, t, r in fields]},
   "responseMode": "onReceived",
   "options": {"respondWithOptions": {"values": {"formSubmittedText": "Merci, votre demande a bien été reçue. L'équipe admissions revient vers vous rapidement."}}}},
   webhookId=str(uuid.uuid4())),
 node("Tester avec 10 demandes", "n8n-nodes-base.manualTrigger", 1, [0, 220], {}),
 codenode("10 demandes fictives", [220, 220], jeu, each=False),
 codenode("Préparer la demande", [460, 100], code('prepare.js')),
 node("Gemini – qualification", "n8n-nodes-base.httpRequest", 4.2, [700, 100], {
   "method": "POST",
   "url": "=https://generativelanguage.googleapis.com/v1beta/models/{{ $json.model }}:generateContent",
   "authentication": "genericCredentialType", "genericAuthType": "httpHeaderAuth",
   "sendBody": True, "specifyBody": "json", "jsonBody": "={{ JSON.stringify($json.gemini_body) }}",
   "options": {"batching": {"batch": {"batchSize": 1, "batchInterval": 4000}}, "timeout": 60000}},
   onError="continueErrorOutput", retryOnFail=True, maxTries=3, waitBetweenTries=5000),
 codenode("Contrôle du JSON", [940, 0], code('validate.js')),
 node("JSON valide ?", "n8n-nodes-base.if", 2.2, [1160, 0], {
   "conditions": {"options": {"caseSensitive": True, "leftValue": "", "typeValidation": "strict", "version": 2},
     "conditions": [{"id": str(uuid.uuid4()), "leftValue": "={{ $json.valide }}", "rightValue": True,
       "operator": {"type": "boolean", "operation": "true", "singleValue": True}}], "combinator": "and"},
   "options": {}}),
 codenode("Fiche équipe admissions", [1400, -100], code('fiche.js')),
 codenode("Circuit manuel", [1400, 160], code('manuel.js')),
]
sticky = node("Note", "n8n-nodes-base.stickyNote", 1, [-40, -300], {
  "content": "## Prototype – qualification des demandes d'admission\nGemini attribue une priorité, suggère une école (liste fictive) et rédige un brouillon dans la langue du parent.\n**Contrôle du JSON** : toute sortie invalide (JSON illisible, école inventée, tarif, texte entre crochets, longueur) part en **circuit manuel** au lieu d'être utilisée.\nDonnées 100 % fictives. HubSpot et l'envoi réel d'emails sont volontairement simulés.",
  "height": 220, "width": 620})
nodes.append(sticky)
C = lambda *targets: {"main": [[{"node": t, "type": "main", "index": 0} for t in out] for out in targets]}
connections = {
 "Formulaire d'admission": C(["Préparer la demande"]),
 "Tester avec 10 demandes": C(["10 demandes fictives"]),
 "10 demandes fictives": C(["Préparer la demande"]),
 "Préparer la demande": C(["Gemini – qualification"]),
 "Gemini – qualification": C(["Contrôle du JSON"], ["Circuit manuel"]),
 "Contrôle du JSON": C(["JSON valide ?"]),
 "JSON valide ?": C(["Fiche équipe admissions"], ["Circuit manuel"]),
}
wf = {"name": "M Education – Qualification des demandes d'admission (prototype)", "nodes": nodes,
      "connections": connections, "active": False, "settings": {"executionOrder": "v1"}, "pinData": {}}
(root / 'workflow_n8n.json').write_text(json.dumps(wf, ensure_ascii=False, indent=2))
print(len(nodes), 'nodes written')
