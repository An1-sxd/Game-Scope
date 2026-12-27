# Méthodologie statistique

## Périmètre

Le fichier source est `data/raw/videogames.csv`. Son schéma, son effectif et ses valeurs correspondent au [catalogue diffusé sur Kaggle](https://www.kaggle.com/datasets/asaniczka/video-game-sales-2024) et à cette [description de l’extraction](https://github.com/Laetitia-Deken/Video_Games_Analysis). Cette correspondance ne certifie ni la version exacte ni les droits de redistribution. Aucune donnée en ligne n’est fusionnée.

La [base VGChartz](https://www.vgchartz.com/gamedb/) distingue les ventes PAL. PAL désigne ici un marché commercial. Les normes de télévision historiques ne permettent pas d’en déduire les frontières. Le CSV ne fournit ni pays ni frontières géographiques exhaustives. La [méthode VGChartz](https://www.vgchartz.com/methodology.php) signale la fin des estimations de ventes de logiciels fin 2018. Les chiffres officiels ultérieurs peuvent aussi porter sur les expéditions. Les 35 fiches de 2019 et 28 de 2020 sont trop rares pour interpréter le recul comme une tendance générale.

Les colonnes de ventes expriment des millions d’exemplaires. Une valeur de 0,01 représente environ 10 000 unités. Les zéros peuvent refléter un arrondi. Un blanc reste inconnu. La note observée, sur dix, reste dans l’unité du fichier. Les années regroupent les jeux par date de sortie. Les totaux ne décrivent pas le calendrier des achats.

Le script valide les types et les distributions avant de sélectionner les observations. Le CSV nettoyé garde toutes les lignes et retire les champs inutiles à l’analyse. Le JSON conserve seulement les fiches datées avec volume mondial connu. Le fichier annuel agrège les ventes par année de sortie et plateforme pour contrôle. Les parts, rangs et classes dépendant des filtres sont calculés dans le navigateur.

## Plateformes

Pour chaque année de sortie et chaque plateforme, on additionne les ventes mondiales des fiches retenues. La part annuelle vaut 100 × volume de la plateforme / volume total filtré de la même année. Les parts de période et de décennie sont des ratios des sommes. Le filtre Plateforme limite aussi le dénominateur, avec une part de 100 % si le volume de la seule plateforme retenue est positif.

Les cinq premières courbes par défaut, ou les dix premières sur demande, sont classées selon le volume de la période filtrée. Le mode personnalisé permet de composer un autre ensemble. La légende et le choix des courbes changent uniquement les séries affichées. Les couleurs sont attribuées une fois selon le classement global. Les points relient les années successives observées. Un point isolé reste affiché. Une année manquante interrompt la ligne. Un zéro reste un point en volume et une part nulle si le dénominateur est positif. Quand le total est nul, la part est indéfinie.

Les indicateurs et les barres décrivent l’année du repère en pointillés. Le classement annuel montre les cinq ou dix premières plateformes, dix en mode personnalisé, parmi toutes les plateformes filtrées. Le volume des barres reste exprimé en millions. Les rangs peuvent donc différer des courbes de tête de la période. Au chargement, le repère désigne l’année au volume le plus élevé. Pendant la lecture, le même curseur borne le tracé et pilote les rangs et les quatre indicateurs. Le survol compare les séries visibles sans déplacer l’année du classement. La frise mondiale reste entière pour situer la fenêtre choisie.

Une décennie commence en 10 × partie entière de (année / 10). Les décennies aux extrémités peuvent être partielles. Pour mesurer une variation de part, on compare uniquement les plateformes renseignées dans les deux décennies extrêmes ayant des volumes positifs.

## Régions

Pour une région R et un genre G, part = 100 × somme des volumes de G en R / somme des volumes renseignés en R. Une absence complète de données pour le couple produit un tiret. Un dénominateur nul rend la part indéfinie. Trier par volume cumulé utilise les trois zones. Le contraste régional est l’étendue des trois parts, en points. Une faible étendue peut correspondre à un genre partout minoritaire. Les grands écarts peuvent aussi refléter des différences de collecte.

### Carte et défilement des genres

Le [catalogue VGChartz](https://www.vgchartz.com/gamedb/) distingue NA Sales, PAL Sales et Japan Sales. La [méthode de collecte](https://www.vgchartz.com/methodology.php) sépare le suivi des logiciels de celui du matériel. Le détail territorial des estimations de consoles ne valide pas les frontières historiques des marchés de jeux. Le CSV ne contient aucun code pays. Les sources consultées ne donnent aucune liste exhaustive des pays pour ces agrégats de logiciels. La carte conserve un périmètre fixe pour toutes les périodes et plateformes.

- **Japon, vérifié.** Le champ `jp_sales` désigne explicitement le Japon (JPN).
- **Amérique du Nord, illustrative.** Pour `na_sales`, la carte reprend le Canada et les États-Unis. Le [calendrier de lancement PS4 de Sony](https://sonyinteractive.com/en/press-releases/2013/playstation4-ps4-launches-november-15-in-north-america-november-29-in-europe-and-latin-america/) distingue ces deux pays de l’Amérique latine, où figure le Mexique.
- **Régions PAL, illustratives.** Pour `pal_sales`, la carte réunit les pays du groupe européen de ce calendrier de 2013, Australie et Nouvelle-Zélande comprises, et les pays admissibles à [une offre PlayStation Plus de 2020](https://www.playstation.com/en-bh/legal/bfplus/). Cette union donne 43 pays, dont l’Afrique du Sud, plusieurs marchés du Moyen-Orient et l’Inde. Un [calendrier de sorties PAL](https://blog.playstation.com/archive/2009/10/29/ratchet-and-clank-a-crack-in-time-release-date-demo-info-and-more/) illustre le regroupement de pays européens avec l’Australie et la Nouvelle-Zélande. Ces exemples de distribution d’un éditeur ne prouvent aucune affiliation nationale chez VGChartz. Les autres pays restent sans attribution, sans présumer de leur présence ou absence dans les ventes.

La [liste complète](region-coverage.md) détaille les pays et les exceptions. La [table ISO](../js/charts/iso-alpha3.js) convertit les identifiants numériques du fond en codes ISO 3166-1 alpha-3. La [configuration](../js/charts/region-mapping.js) distingue les attributions vérifiées et illustratives et rejette les codes dupliqués. Aucune correspondance par nom ne complète les identifiants manquants. Le clic sur PAL conserve une vue mondiale pour montrer les territoires dispersés.

Le gris signale une attribution inconnue. Les cases de la matrice et de la carte utilisent un tiret quand la mesure est indisponible. Un volume publié de zéro reste numérique. Si le dénominateur régional est nul, la part est indéfinie. Les ventes sont additionnées par genre et marché avant de consulter les géométries. Les pays ne participent à aucun total, rang ou calcul de part. Un rang vaut un plus le nombre de genres dont le volume connu est strictement supérieur dans la région, avec égalité au même rang.

La matrice et le planisphère partagent une échelle séquentielle allant de zéro au maximum de toutes les cellules connues des trois marchés dans la période et sur la plateforme retenues. Le changement de genre et la sélection géographique ne modifient pas ces bornes. Le classement régional et le plus grand écart de parts restent visibles avec les valeurs du genre actif. Les barres peuvent inclure plusieurs genres en mode manuel. La lecture suit un genre à la fois dans l’ordre de tri de la matrice. Une sélection manuelle de genre interrompt la lecture. Recommencer revient au premier genre en pause. La durée par genre est de trois secondes divisées par la vitesse choisie.

**Fond cartographique.** Le fichier local `data/geo/world.geojson` contient les 241 entités de `countries-50m.json` de [World Atlas 2.0.2](https://github.com/topojson/world-atlas), diffusé à partir de Natural Earth, échelle 1:50 000 000. Les frontières constituent un fond de repérage contemporain, sans reconstitution historique. Les identifiants numériques sont conservés quand ils existent. Conversion locale de la collection `objects.countries` avec `topojson-client@3.1.0` et sa fonction `feature`, coordonnées arrondies à quatre décimales. Les noms français proviennent de `Intl.DisplayNames` avec conversion des codes par `i18n-iso-countries@7.14.0` et libellés explicites pour les exceptions. Ces outils de conversion ne sont pas requis pour consulter la carte. La [licence du fond](../data/geo/LICENSE-world-atlas) accompagne le fichier. Le rendu utilise Natural Earth 1 et des chemins SVG. La carte n’appelle aucun service distant.

## Entreprises

Chaque entreprise reçoit une part sᵢ = 100 × Vᵢ / ΣVⱼ parmi les entreprises identifiées du rôle étudié. Pour les parts classées en ordre décroissant, CRk = Σ sᵢ pour i ≤ k. HHI = Σ sᵢ², entre 0 et 10 000 lorsque le volume est positif. Le nombre de rangs affichés ne modifie aucun dénominateur. Le seuil inclut le premier rang qui atteint ou dépasse la cible. Les entreprises à ventes nulles ont une contribution nulle et aucune surface. Les identités composites restent des libellés du fichier, sans ventilation spéculative.

Le rôle principal détermine le premier niveau. Le partenaire est ensuite celui crédité pour ce jeu. Le niveau titre regroupe les versions de cette collaboration, avant le détail par plateforme. Un partenaire secondaire absent figure comme non renseigné dans le détail seulement. Les dénominateurs diffèrent selon le rôle. Comparer les indices avec prudence.

## Critiques

Une fiche avec une note et des ventes, même nulles, fournit un point. Pour x = note et y = ventes, définir Sxy = Σ(x − x̄)(y − ȳ). Alors r = Sxy / √(Sxx Syy). Spearman applique la même formule aux rangs moyens des ex æquo. La pente des moindres carrés vaut Sxy / Sxx et la constante vaut ȳ − pente × x̄. Avec constante et deux variables non constantes, R² ajusté sur l’échantillon vaut r². Il ne s’agit pas du R² corrigé du nombre de paramètres. Les seuils descriptifs de |r| sont 0,1, 0,3 et 0,6. Ils ne constituent aucun test de significativité.

Le modèle conserve les volumes bruts, même lorsque l’affichage utilise log(y + 0,01). La droite n’est visible que dans le domaine des notes constatées et des ventes positives ou nulles. Pour ne pas favoriser le modèle, les erreurs incluent aussi les prévisions éventuellement négatives. Une sélection graphique redéfinit l’échantillon. Un zoom ne change que la fenêtre.

Les notes sont classées dans [0,5[, [5,6[, [6,7[, [7,8[, [8,9[ et [9,10]. Pour chaque groupe, les quartiles sont interpolés linéairement à la position (n − 1)p, indexée à partir de zéro. IQR = Q3 − Q1. Les moustaches atteignent les observations extrêmes dans [Q1 − 1,5 IQR, Q3 + 1,5 IQR]. Les autres observations sont tracées individuellement. Le commutateur du nuage calcule les bornes sur l’ensemble sélectionné.

### Validation temporelle

Le seuil est la partie entière du quantile 0,80 des années de sortie des observations retenues. Le test contient les années strictement postérieures. On retire de l’apprentissage chaque titre du test après nettoyage des espaces périphériques et passage en minuscules. Les variantes orthographiques et les suites peuvent conserver une dépendance. Des homonymes peuvent être exclus à tort.

Une nouvelle droite apprise sur le passé est comparée à la moyenne des ventes d’apprentissage. MAE = moyenne des |y − ŷ|. R² test = 1 − Σ(y − ŷ)² / Σ(y − moyenne du test)². Un R² test positif peut coexister avec une MAE moins bonne, car les pertes et les références diffèrent. L’interface exige trois observations d’apprentissage avec variation des notes et deux observations de test. Un test constant ne fournit pas de R². Les filtres exploratoires et l’absence de dates de mesure des ventes empêchent de présenter ce contrôle rétrospectif comme une prévision en production.
