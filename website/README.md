# Vitrine BasketDesktop

Le [site public](https://mattdevbzh.github.io/BasketDesktop/) réutilise le moteur physique, le rendu et les visuels du jeu. Un clic, un toucher ou la touche Entrée sur le ballon déclenche un tir guidé. Le glisser-lancer utilise la vitesse du geste. Le score reste dans la page.

## Préparer le site

Utiliser Node.js 24 et `cwebp` (paquet WebP). Depuis la racine du dépôt, lancer les commandes suivantes.

```sh
npm test
node scripts/build-site.mjs
```

Le générateur lit la dernière version publique stable via l’API GitHub. On peut aussi lui passer le chemin d’une réponse JSON locale de cette API. Il vérifie les trois ZIP et le fichier d’empreintes avant de générer les liens. Les archives restent sur GitHub Releases. Le dossier `dist/site` contient les fichiers statiques à servir en HTTP.

## Publier

Le workflow [BasketDesktop Pages](../.github/workflows/pages.yml) s’exécute après une modification des fichiers du site sur `main`, après la publication d’une release ou sur déclenchement manuel depuis `main`. Il ne publie aucune version du jeu. En cas de version incomplète, le site déjà en ligne reste en place.

Vérifier sur ordinateur et téléphone le tir, la remise à zéro, l’aperçu animé, le guide et les trois téléchargements. Sans JavaScript, les illustrations, les commandes et les liens de téléchargement restent disponibles.

Les polices Anton, DM Sans et Caveat sont servies localement. Leurs licences SIL Open Font License sont incluses dans `fonts/`.
