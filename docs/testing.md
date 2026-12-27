# Vérifications locales

Dernière exécution sous Windows avec Node.js 22.16, Microsoft Edge sans interface graphique via Playwright Core et le serveur Python lié à 127.0.0.1:8765. Les commandes de reproduction figurent dans le [README](../README.md).

## Données

Le programme Python a relu les 64 016 lignes et 14 colonnes, validé la conversion des dates et des mesures, vérifié les effectifs, l’absence de doublons intégraux, la conservation du total annuel et les sommes des parts. Le [diagnostic](data-analysis.md) donne les écarts régionaux, les valeurs atypiques et les absences. Le CSV brut a servi uniquement en lecture.

Le scénario `tests/check.cjs` a comparé les calculs JavaScript aux [références Python](../tests/reference.json) avec une tolérance absolue de 10⁻⁷. Les comparaisons ont réussi pour les parts par plateforme et par genre dans chaque région, les deux séries de CR5, CR10 et HHI, les effectifs, les six triplets de quartiles, les corrélations, la droite et les mesures de validation.

| Mesure | Résultat du contrôle |
|---|---|
| Pearson et Spearman | 0,281253 et 0,338157 |
| Pente et constante en millions | 0,275245 et −1,216994 |
| R² en ajustement | 0,079103 |
| Apprentissage 1989–2011, test 2012–2020 | 3 568 et 542 fiches après exclusion des titres communs |
| MAE du modèle et de la référence | 1,056330 M et 1,043660 M |
| R² hors échantillon | 0,013739 |
| HHI des éditeurs et des studios | 441,32 et 77,45 |

## Interface

Les suites générales ont terminé avec un code de sortie nul. Aucun message d’erreur en console ni aucune exception de page lors des derniers scénarios. Aucune ressource HTTP en erreur dans la première suite.

- `tests/check.cjs` utilise le mode de réduction des mouvements. Chargement des cinq pages, présence des graphiques SVG, persistance du thème, contrôles du classement, choix de décennie et de mesure, filtre de plateforme, matrice, tri, choix de zone, exploration des entreprises, recherche, échelle logarithmique, points atypiques, sélection rectangulaire, recherche vide, réinitialisation et export des graphiques principaux avec vérification de styles intégrés. La sélection rectangulaire a ramené le calcul de 4 123 à 3 243 fiches.
- `tests/edges.cjs` active les animations. Navigation entre les pages, changement de thème, info-bulles au clavier, changement de vitesse et de disposition en lecture, redimensionnement, année unique, période vide, déplacement de la poignée temporelle, filtres rapides, activation d’une cellule au clavier, trois niveaux de détail, seuil de Pareto, zoom à la molette, combinaison éditeur / genre / plateforme / titre, observation unique et retour à la base complète. Contrôle des constantes, d’une série vide et des studios absents. Les exports secondaires ont été analysés comme XML.
- La vérification a conduit à corriger le retour à la ligne du point d’interrogation, à renforcer le test de sélection, à limiter le coût de copie des styles SVG, à rendre les premiers rangs du Pareto lisibles et à corriger un conflit de portée dans le repère annuel du classement.

## Contrôles spécifiques aux courbes de Q1

Le scénario `node tests/platforms.cjs` lit directement `data/processed/annual.csv`, produit par Pandas. Il compare les valeurs des points D3 aux volumes et aux parts recalculées à partir du CSV. Les cinq premières courbes comportent 61 points et les dix premières 116 sur cette édition. Le scénario contrôle les années du repère et du classement, la progression du tracé, les rangs, les volumes, les quatre indicateurs, la pause, le retour au début et le zoom.

Le test distingue l’absence de fiche PS2 en 2019 du zéro WiiU en 2020. Il vérifie aussi la rupture de ligne, le survol comparatif, l’atténuation des autres courbes, les boutons de légende et la sélection personnalisée sur mobile. La [capture de la vue principale](../tests/screens/platforms-panel.png) montre les commandes communes.

## Carte et comparaisons régionales de Q2

Le scénario `node tests/regions.cjs` a terminé sans erreur dans Edge. La vérification indépendante additionne les volumes des fiches de `games.json` pour chaque couple genre et marché, puis compare les résultats aux cellules des graphiques. Elle contrôle le total de 100 % pour chaque marché à dénominateur positif. La vérification a porté sur toute la base puis sur les sorties PS3 de 2008 à 2013. Le nombre d’entités géographiques n’intervient dans aucune somme.

- Sur 241 géométries, 47 portent les valeurs des trois marchés. Les 46 codes ISO attribués sont distincts, avec deux géométries pour AUS. Les 189 autres codes et les cinq entités sans identifiant restent gris. Le test compare les couleurs à celles des cases de marché dans les deux modes et après changement de genre pendant la lecture. Il vérifie aussi le survol et le clic sur les États-Unis et l’Australie, la sélection clavier du Japon et le message d’indisponibilité du Brésil.
- Contrôle des deux mesures, du choix des genres et des marchés, du survol, du focus clavier, du retour au monde, du déplacement et de la sélection par l’océan. L’export SVG en thème clair est analysé comme XML avec contrôle du titre, de la présence des géométries, des couleurs et des 21 arrêts de dégradé.
- Contrôle de l’arrêt initial, des commandes manuelles, du changement de vitesse, de la pause, du retour au début, du passage du dernier genre au premier et de la stabilité de l’échelle pendant la lecture.
- Le test distingue la valeur japonaise absente du genre Éducation du zéro publié pour Simulation sur X360 en 2010. Il vérifie une sélection vide puis la réinitialisation. Une émulation tactile à 390 × 844 a activé un marché puis une cellule. Le pincement sur appareil physique reste à vérifier.

Les scénarios généraux `check.cjs` et `edges.cjs` ont aussi été exécutés. Seules les captures de la page Régions ont été actualisées. La matrice et la carte sont côte à côte aux trois largeurs de bureau et empilées à 768 et 390 pixels. Les barres occupent toute la largeur sur la ligne suivante.

## Inspection visuelle

25 captures de pages entières avec des fenêtres de 1 920 × 1 080, 1 366 × 768, 1 024 × 768, 768 × 1 024 et 390 × 844 pixels CSS. Aucun dépassement horizontal du document détecté sur ces dimensions. Les planches ci-dessous sont générées par `tests/review.cjs` et les fichiers individuels se trouvent dans le même dossier.

[Accueil](../tests/screens/index-review.png) · [Plateformes](../tests/screens/platforms-review.png) · [Régions](../tests/screens/regions-review.png) · [Éditeurs](../tests/screens/publishers-review.png) · [Notes](../tests/screens/ratings-review.png)

Les contrôles portent sur des parcours représentatifs. La parité visuelle des neuf fichiers exportés dans des logiciels tiers, toutes les permutations de filtres, les lecteurs d’écran, les autres moteurs de navigateur et la cadence sur le matériel universitaire précis restent à vérifier. Les miniatures et captures documentent l’interface. Les graphiques du site sont générés en SVG à partir des données.
