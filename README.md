<p align="center">
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/latest"><picture><source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/MattDevBzh/BasketDesktop/main/docs/visuels/basketdesktop-fixe.webp"><img src="./docs/visuels/basketdesktop.webp" width="100%" alt="BasketDesktop · Un jeu de basket sur le bureau, pour Windows et macOS. Télécharger la dernière version."></picture></a>
</p>

<p align="center">
  <strong>Un tir à trois points entre deux compilations ?</strong><br>
  Le ballon rebondit par-dessus vos fenêtres. Attrapez-le, visez le panier et relâchez en plein geste.
</p>

<p align="center">
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-Windows-x64-v0.4.2.zip"><img src="./docs/visuels/windows.svg" width="220" alt="Télécharger pour Windows x64"></a>
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-macOS-arm64-v0.4.2.zip"><img src="./docs/visuels/mac-arm.svg" width="220" alt="Télécharger pour Mac Apple Silicon"></a>
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-macOS-x64-v0.4.2.zip"><img src="./docs/visuels/mac-intel.svg" width="220" alt="Télécharger pour Mac Intel"></a>
</p>

<p align="center">
  <a href="https://mattdevbzh.github.io/BasketDesktop/#demo"><strong>Essayer un tir dans le navigateur</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/tag/v0.4.2"><b>Version 0.4.2</b></a> &nbsp;·&nbsp;
  <a href="#installation">Installation</a> &nbsp;·&nbsp;
  <a href="#commandes">Commandes</a> &nbsp;·&nbsp;
  <a href="https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/SHA256SUMS.txt">Empreintes SHA-256</a>
</p>

<picture><source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/MattDevBzh/BasketDesktop/main/docs/visuels/tir-fixe.webp"><img src="./docs/visuels/tir.webp" width="100%" alt="Un tir à trois points au-dessus d’une fenêtre de terminal sur un bureau illustré. Des étoiles suivent le ballon jusqu’au panier."></picture>

## Installation

**Windows** · [Téléchargez le ZIP x64](https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-Windows-x64-v0.4.2.zip), faites un clic droit et choisissez **Extraire tout**. Ouvrez ensuite `BasketDesktop.exe` dans le dossier extrait. Gardez les fichiers ensemble.

**macOS 13 ou plus récent** · Dans le menu Pomme, ouvrez **À propos de ce Mac**. Choisissez [Apple Silicon](https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-macOS-arm64-v0.4.2.zip) si vous voyez une puce Apple M1 ou plus récente, ou [Intel](https://github.com/MattDevBzh/BasketDesktop/releases/download/v0.4.2/BasketDesktop-macOS-x64-v0.4.2.zip) si votre Mac indique un processeur Intel. Décompressez le ZIP et glissez `BasketDesktop.app` dans **Applications**.

> Les versions Windows ne sont pas signées. Les versions Mac ont une signature locale et ne sont pas notariées par Apple. Votre système peut afficher un avertissement au premier lancement.

Le jeu fonctionne **hors ligne**, sans compte. Le score et les réglages restent sur votre ordinateur.

## Commandes

| Pour… | Faites ce geste |
| --- | --- |
| Tenter un tir | Attrapez le ballon et relâchez-le en mouvement. Une pause avant de lâcher le fait tomber. |
| Changer de terrain | Faites glisser le panier. Un clic droit permet de le retourner, de le masquer ou de choisir vos écrans. |
| Provoquer un rebond imprévisible | Double-cliquez sur le ballon. À vous de le rattraper. |
| Faire une pause ou quitter | Faites un clic droit sur le ballon, le panier ou l’icône du jeu. |

**Deux points de près, trois de loin.** Pour décrocher le troisième point, lâchez le ballon à une distance du panier d’au moins 40 % de la largeur de votre écran de départ.

<details>
<summary><strong>✦ Le geste secret qui fait apparaître les étoiles</strong></summary>

Gardez le clic enfoncé sur le ballon et dessinez cette séquence avec la souris.

<p align="center"><kbd>↑</kbd> <kbd>↑</kbd> &nbsp; <kbd>↓</kbd> <kbd>↓</kbd> &nbsp; <kbd>←</kbd> <kbd>→</kbd> &nbsp; <kbd>←</kbd> <kbd>→</kbd></p>

Faites environ 30 pixels par mouvement, avec une pause de 0,2 seconde entre les gestes. Relâchez. Le ballon laisse une traînée d’étoiles jusqu’à la fermeture du jeu.

</details>

<details>
<summary><strong>Raccourcis clavier</strong></summary>

| Action | Windows | Mac |
| --- | --- | --- |
| Masquer ou afficher le jeu | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>B</kbd> | <kbd>⌘</kbd> + <kbd>⌥</kbd> + <kbd>B</kbd> |
| Rappeler le ballon | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>R</kbd> | <kbd>⌘</kbd> + <kbd>⌥</kbd> + <kbd>R</kbd> |

</details>

## Dans les coulisses

[Le moteur physique](src/physics.mjs) calcule les trajectoires et les rebonds **240 fois par seconde**. [Le rendu](src/draw.mjs) dessine le ballon derrière la partie avant du filet. [La fenêtre transparente](src/main.cjs) laisse passer les clics vers vos applications en dehors du ballon et du panier.

<details>
<summary><strong>Lancer le projet et les tests avec Node.js 24</strong></summary>

```sh
git clone https://github.com/MattDevBzh/BasketDesktop.git
cd BasketDesktop
npm ci
npm test
npx install-electron
npm start
```

Pour créer une version portable, lancez `npm run package:win` sous Windows ou `npm run package:mac` sur Mac. Les applications sont créées dans `dist/`.

[Procédure de vérification](VALIDATION.md) · [Construction Windows et macOS](.github/workflows/build.yml) · [Historique des versions](CHANGELOG.md)

</details>

<sub>Les sources sont consultables publiquement. Aucune licence de redistribution du jeu n’est accordée. Electron et ses composants conservent leurs licences respectives.</sub>
