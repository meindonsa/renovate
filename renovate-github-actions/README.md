# Manuel : Renovate avec GitHub Actions

Lancer Renovate toutes les 4 heures sur les serveurs de GitHub, pour des dépôts **GitHub**, **Bitbucket**, ou les deux, sans machine ni serveur à gérer.

1. [Comprendre l'ensemble](#1-comprendre-lensemble)
2. [Installer](#2-installer)
3. [Lancer et vérifier](#3-lancer-et-vérifier)
4. [Passer de la simulation au réel](#4-passer-de-la-simulation-au-réel)
5. [Utilisation quotidienne](#5-utilisation-quotidienne)
6. [Dépannage](#6-dépannage)
7. [Sécurité](#7-sécurité)

## 1. Comprendre l'ensemble

À chaque passage, GitHub démarre une machine temporaire, y lance l'image `renovate/renovate`, puis l'arrête. Une exécution de Renovate ne gère qu'**une seule plateforme** : le workflow a donc un job pour GitHub et un pour Bitbucket.

| Fichier | Rôle |
|---|---|
| [`config.github.js`](config.github.js) | dépôts GitHub visés, simulation ou réel |
| [`config.bitbucket.js`](config.bitbucket.js) | dépôts Bitbucket visés, simulation ou réel |
| [`../.github/workflows/renovate.yml`](../.github/workflows/renovate.yml) | fréquence, identifiants et commande de lancement |

Le workflow **doit rester dans `.github/workflows/`**, à la racine du dépôt : GitHub ne le détecte pas ailleurs.

Ces configurations sont indépendantes de celles des autres méthodes, par exemple celles de [`renovate-docker/`](../renovate-docker/README.md) pour les lancements locaux.

## 2. Installer

### Dépôts GitHub

1. Créer un token GitHub : les droits nécessaires sont dans le [README principal](../README.md#token-github).
2. Dans ce dépôt, ouvrir *Settings → Secrets and variables → Actions* et créer le secret `DEMO_RENOVATE_TOKEN` avec ce token. Le fichier `.env` n'est pas utilisé ici.
3. Sur chaque dépôt à analyser, ajouter le topic `renovate` (roue dentée à côté de *About*).
4. Dans `config.github.js`, adapter `autodiscoverFilter` au compte ou à l'organisation.
5. Pousser les fichiers sur la **branche par défaut** : la planification ne fonctionne que sur celle-ci.

### Dépôts Bitbucket Cloud

Ce job est **désactivé** tant que la dernière étape n'est pas faite.

1. Créer un token d'API Bitbucket : les droits nécessaires sont dans le [README principal](../README.md#bitbucket-cloud).
2. Dans *Settings → Secrets and variables → Actions*, onglet *Secrets*, créer `BITBUCKET_USERNAME` (email Atlassian) et `BITBUCKET_API_TOKEN`. Le job utilise aussi `DEMO_RENOVATE_TOKEN`, pour lire les notes de version sur github.com.
3. Dans `config.bitbucket.js`, remplacer `mon-workspace/mon-repo` par les dépôts à analyser, puis pousser.
4. Dans le même écran, onglet *Variables*, créer `RENOVATE_BITBUCKET` avec la valeur `true`.

Un Bitbucket Data Center n'est utilisable ainsi que s'il est joignable depuis Internet ; sinon, préférer [Kubernetes](../renovate-k8s/README.md#9-bitbucket-data-center--server).

## 3. Lancer et vérifier

Pour lancer un passage sans attendre : onglet *Actions → Renovate → Run workflow*.

Les logs sont dans ce même onglet : ouvrir le passage, puis le job *Dépôts GitHub* ou *Dépôts Bitbucket* et l'étape *Lancer Renovate*. Un passage réussi contient `Repository started`, puis `Repository finished`.

Par défaut, c'est une **simulation** : les lignes `DRY-RUN` décrivent ce que Renovate ferait, sans rien créer. Pour un dépôt sans `renovate.json`, elles n'annoncent que la PR de configuration.

## 4. Passer de la simulation au réel

1. Désactiver les autres Renovate qui visent les mêmes dépôts ([Renovate CE](../renovate-ce/README.md), [Kubernetes](../renovate-k8s/README.md)), sinon ils se gêneront sur les mêmes branches et PR.
2. Dans `config.github.js`, `config.bitbucket.js`, ou les deux, remplacer `dryRun: 'full'` par `dryRun: null`.
3. Pousser la modification, puis lancer un passage.

Pour un dépôt sans `renovate.json`, le premier passage ouvre la PR « Configure Renovate ». Une fois mergée, les mises à jour arrivent aux passages suivants.

### Valider chaque mise à jour avant sa PR (GitHub seulement)

Pour que Renovate liste les mises à jour dans une issue et attende un accord, ajouter à `config.github.js` :

```js
  extends: ['config:recommended'],
  onboarding: false,
  requireConfig: 'optional',
  dependencyDashboard: { enabled: true },
  dependencyDashboardApproval: true,
```

**Ne pas l'ajouter à `config.bitbucket.js`** : Bitbucket n'a pas cette issue, et les mises à jour attendraient un accord impossible à donner. L'accord s'y donne en mergeant les PR.

Les *Issues* doivent être activées sur les dépôts. Une case cochée est traitée au passage suivant, ou tout de suite avec *Run workflow*.

## 5. Utilisation quotidienne

- **Ajouter ou retirer un dépôt** : sur GitHub, ajouter ou retirer le topic `renovate` (et l'accès du token, s'il est fine-grained) ; sur Bitbucket, modifier `repositories` dans `config.bitbucket.js`.
- **Changer la fréquence** : modifier `cron` dans `renovate.yml`. L'heure est en UTC, et GitHub peut démarrer un passage avec du retard.
- **Mettre en pause** : *Actions → Renovate → ··· → Disable workflow*.
- **Mettre en pause Bitbucket seulement** : supprimer la variable `RENOVATE_BITBUCKET`.
- **Changer un token** : remplacer la valeur du secret `DEMO_RENOVATE_TOKEN` ou `BITBUCKET_API_TOKEN`.

## 6. Dépannage

| Symptôme | Piste |
|---|---|
| Le workflow n'apparaît pas dans *Actions* | `renovate.yml` absent de la branche par défaut, ou Actions désactivées dans les réglages du dépôt |
| `Authentication failure` ou token manquant | Secret absent, mal nommé, ou token expiré |
| Le job *Dépôts Bitbucket* est ignoré | La variable `RENOVATE_BITBUCKET` ne vaut pas `true`, ou a été créée comme secret |
| Bitbucket : `Repository has unknown error` | Regarder `statusCode` : 401, email ou token invalide ; 403, scope manquant ; 404, nom du dépôt inexact ou compte sans accès |
| Aucun dépôt GitHub analysé | Topic `renovate` absent, `autodiscoverFilter` inadapté, ou token sans accès |
| Aucune PR créée | Simulation encore active (`dryRun: 'full'`) |
| Les passages planifiés se sont arrêtés | Dans un dépôt public, GitHub les désactive après 60 jours sans activité : réactiver le workflow dans *Actions* |
| Pas assez de détails dans les logs | Ajouter `-e LOG_LEVEL=debug` à la commande `docker run` du job, dans `renovate.yml` |

## 7. Sécurité

- Ne jamais écrire le token dans les fichiers de configuration ou `renovate.yml`.
- Donner au token l'accès aux seuls dépôts utiles, avec une date d'expiration.
- Si ce dépôt est public, ses logs le sont aussi : ils peuvent révéler le nom et les dépendances de dépôts privés.
- Dans un dépôt privé, chaque passage consomme le quota de minutes GitHub Actions.

## Références

- [Options globales de Renovate](https://docs.renovatebot.com/self-hosted-configuration/)
- [Événement `schedule` de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
