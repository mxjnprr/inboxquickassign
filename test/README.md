# Banc de test

Reproduit la logique d'affectation d'Inbox 1.130 (`assignLine`, `assignDialog`, `runAssign`, `dialog()`) et vérifie le module.

1. Copier la feuille de style d'Inbox à côté du banc (non versionnée), depuis une installation d'Inbox :
   `cp <htdocs>/custom/inbox/css/inbox.css test/inbox.css`
2. Lancer, depuis la racine du module :
   `node test/run_bench.cjs "$PWD/test" test`
   Il faut Google Chrome (`/usr/bin/google-chrome`, ou un autre chemin dans la variable `CHROME_PATH`) et `puppeteer-core` (`npm install puppeteer-core`, ou son chemin dans la variable `PUPPETEER_CORE`).

Les modes `shot0` et `shot1`, suivis d'un chemin d'image en troisième argument, font une capture avant et après affectation.

Après une mise à jour d'Inbox, comparer `assignLine` et `assignDialog` de `js/inbox-mail.js` avec le banc : si les classes ou la fenêtre ont changé, mettre à jour le banc et le module.
