# Manuel : Renovate sur Kubernetes

Lancer Renovate toutes les heures dans un cluster Kubernetes, avec un **CronJob**, pour des dépôts **GitHub**, **Bitbucket**, ou les deux.

1. [Comprendre l'ensemble](#1-comprendre-lensemble)
2. [Prérequis](#2-prérequis)
3. [Préparer GitHub et Bitbucket](#3-préparer-github-et-bitbucket)
4. [Installer](#4-installer)
5. [Vérifier avec un lancement manuel](#5-vérifier-avec-un-lancement-manuel)
6. [Passer de la simulation au réel](#6-passer-de-la-simulation-au-réel)
7. [Utilisation quotidienne](#7-utilisation-quotidienne)
8. [Maintenance](#8-maintenance)
9. [Bitbucket Data Center / Server](#9-bitbucket-data-center--server)
10. [Variante Helm](#10-variante-helm)
11. [Dépannage](#11-dépannage)
12. [Sécurité](#12-sécurité)

Toutes les commandes se lancent depuis le dossier `renovate-k8s`.

## 1. Comprendre l'ensemble

```text
CronJob renovate            (à l'heure pile) ──> Pod Renovate ──> GitHub
CronJob renovate-bitbucket  (à la demie)     ──> Pod Renovate ──> Bitbucket
                                                  ▲      ▲
                                  ConfigMap (config.js)  Secret (token)
```

Une exécution de Renovate ne gère qu'**une seule plateforme**. Il y a donc un CronJob par plateforme, dans le même espace de noms, installés ensemble par une seule commande.

| | GitHub (`github/`) | Bitbucket (`bitbucket/`) |
|---|---|---|
| CronJob | `renovate`, à l'heure pile | `renovate-bitbucket`, à la demie |
| Secret | `renovate-env` | `renovate-bitbucket-env` |
| Choix des dépôts | topic `renovate` | liste `repositories` dans `bitbucket/config.js` |
| Accord avant les PR | case à cocher dans l'issue *Dependency Dashboard* | merge de la PR « Configure Renovate », une fois par dépôt |

À chaque passage, Renovate analyse les dépôts, crée les PR autorisées, puis s'arrête. Rien n'est exposé sur Internet et aucune donnée n'est à sauvegarder.

Le *Dependency Dashboard* n'existe pas sur Bitbucket. **Ne pas y activer `dependencyDashboardApproval`** : les mises à jour attendraient un accord impossible à donner.

### Différence avec Renovate CE

| | CronJob (ce dossier) | [Renovate CE](../renovate-ce/README.md) |
|---|---|---|
| Fonctionnement | démarre, analyse, s'arrête | serveur permanent |
| Plateformes | GitHub, Bitbucket Cloud et Data Center | GitHub et Bitbucket Data Center (Cloud avec un Renovate open source à côté) |
| Case cochée dans l'issue (GitHub) | traitée au passage suivant | traitée dès le webhook |
| Accès depuis Internet | aucun | URL HTTPS publique |
| Authentification | un token par plateforme | GitHub App, token Bitbucket |
| Licence | open source (AGPL) | clé et conditions de Mend |

**Une seule méthode par dépôt.** Avant de passer au réel, désactiver les autres (GitHub Actions, Renovate CE), sinon elles se gêneront sur les mêmes issues et PR.

### Les fichiers

| Fichier | Rôle |
|---|---|
| `namespace.yaml` | espace de noms `renovate` |
| `kustomization.yaml` | assemble les deux plateformes |
| `github/`, `bitbucket/` | un dossier par plateforme, avec les fichiers ci-dessous |
| ↳ `cronjob.yaml` | fréquence, image, ressources, droits du conteneur |
| ↳ `config.js` | comportement de Renovate |
| ↳ `kustomization.yaml` | crée la ConfigMap depuis `config.js` |
| ↳ `.env.example` | modèle du fichier contenant les identifiants |
| `helm-values.yaml` | seulement pour la [variante Helm](#10-variante-helm) |

## 2. Prérequis

- Un cluster Kubernetes dont les nœuds accèdent à Internet en sortie
- [`kubectl`](https://kubernetes.io/docs/tasks/tools/), connecté à ce cluster
- Sur un nœud : 512 Mo de mémoire disponibles (2 Go au maximum) et quelques Go de disque

Pour essayer sans cluster, [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation) en crée un dans Docker :

```bash
kind create cluster --name renovate
```

Vérifier le cluster visé avant d'aller plus loin :

```bash
kubectl config current-context
```

## 3. Préparer GitHub et Bitbucket

Pour une seule plateforme, ne suivre que sa partie, ici et dans la suite.

### GitHub

1. Créer un token : les droits nécessaires sont dans le [README principal](../README.md#token-github).
2. Sur chaque dépôt à suivre, activer les *Issues* et ajouter le topic `renovate` (roue dentée à côté de *About*).
3. Dans `github/config.js`, adapter `autodiscoverFilter` au compte ou à l'organisation.

### Bitbucket Cloud

1. Créer un [token d'API](https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token/) : les scopes sont dans le [README principal](../README.md#bitbucket-cloud).
2. Dans `bitbucket/config.js`, remplacer `mon-workspace/mon-repo` par les dépôts à analyser :

   ```js
   repositories: ['mon-workspace/api', 'mon-workspace/front'],
   ```

Pour Bitbucket Data Center, suivre plutôt la [section 9](#9-bitbucket-data-center--server).

## 4. Installer

Créer les fichiers d'identifiants, puis les compléter, **sans guillemets** :

```bash
cp github/.env.example github/.env
```

```bash
cp bitbucket/.env.example bitbucket/.env
```

Pour Bitbucket, `RENOVATE_USERNAME` est l'email Atlassian et `RENOVATE_PASSWORD` le token d'API. `RENOVATE_GITHUB_COM_TOKEN` est un token GitHub en lecture seule, pour récupérer les notes de version sans atteindre la limite d'API.

Créer l'espace de noms :

```bash
kubectl apply -f namespace.yaml
```

Créer un Secret par plateforme :

```bash
kubectl -n renovate create secret generic renovate-env --from-env-file=github/.env
```

```bash
kubectl -n renovate create secret generic renovate-bitbucket-env --from-env-file=bitbucket/.env
```

Installer les CronJobs :

| Plateformes | Commande |
|---|---|
| les deux | `kubectl apply -k .` |
| GitHub seul | `kubectl apply -k github` |
| Bitbucket seul | `kubectl apply -k bitbucket` |

Garder la même commande pour toutes les mises à jour suivantes. Les CronJobs démarrent à leur prochain horaire, en **simulation** : rien n'est créé sur les dépôts.

## 5. Vérifier avec un lancement manuel

Lancer un passage sans attendre, sur GitHub :

```bash
kubectl -n renovate create job --from=cronjob/renovate renovate-manuel
```

Ou sur Bitbucket :

```bash
kubectl -n renovate create job --from=cronjob/renovate-bitbucket renovate-manuel
```

Suivre son démarrage (`Ctrl+C` pour quitter). Le premier est plus long, car l'image doit être téléchargée :

```bash
kubectl -n renovate get pods -w
```

Lire les logs :

```bash
kubectl -n renovate logs -f job/renovate-manuel
```

Le résultat attendu contient `Repository started`, des lignes `DRY-RUN` et `Repository finished`.

Sur Bitbucket, pour un dépôt sans `renovate.json`, la simulation n'annonce que la PR « Configure Renovate ». Pour simuler aussi les mises à jour, ajouter temporairement `onboarding: false` et `requireConfig: 'optional'` à `bitbucket/config.js`.

Supprimer ce Job, pour pouvoir réutiliser son nom :

```bash
kubectl -n renovate delete job renovate-manuel
```

## 6. Passer de la simulation au réel

1. Désactiver les autres Renovate qui visent les mêmes dépôts.
2. Dans `github/config.js`, `bitbucket/config.js`, ou les deux, remplacer `dryRun: 'full'` par `dryRun: null`. Côté Bitbucket, retirer aussi les deux réglages temporaires.
3. Appliquer :

   ```bash
   kubectl apply -k .
   ```

4. Refaire un [lancement manuel](#5-vérifier-avec-un-lancement-manuel). Sur GitHub, l'issue *Dependency Dashboard* apparaît dans les dépôts. Sur Bitbucket, Renovate ouvre la PR « Configure Renovate » ; une fois mergée, les mises à jour arrivent aux passages suivants.

## 7. Utilisation quotidienne

Les commandes ci-dessous visent GitHub. Pour Bitbucket, remplacer le CronJob `renovate` par `renovate-bitbucket`, le Secret `renovate-env` par `renovate-bitbucket-env`, et le dossier `github/` par `bitbucket/`.

**Valider une mise à jour** : sur Bitbucket, merger sa PR. Sur GitHub, cocher sa case dans l'issue. La PR est créée au passage suivant, ou tout de suite avec un lancement manuel. Les correctifs de sécurité n'attendent pas cet accord, si le token peut lire les alertes Dependabot.

**Ajouter ou retirer un dépôt** : sur GitHub, ajouter ou retirer le topic `renovate` (et l'accès du token, s'il est fine-grained). Sur Bitbucket, modifier `repositories` dans `bitbucket/config.js`, puis `kubectl apply -k .`.

**Changer les règles ou la fréquence** : modifier `config.js`, ou `schedule` dans `cronjob.yaml`, puis `kubectl apply -k .`. L'heure est celle du cluster, souvent UTC ; pour la fixer, ajouter `timeZone: Europe/Paris` sous `schedule`.

**Voir les derniers passages** :

```bash
kubectl -n renovate get cronjob,jobs
```

**Mettre en pause** (`false` pour reprendre) :

```bash
kubectl -n renovate patch cronjob renovate -p '{"spec":{"suspend":true}}'
```

`concurrencyPolicy: Forbid` ne concerne que les passages planifiés : éviter un lancement manuel pendant qu'un autre tourne.

## 8. Maintenance

**Mettre à jour Renovate** : changer la version de l'image dans **les deux** `cronjob.yaml` ([versions disponibles](https://hub.docker.com/r/renovate/renovate/tags)), puis `kubectl apply -k .`.

**Changer le token** : modifier `github/.env`, puis remplacer le Secret. Le passage suivant l'utilisera.

```bash
kubectl -n renovate delete secret renovate-env
```

```bash
kubectl -n renovate create secret generic renovate-env --from-env-file=github/.env
```

**Désinstaller** : supprime tout l'espace de noms `renovate`, Secret compris. Les issues et PR déjà créées restent en place.

```bash
kubectl delete namespace renovate
```

**Retirer une seule plateforme**, par exemple Bitbucket : commenter sa ligne dans `kustomization.yaml`, puis :

```bash
kubectl delete -k bitbucket
```

```bash
kubectl -n renovate delete secret renovate-bitbucket-env
```

## 9. Bitbucket Data Center / Server

Deux changements avant l'[étape 4](#4-installer) :

- dans `bitbucket/config.js`, mettre `platform: 'bitbucket-server'`, ajouter `endpoint: 'https://bitbucket.example.com'` et nommer les dépôts `PROJET/repo` ;
- dans `bitbucket/.env`, remplacer `RENOVATE_USERNAME` et `RENOVATE_PASSWORD` par `RENOVATE_TOKEN`, avec un token d'accès HTTP. Garder `RENOVATE_USERNAME` si le compte ne s'appelle pas `renovate-bot`.

Le cluster doit pouvoir joindre ce serveur. Pour utiliser Cloud **et** Data Center, il faut un CronJob pour chacun : copier le dossier `bitbucket/`, changer les noms des ressources et ajouter le nouveau dossier à `kustomization.yaml`.

## 10. Variante Helm

Le [chart officiel](https://github.com/renovatebot/helm-charts) remplace les `cronjob.yaml` et `kustomization.yaml`. Choisir l'un **ou** l'autre, car les deux créent des ressources du même nom.

Créer l'espace de noms et les Secrets comme à l'[étape 4](#4-installer), sans lancer `kubectl apply -k`, puis installer une fois le chart par plateforme.

GitHub :

```bash
helm upgrade --install renovate oci://ghcr.io/renovatebot/charts/renovate -n renovate -f helm-values.yaml --set-file renovate.config=github/config.js
```

Bitbucket :

```bash
helm upgrade --install renovate-bitbucket oci://ghcr.io/renovatebot/charts/renovate -n renovate -f helm-values.yaml --set existingSecret=renovate-bitbucket-env --set-string 'cronjob.schedule=30 * * * *' --set-file renovate.config=bitbucket/config.js
```

La même commande applique ensuite les changements. Par défaut, le chart ne reprend pas les limites de ressources ni les restrictions de droits de `cronjob.yaml`.

## 11. Dépannage

Pour comprendre pourquoi un Pod ne démarre pas :

```bash
kubectl -n renovate describe pods
```

| Symptôme | Piste |
|---|---|
| `CreateContainerConfigError` | Le Secret `renovate-env` ou `renovate-bitbucket-env` n'existe pas : voir l'[étape 4](#4-installer) |
| `ImagePullBackOff` | Version d'image inexistante, ou nœud sans accès à Docker Hub |
| Pod en `Pending` | Pas assez de mémoire ou de CPU disponible sur les nœuds |
| `OOMKilled` | Augmenter `limits.memory` dans `cronjob.yaml` |
| `Authentication failure` | Token invalide, expiré, ou entouré de guillemets dans `.env` |
| Aucun dépôt GitHub analysé | Topic `renovate` absent, `autodiscoverFilter` inadapté, ou token sans accès |
| Issue absente (GitHub) | Simulation encore active, ou *Issues* désactivées sur le dépôt |
| Pas assez de détails dans les logs | Mettre `LOG_LEVEL` à `debug` dans `cronjob.yaml`, puis `kubectl apply -k .` |
| Bitbucket : `Repository has unknown error` avec `HTTPError` | Regarder `statusCode` juste après : 401, email ou token d'API invalide ; 403, scope manquant ; 404, nom du dépôt inexact ou compte sans accès |
| Bitbucket : aucune PR de mise à jour | PR « Configure Renovate » pas encore mergée, ou `dependencyDashboardApproval` activé par erreur |
| Job arrêté après une heure | Augmenter `activeDeadlineSeconds` |

## 12. Sécurité

- Ne jamais committer `github/.env` ni `bitbucket/.env` : le `.gitignore` du dépôt les exclut.
- Un Secret est encodé, **pas chiffré** : limiter qui peut lire les Secrets de l'espace `renovate`.
- Donner au token l'accès aux seuls dépôts utiles, avec une date d'expiration.
- Ne traiter que des dépôts de confiance : Renovate peut exécuter les outils de build du projet, par exemple pour mettre à jour un wrapper Maven.

## Références

- [Exemples d'auto-hébergement, dont Kubernetes](https://docs.renovatebot.com/examples/self-hosting/)
- [Options globales](https://docs.renovatebot.com/self-hosted-configuration/) et [options de `renovate.json`](https://docs.renovatebot.com/configuration-options/)
- [CronJob Kubernetes](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/)
