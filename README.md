# GameScope

Analyse interactive de l’industrie mondiale du jeu vidéo. Cinq pages HTML en français, neuf graphiques D3 v7 en SVG et un accueil animé. Les données, polices et bibliothèques d’exécution sont locales.

## Lancement

À la racine du dossier, avec Python 3 installé, lancer

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Ouvrir [GameScope en local](http://127.0.0.1:8765/). Utiliser Ctrl+C pour arrêter le serveur. Les modules ES et les chargements JSON nécessitent HTTP. Aucune compilation, clé d’API ou installation npm n’est nécessaire pour consulter le site.

## Parcours

L’accueil affiche les ventes cumulées par année de sortie, les chiffres du sous-ensemble exploitable et quatre aperçus calculés sur les données. Sur les pages d’analyse, les filtres sont cumulatifs. Réinitialiser restaure la vue initiale. Les boutons SVG téléchargent le graphique courant avec ses styles. Les filtres et légendes HTML restent sur la page. Le thème est mémorisé dans le navigateur. Les animations tiennent compte de la préférence de réduction des mouvements.

1. **Comment la domination des plateformes de jeux vidéo a-t-elle évolué au fil des décennies ?** Sur `platforms.html`, les courbes comparent les cinq ou dix premières plateformes de la période en millions ou en parts annuelles. Le mode Personnalisé ouvre le choix des plateformes. La légende permet de masquer ou de réafficher chaque série. Survoler le tracé pour comparer les valeurs d’une année, cliquer pour la choisir. Utiliser les poignées de la frise, les boutons de zoom ou les filtres pour cadrer la période. La lecture révèle progressivement les courbes et actualise le repère annuel, les indicateurs et le classement. Les commandes de pause, de retour au début, de vitesse et d’année pilotent les deux graphiques. « Voir toutes les années » réaffiche les courbes entières sans changer la période.
2. **Comment les préférences en matière de genres de jeux vidéo varient-elles entre l’Amérique du Nord, les régions PAL et le Japon ?** Sur `regions.html`, comparer la matrice, le planisphère et les barres groupées. Filtrer par plateforme et période, limiter les colonnes de la matrice ou modifier leur mesure commune. Cliquer sur une cellule pour sélectionner un genre et un marché, sur un nom pour suivre le genre seul, ou sur une case de marché sous la carte. Utiliser les boutons de zoom de la carte, le glisser ou le pincement. Cliquer sur l’océan pour effacer la sélection géographique. Le défilement des genres démarre avec Lecture, parcourt le tri courant et boucle. Les commandes permettent de faire une pause, de revenir au début, de choisir un genre et de régler la vitesse. Ajouter ou retirer des genres dans le panneau des barres pour une comparaison manuelle.
3. **Dans quelle mesure les ventes mondiales de jeux vidéo sont-elles concentrées entre les principaux éditeurs et développeurs ?** Sur `publishers.html`, rechercher une entreprise, changer de rôle, de genre, de période et de plateforme. Parcourir la carte proportionnelle jusqu’à la plateforme puis remonter par le fil de navigation. Le diagramme de Pareto permet de sélectionner un rang et de régler le seuil cumulé. Les 30 premiers sont affichés par défaut. La plage s’étend pour inclure une sélection plus lointaine.
4. **Dans quelle mesure les notes des critiques permettent-elles de prédire les ventes mondiales d’un jeu vidéo ?** Sur `ratings.html`, rechercher un titre ou filtrer par année, plateforme, genre et éditeur. Cliquer sur un point, ajuster l’opacité, la régression, les valeurs atypiques et l’échelle. Zoomer à la molette, déplacer ou passer en mode sélection rectangulaire. Les boîtes et les mesures suivent la sélection. Cliquer sur une boîte isole sa tranche. Effacer la sélection restaure les fiches filtrées.

Les survols et la prise de focus donnent les valeurs détaillées. Les touches Entrée et Espace activent les marques accessibles au clavier. Sur les graphiques denses, les premières marques entrent dans le parcours de tabulation. Utiliser les filtres et la recherche pour atteindre les autres.

## Données et limites

La source de calcul est exclusivement `data/raw/videogames.csv`, fourni dans le dossier. La structure correspond à [Video Game Sales 2024](https://www.kaggle.com/datasets/asaniczka/video-game-sales-2024). L’origine exacte de cette copie et les droits de redistribution restent à confirmer avant tout partage public. La [méthodologie VGChartz](https://www.vgchartz.com/methodology.php) précise le changement de collecte après 2018.

Sur 64 016 fiches, 18 832 ont une date et des ventes mondiales, couvrant 12 935 titres et 39 plateformes de 1977 à 2020. Les volumes sont en millions d’unités cumulées, classées par année de sortie. Une fiche n’est pas nécessairement un titre unique. Couverture partielle, doublons possibles, forte absence de notes et frontières PAL indéterminées limitent toute généralisation.

La carte applique les valeurs régionales à des périmètres indicatifs pour l’Amérique du Nord et les régions PAL. Seul le Japon est directement identifié. Un survol ou un clic sur un pays coloré concerne tout son marché. Voir la [liste des pays](docs/region-coverage.md) et la [méthode géographique](docs/methodology.md#carte-et-défilement-des-genres).

## Régénérer les fichiers dérivés

Python 3.11 ou ultérieur recommandé. Depuis PowerShell à la racine

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/preprocessing.py
```

Cette commande recrée les sorties, le diagnostic et les références numériques. Le script vérifie les dimensions de cette édition et interrompt le traitement si elles changent. Il faut réexaminer le schéma avant d’utiliser une nouvelle édition.

| Emplacement | Contenu |
|---|---|
| `*.html`, `logo.svg`, `css/main.css` | Pages, identité et styles adaptatifs |
| `js/main.js`, `js/ui.js` | Navigation, état partagé, contrôles, interactions, export et animations |
| `js/statistics.js`, `js/pages/` | Statistiques et modules D3 par question |
| `js/charts/choropleth.js`, `js/charts/region-mapping.js` | Carte et correspondances ISO de Q2 |
| `js/components/genre-race.js`, `css/regions.css` | Commandes synchronisées et disposition de Q2 |
| `data/geo/` | Fond de carte local [World Atlas](https://github.com/topojson/world-atlas), issu de Natural Earth, et licence |
| `vendor/` | D3, Inter, Space Grotesk et licences |
| `data/processed/` | clean.csv complet, games.json filtré, annual.csv agrégé, coverage.json |
| `scripts/preprocessing.py` | Exploration, préparation et calculs indépendants avec Pandas, NumPy et SciPy |
| `tests/` | Références, scénarios Playwright et captures |

## Calculs

Les parts valent 100 × volume / total connu du groupe. CR5 et CR10 somment les premières parts classées. HHI = Σ(part en %)². Pearson normalise la covariance par le produit des écarts-types. Spearman applique Pearson aux rangs moyens. La pente vaut covariance(note, ventes) / variance(note), avec une constante passant par les moyennes. R² = r² en ajustement simple. MAE = moyenne des erreurs absolues. R² test = 1 − somme des erreurs quadratiques / somme des écarts quadratiques à la moyenne du test. L’écart interquartile vaut Q3 − Q1.

Lire le [diagnostic chiffré](docs/data-analysis.md), le [dictionnaire](docs/data-dictionary.md), la [méthodologie](docs/methodology.md) et les [résultats des tests](docs/testing.md).

## Vérification locale

Pour rejouer les tests, utiliser Node.js 22, npm et Microsoft Edge installé. Laisser le serveur local actif et exécuter dans un second terminal

```powershell
npm.cmd install --ignore-scripts --no-audit --no-fund
node tests/check.cjs
node tests/platforms.cjs
node tests/regions.cjs
node tests/edges.cjs
node tests/review.cjs
```

Les captures sont régénérées dans `tests/screens/`. Le site reste indépendant des outils de test et du répertoire node_modules.
