# Diagnostic reproductible

Source locale intacte. 64016 fiches du 03/12/1971 au 31/12/2024 selon les dates renseignées. 18922 volumes mondiaux connus (6605.91 M), dont 90 sans date. Les quatre pages partent de 18832 fiches datées avec ventes (6599.32 M). Le recul de couverture en fin de série interdit de conclure à une chute du marché.

Aucun doublon intégral. 60 occurrences supplémentaires par couple titre et plateforme. Hot Shots Golf sur PS présente deux estimations différentes pour une même date. Faute de clé d’édition, conservation des deux, avec risque de double comptage.

Sur 2222 fiches de ventes à quatre zones connues, 0 écarts dépassent 0,025 M (cinq arrondis au centième). Pour 0 fiches, les seules zones connues dépassent ce seuil au-dessus du total. Aucune correction forcée.

La moyenne de 0.350 M dépasse la médiane de 0.120 M. 1906 valeurs au-dessus de la borne de Tukey sont conservées. 1324 zéros publiés. Notes absentes sur 89.57% du fichier et 78.11% de la base datée avec ventes.

## Schéma brut

```
                 type  absents  distincts
img               str        0      56177
title             str        0      39798
console           str        0         81
genre             str        0         20
publisher         str        0       3383
developer         str       17       8862
critic_score  float64    57338         89
total_sales   float64    45094        482
na_sales      float64    51379        320
jp_sales      float64    57290        121
pal_sales     float64    51192        256
other_sales   float64    48888        133
release_date      str     7051       7922
last_update       str    46137       1545
                count      mean       std  min   25%   50%   75%    max
critic_score   6678.0  7.220440  1.457066  1.0  6.40  7.50  8.30  10.00
total_sales   18922.0  0.349113  0.807462  0.0  0.03  0.12  0.34  20.32
na_sales      12637.0  0.264740  0.494787  0.0  0.05  0.12  0.28   9.76
jp_sales       6726.0  0.102281  0.168811  0.0  0.02  0.04  0.12   2.13
pal_sales     12824.0  0.149472  0.392653  0.0  0.01  0.04  0.14   9.85
other_sales   15128.0  0.043041  0.126643  0.0  0.00  0.01  0.03   3.12
```

## Totaux régionaux en millions

Les sommes ignorent les valeurs absentes, sans les imputer. Les volumes régionaux ne sont pas contraints de reproduire les totaux mondiaux.

```
       avec ventes  avec ventes et date
na         3345.52              3344.76
pal        1916.83              1914.64
jp          687.94               684.99
other       651.12               650.51
```

## Effectifs et statistiques de la base interactive

Q1 utilise toute la base. Q2 retient 18832 fiches renseignant au moins une zone étudiée, chaque colonne ayant son propre dénominateur. Q3 exclut les identités absentes selon le rôle. Q4 conserve 4123 fiches. La régression explique 7.91% de la variance sur l’échantillon ajusté. En validation, comparer les deux erreurs absolues ci-dessous.

```
           connus  distincts
title       18832      12935
platform    18832         39
genre       18832         20
publisher   18703        738
developer   18361       2854
score        4123         85
sales       18832        482
na          12620        320
jp           6688        121
pal         12776        256
other       15071        133
year        18832         44
id          18832      18832
         count      mean       std  min   25%   50%   75%    max
na     12620.0  0.265036  0.495046  0.0  0.05  0.12  0.28   9.76
pal    12776.0  0.149862  0.393217  0.0  0.01  0.04  0.14   9.85
jp      6688.0  0.102421  0.169141  0.0  0.02  0.04  0.12   2.13
other  15071.0  0.043163  0.126838  0.0  0.00  0.01  0.03   3.12
sales  18832.0  0.350431  0.809039  0.0  0.03  0.12  0.35  20.32
score   4123.0  7.101819  1.439631  1.0  6.30  7.30  8.10  10.00
      size     sum
year              
1977     3    2.50
1978     7    2.36
1979     1    0.31
1980     5    2.26
1981     6    7.73
1982    44   28.99
1983    37   22.68
1984    10    4.85
1985     4    2.19
1986    11   10.35
1987     7    5.59
1988    11    8.73
1989     7    9.12
1990     7    9.07
1991    20    6.05
1992    23    9.38
1993    45   20.16
1994    97   36.85
1995   175   52.98
1996   270  101.36
1997   238  105.89
1998   304  132.23
1999   335  169.61
2000   397  171.12
2001   508  226.75
2002   850  314.50
2003   820  300.89
2004   782  284.68
2005   979  313.48
2006  1047  244.42
2007  1268  436.39
2008  1626  538.11
2009  1753  495.36
2010  1381  454.02
2011  1252  440.32
2012   694  285.47
2013   514  266.00
2014   630  292.11
2015   640  230.45
2016   612  208.02
2017   689  191.96
2018   660  148.03
2019    35    2.55
2020    28    3.45
{
  "n": 4123,
  "pearson": 0.28125307286947415,
  "spearman": 0.33815695827826486,
  "slope": 0.2752451014648905,
  "intercept": -1.2169941224771201,
  "r2": 0.07910329099852174,
  "cut": 2011,
  "train": 3568,
  "test": 542,
  "mae": 1.0563301157284766,
  "baseline": 1.0436597347475716,
  "validation": 0.01373949193516455,
  "publisher": {
    "cr5": 40.00261016568483,
    "cr10": 56.82649378871619,
    "hhi": 441.31557713117854,
    "n": 18703
  },
  "developer": {
    "cr5": 14.17057791684445,
    "cr10": 22.36562198436112,
    "hhi": 77.45401926283758,
    "n": 18361
  },
  "na": {
    "Action": 17.619500352790638,
    "Action-Adventure": 1.946029012544996,
    "Adventure": 4.701682631937718,
    "Board Game": 0.0017938506798694078,
    "Education": 0.020330307705186623,
    "Fighting": 5.197981320034921,
    "MMO": 0.11809516975806934,
    "Misc": 8.839199225056506,
    "Music": 0.776438369270142,
    "Party": 0.07982635525418864,
    "Platform": 5.619536229804232,
    "Puzzle": 1.9242038292732515,
    "Racing": 8.063956756239612,
    "Role-Playing": 5.125031392386898,
    "Sandbox": 0.020629282818498188,
    "Shooter": 15.7939583109102,
    "Simulation": 4.568937681627381,
    "Sports": 18.1612432581112,
    "Strategy": 1.4069768832442389,
    "Visual Novel": 0.014649780552266832
  },
  "pal": {
    "Action": 17.88639117536456,
    "Action-Adventure": 3.1086783938494973,
    "Adventure": 4.778966280867422,
    "Board Game": 0.011490410729954458,
    "Education": 0.010445827936322235,
    "Fighting": 4.165796181005308,
    "MMO": 0.15355367066393685,
    "Misc": 7.656269585927382,
    "Music": 0.7844816780177999,
    "Party": 0.09453474282371623,
    "Platform": 5.191054192955335,
    "Puzzle": 1.3454226381983039,
    "Racing": 9.284251869803203,
    "Role-Playing": 4.747106505661639,
    "Sandbox": 0.02924831822170226,
    "Shooter": 16.960890820206412,
    "Simulation": 4.536623072744747,
    "Sports": 17.84095182384156,
    "Strategy": 1.4101867714035017,
    "Visual Novel": 0.0036560397777127824
  },
  "jp": {
    "Action": 11.648345231317249,
    "Action-Adventure": 0.7970919283493191,
    "Adventure": 6.69060862202368,
    "Board Game": 0.005839501306588418,
    "Fighting": 8.484795398472972,
    "MMO": 0.20292267040394754,
    "Misc": 8.198659834450138,
    "Music": 0.852567190761909,
    "Party": 0.17372516387100545,
    "Platform": 4.537292515219201,
    "Puzzle": 4.24531744988978,
    "Racing": 2.884713645454679,
    "Role-Playing": 18.987138498372243,
    "Sandbox": 0.07591351698564944,
    "Shooter": 4.959196484620215,
    "Simulation": 5.232193170703224,
    "Sports": 15.91264106045344,
    "Strategy": 5.372341202061344,
    "Visual Novel": 0.738696915283435
  },
  "platform": {
    "2600": 1.1432996126873678,
    "3DO": 0.002879084511737573,
    "3DS": 1.5037912997096672,
    "DC": 0.20168744658540577,
    "DS": 6.936623773358468,
    "GB": 0.3006370353309129,
    "GBA": 3.400653400653401,
    "GBC": 0.0657643514786372,
    "GC": 1.807610481079869,
    "GEN": 0.2853324281895711,
    "GG": 0.0006061230551026469,
    "Mob": 0.00045459229132698524,
    "N64": 1.4131759029718214,
    "NES": 0.7262869507767468,
    "NG": 0.02182042998369529,
    "NS": 0.5520265724347357,
    "OSX": 0.00045459229132698524,
    "PC": 2.5532933696199005,
    "PCE": 0.0024244922204105877,
    "PCFX": 0.00045459229132698524,
    "PS": 8.27676184819042,
    "PS2": 15.537661456028806,
    "PS3": 12.713582611541796,
    "PS4": 8.181448997775528,
    "PSN": 0.05773322099852712,
    "PSP": 3.7085639126455456,
    "PSV": 0.9543407502591177,
    "SAT": 0.5102040816326531,
    "SCD": 0.005606638259699485,
    "SNES": 0.9957086487698732,
    "VC": 0.005303576732148161,
    "WS": 0.02166889921991963,
    "WW": 0.0037882690943915436,
    "Wii": 6.954049811192669,
    "WiiU": 0.5367219652933939,
    "X360": 13.022705369644147,
    "XB": 3.516271373414231,
    "XBL": 0.003030615275513235,
    "XOne": 4.0755714225101976
  },
  "box": [
    [
      0.06,
      0.14,
      0.31
    ],
    [
      0.08,
      0.19,
      0.425
    ],
    [
      0.09,
      0.22,
      0.53
    ],
    [
      0.1225,
      0.31,
      0.7
    ],
    [
      0.1925,
      0.54,
      1.1775
    ],
    [
      0.2575,
      0.945,
      2.6625
    ]
  ]
}
```
