# Farmap Astryx

Carte interactive des zones de farm du serveur Hytale **Astryx World**.
Site 100 % statique (HTML/CSS/JS, aucune base de données) prévu pour GitHub Pages.

## Ajouter un spot de farm

Tout se passe dans **`data/farms.js`** :

```js
window.FARMS = [
  { item: "Ore_Iron", zone: "ironjaw-pass", x: 985, y: 330, note: "Filons le long de la falaise nord." },
  { item: "Ingredient_Hide_Light", zone: "golden-valley", note: "Sangliers près de Riverbend." },
];
```

- `item` : id de l'item. Onglet **Catalogue** du site pour le trouver.
- `zone` : id de la zone (`golden-valley`, `windy-hills`, `greenwood`, `willow-island`,
  `lumina-grove`, `foggy-bottom`, `gravehollow`, `ironjaw-pass`, `stone-wasteland`,
  `arenor`, `arenor-fields`, `fire-island`).
- `x`, `y` : optionnels. Sans eux, l'épingle est posée au centre de la zone.
- `note` : votre description.

### Mode édition

Ouvrez `index.html?edit` : un clic sur la carte génère et copie la ligne complète
(coordonnées + zone détectée) à coller dans `farms.js`. Dans le catalogue, un clic copie
l'id de l'item. Le même mode permet de tracer un contour de zone (`poly` dans `data/zones.js`).

## Tester en local

Les fichiers peuvent s'ouvrir directement (`index.html`), mais un petit serveur est plus fiable :

```powershell
python -m http.server 8765
```

puis http://localhost:8765 (ou http://localhost:8765/?edit).

## Mettre en ligne (GitHub Pages)

1. Créez un dépôt GitHub et poussez ce dossier.
2. Settings → Pages → Source : *Deploy from a branch* → `main` / `(root)`.
3. Le site est publié sur `https://<pseudo>.github.io/<depot>/`.

Chaque `git push` met le site à jour.

## Fichiers

| Fichier | Rôle |
|---|---|
| `data/farms.js` | **vos spots de farm** (à remplir) |
| `data/zones.js` | zones, niveaux, couleurs, contours sur la carte |
| `data/items-overrides.js` | renommer un item / ajouter un item custom |
| `data/items.js` | catalogue généré (ne pas éditer) |
| `assets/map.webp` | la carte (assemblée depuis vos captures) |
| `assets/items/` | icônes des items |
| `tools/build_items.py` | régénère le catalogue depuis le client Hytale |

## Régénérer le catalogue

```powershell
python tools/build_items.py
```

Le script lit `Assets.zip` du client Hytale (items vanilla + noms FR officiels) et les logs/cache
du client (icônes custom envoyées par le serveur Astryx). Relancez-le après une session de jeu
pour récupérer les nouvelles icônes Astryx. Chemins configurables en haut du script.

## Licence

Le code de ce projet (HTML, CSS, JavaScript, scripts Python) est sous licence [MIT](LICENSE).

Les icônes, images, noms d'items et autres assets issus de Hytale ou du serveur Astryx World
(notamment `assets/items/` et `data/items.js`) restent la propriété de leurs auteurs respectifs
(Hypixel Studios, Astryx World) et **ne sont pas couverts par la licence MIT**. Ce projet est
une carte communautaire non officielle, sans lien avec Hypixel Studios ni avec Astryx World.
