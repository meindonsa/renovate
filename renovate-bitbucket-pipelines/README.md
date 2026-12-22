# Manuel : Renovate avec Bitbucket Pipelines

Lancer Renovate à intervalle régulier sur les serveurs d'Atlassian, pour des dépôts **Bitbucket Cloud**, **GitHub**, ou les deux, sans machine ni serveur à gérer.

1. [Comprendre l'ensemble](#1-comprendre-lensemble)
2. [Installer](#2-installer)
3. [Lancer et vérifier](#3-lancer-et-vérifier)
4. [Passer de la simulation au réel](#4-passer-de-la-simulation-au-réel)
5. [Planifier](#5-planifier)
6. [Garder le contrôle](#6-garder-le-contrôle)
7. [Utilisation quotidienne](#7-utilisation-quotidienne)
8. [Dépannage](#8-dépannage)
9. [Sécurité](#9-sécurité)

## 1. Comprendre l'ensemble

Un seul dépôt Bitbucket, appelé ici `renovate-bot`, héberge le bot. À chaque passage, son pipeline démarre l'image `renovate/renovate`, analyse les dépôts voulus, puis s'arrête. Il n'y a **aucun pipeline à ajouter dans les dépôts analysés**.

| Fichier | Rôle |
|---|---|
| [`bitbucket-pipelines.yml`](bitbucket-pipelines.yml) | image et commande de lancement |
| [`config.bitbucket.js`](config.bitbucket.js) | dépôts Bitbucket visés, simulation ou réel |
| [`config.github.js`](config.github.js) | dépôts GitHub visés, simulation ou réel |

Une exécution de Renovate ne gère qu'**une seule plateforme** : il y a donc un pipeline `renovate-bitbucket` et un pipeline `renovate-github`, à lancer et planifier séparément. Celui dont on n'a pas besoin peut rester inutilisé.

Ces fichiers sont des modèles : Bitbucket ne lit `bitbucket-pipelines.yml` qu'**à la racine d'un dépôt Bitbucket**. Ils n'ont aucun effet tant qu'ils restent dans ce dossier.

Pour Bitbucket Data Center, qui n'a pas Pipelines, utiliser [Kubernetes](../renovate-k8s/README.md#9-bitbucket-data-center--server).

## 2. Installer

1. Créer un token d'API Bitbucket : les droits sont dans le [README principal](../README.md#bitbucket-cloud). De préférence avec un compte dédié au bot, qui sera l'auteur des PR.
2. Créer un dépôt Bitbucket **privé**, `renovate-bot`, et copier `bitbucket-pipelines.yml`, `config.bitbucket.js` et `config.github.js` à sa racine.
3. Dans `config.bitbucket.js`, remplacer `mon-workspace/mon-repo` par les dépôts à analyser :

   ```js
   repositories: ['mon-workspace/api', 'mon-workspace/front'],
   ```

4. Pousser les fichiers sur la branche principale.
5. Activer Pipelines dans *Repository settings → Pipelines → Settings*.
6. Dans *Repository settings → Pipelines → Repository variables*, ajouter ces variables, en cochant *Secured* :

| Variable | Valeur |
|---|---|
| `RENOVATE_USERNAME` | email Atlassian du compte du bot |
| `RENOVATE_PASSWORD` | token d'API Bitbucket |
| `RENOVATE_GITHUB_COM_TOKEN` | token GitHub en lecture seule, pour récupérer les notes de version sans atteindre la limite d'API |

### Ajouter les dépôts GitHub

1. Créer un token GitHub : les droits sont dans le [README principal](../README.md#token-github).
2. L'ajouter comme variable *Secured*, sous le nom **`BOT_GITHUB_TOKEN`**. Ne pas l'appeler `RENOVATE_TOKEN` : le pipeline Bitbucket s'en servirait aussi.
3. Sur chaque dépôt à analyser, ajouter le topic `renovate` (roue dentée à côté de *About*).
4. Dans `config.github.js`, adapter `autodiscoverFilter` au compte ou à l'organisation.

## 3. Lancer et vérifier

Dans `renovate-bot`, ouvrir *Pipelines → Run pipeline*, choisir la branche principale, puis le pipeline `custom: renovate-bitbucket` ou `custom: renovate-github`.

Un passage réussi contient `Repository started`, puis `Repository finished` pour chaque dépôt.

Par défaut, c'est une **simulation** : les lignes `DRY-RUN` décrivent ce que Renovate ferait, sans rien créer. Pour un dépôt sans `renovate.json`, elles n'annoncent que la PR « Configure Renovate ». Pour simuler aussi les mises à jour, ajouter temporairement au fichier de configuration :

```js
  onboarding: false,
  requireConfig: 'optional',
```

## 4. Passer de la simulation au réel

1. Désactiver les autres Renovate qui visent les mêmes dépôts, par exemple le CronJob [Kubernetes](../renovate-k8s/README.md).
2. Dans `config.bitbucket.js`, `config.github.js`, ou les deux, mettre `dryRun: null` et retirer les deux réglages temporaires.
3. Pousser, puis lancer un passage : Renovate ouvre la PR « Configure Renovate » dans chaque dépôt sans `renovate.json`.
4. Merger cette PR dans les dépôts voulus. Leurs mises à jour arrivent aux passages suivants.

## 5. Planifier

Dans *Pipelines → Schedules → New schedule*, choisir la branche principale, le pipeline et la fréquence : toutes les heures, tous les jours ou toutes les semaines. Créer une planification par plateforme. L'horaire est conservé en UTC, sans suivre l'heure d'été, et le départ peut être décalé dans la période choisie.

**Chaque passage consomme les minutes de build du forfait.** Quotas mensuels relevés en décembre 2026, à vérifier sur la [page d'Atlassian](https://support.atlassian.com/bitbucket-cloud/docs/limitations-of-bitbucket-pipelines/) :

| Forfait | Minutes par mois | Durée maximale d'un passage quotidien |
|---|---|---|
| Free | 50 | environ 1 min 30 |
| Standard | 2 500 | environ 80 min |
| Premium | 3 500 | environ 110 min |

Ces durées supposent que rien d'autre ne consomme le quota. Mesurer d'abord la durée d'un passage manuel. Avec le forfait Free, préférer **une fois par semaine**. Le pipeline s'arrête de lui-même au bout de 60 minutes (`max-time`).

## 6. Garder le contrôle

Sur **GitHub**, une issue peut lister les mises à jour et attendre un accord avant chaque PR : le réglage à ajouter à `config.github.js` est le même que pour [GitHub Actions](../renovate-github-actions/README.md#valider-chaque-mise-à-jour-avant-sa-pr-github-seulement).

Bitbucket Cloud n'a plus d'issues, donc pas de *Dependency Dashboard*. **Ne pas activer `dependencyDashboardApproval`** : les mises à jour attendraient un accord impossible à donner.

L'accord se donne en mergeant les PR : Renovate n'en merge aucune seul, sauf si on active `automerge`. Pour en limiter le nombre, adapter le `renovate.json` du dépôt analysé :

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "prConcurrentLimit": 5,
  "packageRules": [
    {
      "matchUpdateTypes": ["major"],
      "enabled": false
    },
    {
      "matchUpdateTypes": ["minor", "patch"],
      "groupName": "mises à jour mineures"
    }
  ]
}
```

Ici, les versions majeures sont ignorées, les autres sont réunies dans une même PR, et cinq PR au plus restent ouvertes en même temps.

## 7. Utilisation quotidienne

- **Ajouter ou retirer un dépôt** : sur Bitbucket, modifier `repositories` dans `config.bitbucket.js` ; sur GitHub, ajouter ou retirer le topic `renovate`.
- **Changer la fréquence ou mettre en pause** : *Pipelines → Schedules* ; pour une pause, supprimer la planification.
- **Changer le token** : remplacer la valeur de `RENOVATE_PASSWORD` (Bitbucket) ou `BOT_GITHUB_TOKEN` (GitHub).
- **Figer la version de Renovate** : remplacer `renovate/renovate:45` par une version complète, comme `renovate/renovate:45.41.4`.

## 8. Dépannage

| Symptôme | Piste |
|---|---|
| Les pipelines `custom` ne sont pas proposés | `bitbucket-pipelines.yml` absent de la racine ou de la branche choisie, ou Pipelines désactivé |
| `Repository has unknown error` avec `HTTPError` | Regarder `statusCode` : 401, email ou token invalide ; 403, scope manquant ; 404, nom du dépôt inexact ou compte sans accès |
| GitHub : `Authentication failure` | `BOT_GITHUB_TOKEN` absent, mal nommé ou expiré |
| GitHub : aucun dépôt analysé | Topic `renovate` absent, `autodiscoverFilter` inadapté, ou token sans accès |
| Aucune PR créée | Simulation encore active (`dryRun: 'full'`), ou PR « Configure Renovate » pas encore mergée |
| Les passages ne démarrent plus | Planification supprimée, ou quota de minutes épuisé |
| Étape arrêtée par manque de mémoire | Ajouter `size: 2x` à l'étape ; elle consomme alors deux fois plus de minutes |
| Pas assez de détails dans les logs | Ajouter la variable `LOG_LEVEL` avec la valeur `debug`, sans cocher *Secured* |

## 9. Sécurité

- Ne jamais écrire le token dans les fichiers de configuration ou `bitbucket-pipelines.yml`.
- Limiter l'écriture sur `renovate-bot` : qui peut modifier son pipeline peut se servir des tokens.
- Donner au compte du bot l'accès aux seuls dépôts utiles, avec un token qui expire.
- Garder le dépôt privé : ses logs citent les dépôts analysés et leurs dépendances.

## Références

- [Renovate sur Bitbucket Cloud](https://docs.renovatebot.com/modules/platform/bitbucket/)
- [Déclencher et planifier un pipeline](https://support.atlassian.com/bitbucket-cloud/docs/pipeline-triggers/)
- [Variables et secrets](https://support.atlassian.com/bitbucket-cloud/docs/variables-and-secrets/)
