# Dictionnaire du fichier local
64 016 lignes, 14 colonnes. Plusieurs fiches peuvent partager le même titre et la même plateforme.

| Champ CSV | Lecture et sortie |
|---|---|
|img|Chemin de jaquette, ignoré|
|title|Titre original|
|console|Code renommé platform. Les services distincts restent séparés.|
|genre|Catégorie originale traduite dans l’interface|
|publisher, developer|Éditeur et studio crédités. Espaces périphériques retirés. Unknown, Various, TBA et champs vides deviennent nuls. Aucun regroupement de filiales.|
|critic_score|Note numérique score sur 10 (valeurs observées de 1 à 10).|
|total_sales|Ventes mondiales sales|
|na_sales, pal_sales, jp_sales, other_sales|Amérique du Nord, zone PAL, Japon et autres territoires, abrégés na, pal, jp et other|
|release_date|JJ-MM-AAAA, année extraite dans year|
|last_update|Mise à jour éventuelle, ignorée|

id numérote les fiches à partir de 1. Les champs vides restent nuls et les zéros restent numériques.
