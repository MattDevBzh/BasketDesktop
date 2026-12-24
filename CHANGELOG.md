# Historique des versions

## 0.4.2 — 2026-12-24

- Réunit les sources et les téléchargements Windows, Mac Apple Silicon et Mac Intel dans un seul dépôt.
- Met à jour Electron vers 44.13.3 et les outils de création des archives.
- Contrôle le contenu de chaque ZIP et le démarrage du jeu après extraction.
- Conserve les règles, les graphismes et les commandes de la version 0.4.1.

## 0.4.1 — 2026-10-03

- Corrige le plantage macOS au chargement d’Electron (`different Team IDs`) avec les signatures ad-hoc.
- Ajoute les droits JIT et de chargement des bibliothèques à l’application et à ses helpers, en conservant Hardened Runtime.
- Correctif de distribution macOS ; la version Windows 0.4.0 reste inchangée.

## 0.4.0 — 2026-09-30

- Mode étoiles secret : tenir le ballon, haut, pause, haut, pause, bas, pause, bas, pause, gauche, pause, droite, pause, gauche, pause, droite, puis relâcher.
- Chaque mouvement doit parcourir environ 30 pixels logiques, avec une pause d’au moins 0,16 seconde.
- Traînée d’étoiles et de paillettes : durée de vie de chaque particule de 0,5 seconde.
- Mode conservé après un panier, un nouveau ballon, un changement d’écran ou le masquage du panier ; réinitialisé uniquement à la fermeture de l’application.
- 38 tests automatisés de physique, reconnaissance gestuelle et durée des particules.

## 0.3.0 — 2026-09-30

- Ballon : véritable sprite texturé, rotation liée au mouvement et aux rebonds.
- Panier : nouveau sprite avec planche en verre, anneau et filet, vue en trois quarts.
- Menu « Orientation du panier » : droite ou gauche (miroir), mémorisée.
- Double-clic sur le ballon : impulsion aléatoire de 2 400 à 3 400 DIP/s.
- Version visible dans le menu ; tags et releases automatisées Windows/macOS.
- Page de téléchargement avec instructions et historique des nouveautés.
- 27 tests de physique, contrôle du rendu et des interactions dans Electron Linux.

## 0.2.0 — 2026-09-30

- Ballon agrandi de 75 %, anneau adapté et premier redesign Canvas.
- Mode ballon seul ; masquage du panier avec suppression des collisions et zones de clic.
- Même menu contextuel sur le panier et le ballon ; aucune surbrillance du ballon.
- 23 tests de physique et validation du menu natif.

## 0.1.0 — 2026-09-30

- Fenêtres transparentes au-dessus des applications Windows/macOS.
- Lancer à la souris, inertie, gravité, rebonds et passage entre écrans.
- Panier déplaçable, réglages des écrans et de la gravité.
- 2 ou 3 points selon la distance ; effets de score et réapparition du ballon.
- ZIP Windows portable et scripts de build Windows/macOS.
