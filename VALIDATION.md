# Vérifier BasketDesktop

Le fichier [build.yml](.github/workflows/build.yml) décrit les contrôles exécutés sur Windows x64, Mac Apple Silicon et Mac Intel. Les résultats se trouvent dans [GitHub Actions](https://github.com/MattDevBzh/BasketDesktop/actions).

## Tests du jeu

Avec Node.js 24, exécuter `npm ci --ignore-scripts` puis `npm test`. Les tests couvrent les rebonds, les tirs, les écrans, la détection du geste secret et la disparition des étoiles.

## Application distribuée

Sur la plateforme cible, depuis la racine du dépôt, ces commandes créent l’application puis l’archive ZIP.

```sh
node scripts/package.cjs
node scripts/archive.mjs
```

Le contrôle extrait le ZIP dans un dossier temporaire, compare les fichiers du jeu avec ceux du dépôt et lance l’application en mode test. Le rendu doit produire une première image. Sur Mac, il vérifie aussi l’architecture, la signature locale et les droits des composants Electron, puis ouvre l’application avec LaunchServices.

Un tag de version crée un brouillon de publication si les trois plateformes ont réussi. Vérifier les fichiers, leurs empreintes et les liens de téléchargement avant de le publier.

## À essayer sur le bureau

1. Attraper le ballon et le relâcher pendant un mouvement, puis après un temps d’arrêt.
2. Marquer de près et de loin. Vérifier le score et le retour du ballon.
3. Déplacer le panier et le retourner. Le masquer et vérifier que le ballon traverse son ancien emplacement.
4. Cliquer et faire défiler les fenêtres derrière le jeu.
5. Brancher un second écran, essayer des densités différentes et vérifier le déplacement entre écrans.
6. Fermer puis relancer le jeu. Le score reste enregistré et le mode étoiles se désactive.

Les bureaux sécurisés, certains modes plein écran et les raccourcis déjà pris par une autre application peuvent limiter la superposition ou les commandes.
