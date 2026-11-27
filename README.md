# InboxQuickAssign : affectation en un clic dans Inbox

Ce module complète le module Inbox de Thersane. Sur la ligne « Affecté à » d'un mail ouvert, il ajoute une pastille pour chaque personne qui a accès à la boîte (sauf soi, puisque « M'affecter » existe déjà). Un clic sur une pastille affecte la personne, un second clic la retire.

- Pastille grise : la personne n'est pas affectée. Pastille en couleur d'accent : elle l'est.
- Le toast « Annuler » d'Inbox, la mise à jour de la liste et le journal fonctionnent comme avec « Modifier ».
- Au clavier : Tab jusqu'à la pastille, puis Espace ou Entrée. Le focus reste sur la pastille après l'affectation.
- Huit pastilles au plus. Au-delà, les autres personnes restent accessibles par « Modifier ».

## Fonctionnement

Le module se branche par les `module_parts` `inboxjs` et `inboxcss`, documentés par Inbox dans `doc/dev/extend-application.md`. Il ne modifie aucun fichier d'Inbox et résiste donc à ses mises à jour.

Inbox ne publie pas sa fonction d'affectation. Un clic sur une pastille ouvre donc la fenêtre « Modifier » d'Inbox de façon invisible, y coche ou décoche la personne, puis la referme. Tout le reste est fait par Inbox lui-même : droits, affichage immédiat, retour arrière si le serveur refuse, conversations repliées.

Si une version future d'Inbox modifie cette fenêtre, elle s'affiche normalement au lieu de rester cachée, et la pastille revient à son état précédent. Si le mail n'est pas dans la liste (cas où « Modifier » ne fait rien non plus), un toast invite à utiliser « Modifier ».

## Installation

1. Copier le dossier dans `htdocs/custom/inboxquickassign`.
2. Activer « InboxQuickAssign » dans Configuration > Modules. Le module dépend d'Inbox.
3. Recharger la page d'Inbox.

Pour revenir en arrière, désactiver le module. Il ne crée ni table, ni constante métier, ni droit.

## Test

Le banc de test hors ligne se trouve dans `test/` (voir `test/README.md`) et tourne avec Chrome headless et puppeteer-core. Il reproduit la logique d'affectation d'Inbox 1.130 : `assignLine`, `assignDialog`, `runAssign` et `dialog()`. Il vérifie 12 cas : affectation, retrait, deux clics rapprochés, focus, fenêtre jamais visible ni restée ouverte, « M'affecter » intact, repli.

## Licence

GPL v3 ou ultérieure, voir `LICENSE`. Ce module est indépendant de l'éditeur d'Inbox.
