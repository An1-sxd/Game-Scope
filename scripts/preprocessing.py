"""Exécuter à la racine du projet."""
from pathlib import Path
import pandas as pd
import numpy as np
from scipy.stats import spearmanr, linregress
import json

out = Path('data/processed')
out.mkdir(exist_ok=True)
raw = pd.read_csv('data/raw/videogames.csv', keep_default_na=False, na_values=[''])
assert raw.shape == (64016, 14) and not raw.duplicated().any()
dates = pd.to_datetime(raw.release_date, format='%d-%m-%Y')
regional = ['na','pal','jp','other']
df = raw.rename(columns={'console':'platform','critic_score':'score','total_sales':'sales',
                        **{r+'_sales':r for r in regional}}).drop(columns=['img','last_update','release_date'])
df['year'] = dates.dt.year.astype('Int64')
df['id'] = df.index+1
for col in ['sales','score',*regional]:
    df[col] = pd.to_numeric(df[col])
    assert df[col].dropna().ge(0).all()
assert df.score.max() <= 10
for col in ['publisher','developer','title','platform','genre']:
    df[col] = df[col].str.strip()
for col in ['publisher','developer']:
    df[col] = df[col].replace(['Unknown','Various','TBA'],np.nan)

s = df.dropna(subset=['sales'])
d = s.dropna(subset=['year'])
assert len(d)==18832 and len(s)==18922
diff = s.sales-s[regional].sum(axis=1,min_count=1)
complete = diff[s[regional].notna().all(axis=1)]
q = d.dropna(subset=['score'])
reg = linregress(q.score,q.sales)
# Derniers 20 % environ, sans couper une année et sans titre commun.
cut = int(np.quantile(q.year.astype(int),.8))
test = q[q.year>cut]
train = q[(q.year<=cut)&~q.title.str.lower().isin(test.title.str.lower())]
model = linregress(train.score,train.sales)
err = test.sales-(model.intercept+model.slope*test.score)
check = dict(n=len(q),pearson=reg.rvalue,spearman=spearmanr(q.score,q.sales).statistic,
             slope=reg.slope,intercept=reg.intercept,r2=reg.rvalue**2,cut=cut,
             train=len(train),test=len(test),mae=err.abs().mean(),
             baseline=(test.sales-train.sales.mean()).abs().mean(),
             validation=1-(err**2).sum()/((test.sales-test.sales.mean())**2).sum())
for c in ['publisher','developer']:
    sums = d.groupby(c).sales.sum().sort_values(ascending=False)
    shares = sums/sums.sum()*100
    check[c] = dict(cr5=shares.head().sum(),cr10=shares.head(10).sum(),hhi=shares.pow(2).sum(),n=int(d[c].count()))
for r in regional[:3]+['platform']:
    t = d.groupby('genre')[r].sum(min_count=1) if r!='platform' else d.groupby(r).sales.sum()
    check[r] = (100*t/t.sum()).dropna().to_dict()
    assert np.isclose(sum(check[r].values()),100)
check['box'] = q.groupby(pd.cut(q.score,[0,4.999,5.999,6.999,7.999,8.999,10],labels=False)).sales.quantile([.25,.5,.75]).unstack().values.tolist()
Path('tests').mkdir(exist_ok=True)
Path('tests/reference.json').write_text(json.dumps(check,indent=2,default=float,allow_nan=False))
df.to_csv(out/'clean.csv',index=False)
d.to_json(out/'games.json',orient='records',force_ascii=False)
annual = d.groupby(['year','platform']).sales.sum()
assert np.isclose(annual.sum(),d.sales.sum())
coverage = dict(records=len(raw),withSales=len(s),dated=len(d),units=float(d.sales.sum()),
                titles=d.title.nunique(),start=int(d.year.min()),end=int(d.year.max()))
(out/'coverage.json').write_text(json.dumps(coverage,indent=2))
annual.to_csv(out/'annual.csv')
q1,q3 = d.sales.quantile([.25,.75])
report = f"""# Diagnostic reproductible

Source locale intacte. {len(raw)} fiches du {dates.min():%d/%m/%Y} au {dates.max():%d/%m/%Y} selon les dates renseignées. {len(s)} volumes mondiaux connus ({s.sales.sum():.2f} M), dont {len(s)-len(d)} sans date. Les quatre pages partent de {len(d)} fiches datées avec ventes ({d.sales.sum():.2f} M). Le recul de couverture en fin de série interdit de conclure à une chute du marché.

Aucun doublon intégral. {d.duplicated(['title','platform']).sum()} occurrences supplémentaires par couple titre et plateforme. Hot Shots Golf sur PS présente deux estimations différentes pour une même date. Faute de clé d’édition, conservation des deux, avec risque de double comptage.

Sur {len(complete)} fiches de ventes à quatre zones connues, {sum(complete.abs()>.025)} écarts dépassent 0,025 M (cinq arrondis au centième). Pour {sum(diff<-.025)} fiches, les seules zones connues dépassent ce seuil au-dessus du total. Aucune correction forcée.

La moyenne de {d.sales.mean():.3f} M dépasse la médiane de {d.sales.median():.3f} M. {sum(d.sales>q3+1.5*(q3-q1))} valeurs au-dessus de la borne de Tukey sont conservées. {sum(d.sales==0)} zéros publiés. Notes absentes sur {df.score.isna().mean():.2%} du fichier et {d.score.isna().mean():.2%} de la base datée avec ventes.

## Schéma brut

```
{pd.DataFrame(dict(type=raw.dtypes,absents=raw.isna().sum(),distincts=raw.nunique())).to_string()}
{raw.describe().T.to_string()}
```

## Totaux régionaux en millions

Les sommes ignorent les valeurs absentes, sans les imputer. Les volumes régionaux ne sont pas contraints de reproduire les totaux mondiaux.

```
{pd.DataFrame({'avec ventes':s[regional].sum(),'avec ventes et date':d[regional].sum()}).to_string()}
```

## Effectifs et statistiques de la base interactive

Q1 utilise toute la base. Q2 retient {len(d.dropna(subset=regional[:3],how='all'))} fiches renseignant au moins une zone étudiée, chaque colonne ayant son propre dénominateur. Q3 exclut les identités absentes selon le rôle. Q4 conserve {len(q)} fiches. La régression explique {reg.rvalue**2:.2%} de la variance sur l’échantillon ajusté. En validation, comparer les deux erreurs absolues ci-dessous.

```
{pd.DataFrame(dict(connus=d.count(),distincts=d.nunique())).to_string()}
{d[regional+['sales','score']].describe().T.to_string()}
{d.groupby('year').sales.agg(['size','sum']).to_string()}
{json.dumps(check,indent=2,default=float)}
```
"""
Path('docs/data-analysis.md').write_text(report,encoding='utf8')
print(report[:920],str(check)[:490])