# Manuel : Renovate en local avec Docker

Lancer Renovate à la main depuis sa machine, sur un dossier local ou sur des dépôts GitHub / Bitbucket. C'est la méthode idéale pour **essayer Renovate ou tester une configuration** avant de l'automatiser.

1. [Comprendre l'ensemble](#1-comprendre-lensemble)
2. [Démarrage rapide : dépôts GitHub](#2-démarrage-rapide--dépôts-github)
3. [Analyser un dossier local](#3-analyser-un-dossier-local)
4. [Dépôts Bitbucket](#4-dépôts-bitbucket)
5. [Autres façons de lancer Renovate](#5-autres-façons-de-lancer-renovate)
6. [Ce qui se passe au premier lancement](#6-ce-qui-se-passe-au-premier-lancement)
7. [Dépannage](#7-dépannage)
8. [Sécurité](#8-sécurité)

Toutes les commandes se lancent depuis le dossier `renovate-docker`.

## 1. Comprendre l'ensemble

Chaque commande démarre un conteneur `renovate/renovate`, qui fait un passage complet puis s'arrête. Rien ne tourne en arrière-plan : pour un nouveau passage, il faut relancer la commande.

| Fichier | Rôle |
|---|---|
| [`compose.yaml`](compose.yaml) | lance l'image Renovate avec `config.js` et `.env` |
| [`config.js`](config.js) | comportement de Renovate : dépôts visés, simulation ou réel |
| [`.env.example`](.env.example) | modèle du fichier contenant le token |

Trois modes, du plus sûr au plus engageant :

| Mode | Cible | Token | Écrit quelque chose ? |
|---|---|---|---|
| `--platform=local` | un dossier de ta machine | facultatif | non |
| `dryRun: 'full'` (par défaut ici) | des dépôts distants | obligatoire | non, les actions sont seulement journalisées |
| `--dry-run=false` | des dépôts distants | obligatoire | **oui, branches et PR** |

**Prérequis** : Docker avec Compose v2 (`docker compose version`). Node n'est pas nécessaire.

## 2. Démarrage rapide : dépôts GitHub

1. Créer un token : les droits nécessaires sont dans le [README principal](../README.md#token-github).

2. Créer le fichier du token, puis y remplacer `YOUR_TOKEN`, **sans guillemets** :

   ```bash
   cp .env.example .env
   ```

3. Pour chaque dépôt à analyser : le sélectionner dans le token, et lui ajouter le topic `renovate` sur GitHub (roue dentée à côté de *About*). Renovate découvre seul ces dépôts (`autodiscover`), dans la limite du filtre `autodiscoverFilter` de `config.js`.

4. Simuler (aucune branche ni PR créée) :

   ```bash
   docker compose run --rm renovate
   ```

   Si le dépôt n'a pas encore de `renovate.json`, la simulation n'annonce que la PR de configuration. Pour voir les mises à jour elles-mêmes :

   ```bash
   docker compose run --rm -e LOG_LEVEL=debug renovate --onboarding=false --require-config=optional
   ```

   Pour garder les logs dans un fichier (`renovate.log` est ignoré par git), ajouter `2>&1 | tee renovate.log` à la commande.

5. Lancer pour de vrai (crée des branches et des PR) :

   ```bash
   docker compose run --rm renovate --dry-run=false
   ```

Pour GitHub Enterprise Server, ajouter `RENOVATE_ENDPOINT=https://github.example.com/api/v3/` dans `.env`.

## 3. Analyser un dossier local

Pour voir ce que Renovate trouverait dans un projet de ta machine, **sans token ni dépôt distant**. À lancer **depuis le dossier du projet à analyser**, qu'il soit un dépôt git ou non :

```bash
docker run --rm -v "$PWD:/work:ro" -w /work -e LOG_LEVEL=debug renovate/renovate:45 --platform=local
```

Les mises à jour trouvées sont dans le bloc `packageFiles with updates`. **Sans `LOG_LEVEL=debug`, elles n'apparaissent pas.** Pour ne garder que l'essentiel :

```bash
docker run --rm -v "$PWD:/work:ro" -w /work -e LOG_LEVEL=debug renovate/renovate:45 --platform=local | grep -E '"(depName|currentValue|newValue|updateType)"'
```

Pour lister seulement les dépendances détectées, sans chercher de nouvelles versions, ajouter `--dry-run=extract`.

Pour valider le `renovate.json` du projet :

```bash
docker run --rm -v "$PWD:/work:ro" -w /work renovate/renovate:45 renovate-config-validator
```

Limites de ce mode : pas de branche ni de PR, presets `local>` non résolus, `baseBranchPatterns` ignoré.

## 4. Dépôts Bitbucket

Les identifiants et leurs droits sont dans le [README principal](../README.md#bitbucket-cloud). Utiliser un fichier séparé, `.env.bitbucket`, pour ne pas mélanger avec GitHub.

**Bitbucket Cloud** : le token d'API va dans `RENOVATE_PASSWORD`, pas dans `RENOVATE_TOKEN`.

```dotenv
RENOVATE_PLATFORM=bitbucket
RENOVATE_USERNAME=YOUR_ATLASSIAN_EMAIL
RENOVATE_PASSWORD=YOUR_BITBUCKET_API_TOKEN
RENOVATE_GITHUB_COM_TOKEN=YOUR_GITHUB_TOKEN
LOG_LEVEL=info
```

**Bitbucket Data Center / Server** : ajouter `RENOVATE_USERNAME` si le compte ne s'appelle pas `renovate-bot`.

```dotenv
RENOVATE_PLATFORM=bitbucket-server
RENOVATE_ENDPOINT=https://bitbucket.example.com
RENOVATE_TOKEN=YOUR_HTTP_ACCESS_TOKEN
RENOVATE_GITHUB_COM_TOKEN=YOUR_GITHUB_TOKEN
LOG_LEVEL=info
```

`RENOVATE_GITHUB_COM_TOKEN` sert à récupérer les notes de version sur github.com sans atteindre la limite d'API. Un accès en lecture seule suffit.

Ces commandes n'utilisent pas `config.js`, qui est réglé pour GitHub. Le dépôt est donné à la fin, sous la forme `workspace/repo` (Cloud) ou `PROJET/repo` (Data Center).

Simuler :

```bash
docker run --rm --env-file .env.bitbucket renovate/renovate:45 --dry-run=full mon-workspace/mon-repo
```

Lancer pour de vrai :

```bash
docker run --rm --env-file .env.bitbucket renovate/renovate:45 mon-workspace/mon-repo
```

Sur Bitbucket Cloud, le *Dependency Dashboard* n'est pas disponible, car il repose sur les issues.

## 5. Autres façons de lancer Renovate

Docker Compose est la méthode configurée dans ce dossier. Les options de Renovate sont les mêmes avec les autres façons de le lancer ; les exemples ci-dessous utilisent `--platform=local`.

### Docker seul

Aucune version de Node à gérer :

```bash
docker run --rm -v "$PWD:/work:ro" -w /work -e LOG_LEVEL=debug renovate/renovate:45 --platform=local
```

Deux variantes d'image :

- `renovate/renovate:45` installe les outils (npm, Poetry, Gradle...) à la demande ;
- `renovate/renovate:45-full` les contient déjà, mais pèse plusieurs Go.

### npx

Renovate 45 demande Node 24 (≥ 24.22.3) ou 26 (≥ 26.13.1). Cette commande fournit Node 24 sans changer la version installée :

```bash
LOG_LEVEL=debug npx --yes -p node@24 -p renovate@45 renovate --platform=local
```

### Installation npm globale

Avec une version de Node compatible active :

```bash
npm install -g renovate@45
```

```bash
LOG_LEVEL=debug renovate --platform=local
```

Avec npm ou npx, les outils nécessaires aux lockfiles (pnpm, yarn, Poetry...) doivent être installés sur la machine.

### Image Docker personnalisée

Pour embarquer `config.js` dans l'image :

```dockerfile
FROM renovate/renovate:45
COPY config.js /usr/src/app/config.js
```

```bash
docker build -t renovate-local .
```

```bash
docker run --rm --env-file .env renovate-local
```

Ne jamais copier `.env` ou un token dans l'image.

## 6. Ce qui se passe au premier lancement

Si le dépôt n'a pas de configuration Renovate, la première exécution ouvre seulement une PR « Configure Renovate » qui ajoute `renovate.json`. Il faut la merger, **puis relancer la commande** pour obtenir les PR de mise à jour.

Renovate s'arrête à la fin de chaque exécution. Pour qu'il repasse régulièrement, utiliser plutôt [GitHub Actions](../renovate-github-actions/README.md), [Kubernetes](../renovate-k8s/README.md) ou [Renovate CE](../renovate-ce/README.md).

## 7. Dépannage

| Symptôme | Piste |
|---|---|
| `env file ... .env not found` | Le fichier `.env` doit se trouver dans ce dossier, à côté de `compose.yaml` |
| Aucune mise à jour affichée en mode local | Ajouter `LOG_LEVEL=debug` |
| Erreur d'authentification | Vérifier le token, ses droits, et l'absence de guillemets dans le fichier d'environnement |
| Seule la PR « Configure Renovate » apparaît | Normal au premier lancement, voir ci-dessus |
| Aucun dépôt analysé | Topic `renovate` absent, `autodiscoverFilter` inadapté, ou token sans accès |
| Limite d'API GitHub atteinte | Définir `RENOVATE_GITHUB_COM_TOKEN` |
| Moteur Node non supporté | Utiliser Docker, ou la commande npx avec `node@24` |

## 8. Sécurité

- Ne jamais committer `.env` ni `.env.bitbucket` : le `.gitignore` du dépôt les exclut.
- Ne pas passer de token avec `--token=` : il resterait dans l'historique du shell.

## Références

- [Plateforme `local`](https://docs.renovatebot.com/modules/platform/local/)
- [GitHub](https://docs.renovatebot.com/modules/platform/github/), [Bitbucket Cloud](https://docs.renovatebot.com/modules/platform/bitbucket/), [Bitbucket Data Center](https://docs.renovatebot.com/modules/platform/bitbucket-server/)
- [Options de `renovate.json`](https://docs.renovatebot.com/configuration-options/) et [options globales](https://docs.renovatebot.com/self-hosted-configuration/)
