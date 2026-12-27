# Méthodologie statistique

## Périmètre

Le fichier source est `data/raw/videogames.csv`. Son schéma, son effectif et ses valeurs correspondent au [catalogue diffusé sur Kaggle](https://www.kaggle.com/datasets/asaniczka/video-game-sales-2024) et à cette [description de l’extraction](https://github.com/Laetitia-Deken/Video_Games_Analysis). Cette correspondance ne certifie ni la version exacte ni les droits de redistribution. Aucune donnée en ligne n’est fusionnée.

La [base VGChartz](https://www.vgchartz.com/gamedb/) distingue les ventes PAL. PAL désigne ici le regroupement commercial hérité de la zone de diffusion vidéo PAL. Le CSV ne fournit ni pays ni frontières géographiques exhaustives. La [méthode VGChartz](https://www.vgchartz.com/methodology.php) signale la fin des estimations de ventes de logiciels fin 2018. Les chiffres officiels ultérieurs peuvent aussi porter sur les expéditions. Les 35 fiches de 2019 et 28 de 2020 sont trop rares pour interpréter le recul comme une tendance générale.

Les colonnes de ventes expriment des millions d’exemplaires. Une valeur de 0,01 représente environ 10 000 unités. Les zéros peuvent refléter un arrondi. Un blanc reste inconnu. La note observée, sur dix, reste dans l’unité du fichier. Les années regroupent les jeux par date de sortie. Les totaux ne décrivent pas le calendrier des achats.

Le script valide les types et les distributions avant de sélectionner les observations. Le CSV nettoyé garde toutes les lignes et retire les champs inutiles à l’analyse. Le JSON conserve seulement les fiches datées avec volume mondial connu. Le fichier annuel agrège les ventes par année de sortie et plateforme pour contrôle. Les parts, rangs et classes dépendant des filtres sont calculés dans le navigateur.

## Plateformes

Pour chaque année et chaque plateforme, on somme les volumes mondiaux. La part annuelle divise cette somme par le total des plateformes retenues la même année. La part de période est un ratio des sommes, sans moyenne des pourcentages annuels. Le classement des huit bandes principales repose sur le volume de la période. Les autres plateformes forment une seule bande. Une année sans fiche n’ajoute aucun volume au graphique, la part y est indéfinie. Les infobulles donnent priorité aux mesures annuelles sur la courbe interpolée.

Une décennie commence en 10 × partie entière de (année / 10). Les décennies aux extrémités peuvent être partielles. Les variations en points comparent la première et la dernière décennie représentées par des volumes positifs. Une plateforme sans fiche dans une décennie ne contribue pas au volume enregistré. Le classement animé conserve les plateformes individuelles.

## Régions

Pour une région R et un genre G, part = 100 × somme des volumes de G en R / somme des volumes renseignés en R. Une absence complète de données pour le couple produit un tiret. Un dénominateur nul rend la part indéfinie. Trier par volume cumulé utilise les trois zones. Le contraste régional est l’étendue des trois parts, en points. Une faible étendue peut correspondre à un genre partout minoritaire. Les grands écarts peuvent aussi refléter des différences de collecte.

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
