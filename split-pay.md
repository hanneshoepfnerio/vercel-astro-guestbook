# Splitpay UI

## Context
Bitte erstelle mir eine App, die so ähnlich funktioniert wie Splitwise, wo User Ausgaben eintragen können und diese werden miteinander verrechnet.

Wichtig ist das Feature, dass, wenn es mehrere Leute gibt, Schulden so verrechnet werden, dass es die wenigste Anzahl von Überweisungen gibt. Personen A, Person B einen kleinen Betrag geben und Person C einen kleinen Betrag geben. Sondern dass alles, was untereinander vereinfacht werden kann, so ausgerechnet wird, dass man nur noch möglichst wenig Personen einen Betrag geben kann.

Die Integration oder das Daten-Backend soll in Notion verfolgen, so dass man die ganzen Einträge auch in Notion editieren kann. Lediglich eine Seite, die ein UI ist, wo man einfach eine Ausgabe eintickern kann mit einem kurzen Beschreibungstext, damit das nicht in Notion passiert. 

Weiterhin wäre wahrscheinlich auch noch ein Feature gut, dass man Aufgaben teilen kann auf verschiedene Leute. Der Default ist es, wird durch alle geteilt, aber dass man auch Ausgaben hinzufügen kann, die nur mit mir und einer anderen Person geteilt werden, oder einen Dropdown, einfach, wo man die auswählen kann. Es wäre noch gut, dass man auch Einnahmen hinzufügen kann, und die werden auf alle aufgeteilt. 

## Tech
Die Technologie soll eigentlich genauso sein wie in diesem Dummy, den du in diesem Projekt vorfindest, und darauf basierend erweitert werden. Mit Astro und Svelte bevorzugt soll einfach die UI-Eingabe. Vielleicht braucht man aber auch kein Svelte, und es reicht Astro und ein bisschen VanillaJS. Das überlasse ich dir zum Überprüfen.

Dann wird das Ganze auf Vercel gehostet, mit serverless Functions an die Notion API eingebunden.

