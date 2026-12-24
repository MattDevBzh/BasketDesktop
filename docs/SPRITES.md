# Visuels v0.3.0

Sprites originaux générés avec imagegen pour ce projet le 30 septembre 2026.
Prompts exacts conservés dans `sprite-prompts.json`. Aucun logo de marque.
Les PNG RGBA sont embarqués dans l’application et ne sont pas téléchargés au lancement.

- `ball.png` : 1254 × 1254, recadrage des marges transparentes lors du dessin ; rotation Canvas.
- `hoop.png` : 1254 × 1254, centre de l’anneau à (894, 657), largeur de l’anneau 553 px.
- Échelle écran : 156 / 553, miroir horizontal autour du centre de l’anneau.
- Polygones de capture et marges d’écran suivent cette géométrie dans `physics.mjs`.
- La planche reste derrière le ballon ; la moitié avant de l’anneau et le bas du
  filet sont redessinés au premier plan. La vue 3/4 ne modifie pas la physique 2D.
