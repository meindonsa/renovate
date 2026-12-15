# Renovate en local

Lancer [Renovate](https://docs.renovatebot.com/) depuis sa machine, sur un dossier local ou sur un dépôt GitHub / Bitbucket.

- [Démarrage rapide](#démarrage-rapide--tester-un-dépôt-github)
- [Lancer avec GitHub Actions](#lancer-avec-github-actions)
- [Choisir son mode](#choisir-son-mode)
- [Façons de lancer Renovate](#façons-de-lancer-renovate)
- [Analyser un dossier local](#analyser-un-dossier-local)
- [Projet sur GitHub](#projet-sur-github)
- [Projet sur Bitbucket](#projet-sur-bitbucket)
- [Dépannage](#dépannage)

## Démarrage rapide : tester un dépôt GitHub

1. Copier `.env.example` vers `.env` et y mettre le token GitHub.

2. Pour chaque dépôt à analyser : le sélectionner dans le token, et lui ajouter le topic `renovate` sur GitHub (roue dentée à côté de *About*). Renovate découvre seul ces dépôts (`autodiscover`), dans la limite du filtre `autodiscoverFilter` de `config.js`.

3. Simuler (aucune branche ni PR créée) :

   ```bash
   docker compose run --rm renovate
   ```

   Si le dépôt n'a pas encore de `renovate.json`, la simulation n'annonce que la PR de configuration. Pour voir les mises à jour elles-mêmes :

   ```bash
   docker compose run --rm -e LOG_LEVEL=debug renovate --onboarding=false --require-config=optional
   ```

4. Lancer pour de vrai (crée des branches et des PR) :

   ```bash
   docker compose run --rm renovate --dry-run=false
   ```

## Lancer avec GitHub Actions

Le workflow `.github/workflows/renovate.yml` lance Renovate toutes les 4 heures avec le même `config.js`. Le fichier `.env` n'est pas utilisé : le token vient d'un secret du dépôt.

1. Dans *Settings → Secrets and variables → Actions*, créer le secret `DEMO_RENOVATE_TOKEN` avec le token GitHub comme valeur.
2. Pour un lancement immédiat : onglet *Actions → Renovate → Run workflow*.

Tant que `config.js` contient `dryRun: 'full'`, le workflow ne fait que simuler.

## Choisir son mode

« En local » peut vouloir dire deux choses : Renovate tourne toujours sur ta machine, mais la cible change.

| Mode | Cible | Token | Écrit quelque chose ? |
|---|---|---|---|
| `--platform=local` | le dossier courant | facultatif | non |
| `--platform=<plateforme> --dry-run=full` | un dépôt distant | obligatoire | non, les PR sont seulement journalisées |
| `--platform=<plateforme>` | un dépôt distant | obligatoire | **oui, branches et PR** |

## Façons de lancer Renovate

Les exemples utilisent `--platform=local`. Les options sont les mêmes quelle que soit la méthode.

### 1. Docker (recommandé)

Aucune version de Node à gérer.

```bash
docker run --rm -v "$PWD:/work:ro" -w /work -e LOG_LEVEL=debug renovate/renovate:45 --platform=local
```

Deux variantes d'image :

- `renovate/renovate:45` installe les outils (npm, Poetry, Gradle...) à la demande ;
- `renovate/renovate:45-full` les contient déjà, mais pèse plusieurs Go.

### 2. npx

Renovate 45 demande Node 24 (≥ 24.22.3) ou 26 (≥ 26.13.1). Cette commande fournit Node 24 sans changer la version installée :

```bash
LOG_LEVEL=debug npx --yes -p node@24 -p renovate@45 renovate --platform=local
```

### 3. Installation npm globale

Avec une version de Node compatible active :

```bash
npm install -g renovate@45
```

```bash
LOG_LEVEL=debug renovate --platform=local
```

Avec npm ou npx, les outils nécessaires aux lockfiles (pnpm, yarn, Poetry...) doivent être installés sur la machine.

### 4. Docker Compose

C'est la méthode configurée dans ce dépôt, avec `config.js` et `compose.yaml`. Voir le [démarrage rapide](#démarrage-rapide--tester-un-dépôt-github).

### 5. Image Docker personnalisée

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

## Analyser un dossier local

À lancer **depuis le dossier du projet à analyser**, qu'il soit un dépôt git ou non :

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

## Projet sur GitHub

### 1. Créer le token

| Type | Droits |
|---|---|
| Classique | `repo`, et `workflow` pour mettre à jour les GitHub Actions |
| Fine-grained | *Contents*, *Pull requests*, *Issues*, *Commit statuses*, *Workflows* en lecture/écriture ; *Dependabot alerts* et *Members* (organisation) en lecture |

### 2. Renseigner `.env`

Copier `.env.example` vers `.env`, puis le compléter :

```dotenv
RENOVATE_PLATFORM=github
RENOVATE_TOKEN=YOUR_TOKEN
LOG_LEVEL=info
```

Pas de guillemets autour des valeurs : `docker run --env-file` les garderait dans la valeur.

Pour GitHub Enterprise Server, ajouter `RENOVATE_ENDPOINT=https://github.example.com/api/v3/`.

### 3. Simuler

```bash
docker run --rm --env-file .env renovate/renovate:45 --dry-run=full mon-compte/mon-repo
```

### 4. Lancer pour de vrai

```bash
docker run --rm --env-file .env renovate/renovate:45 mon-compte/mon-repo
```

Voir ensuite [Ce qui se passe au premier lancement](#ce-qui-se-passe-au-premier-lancement).

## Projet sur Bitbucket

Deux produits, deux configurations :

| | Bitbucket Cloud (`bitbucket.org`) | Bitbucket Data Center / Server |
|---|---|---|
| `RENOVATE_PLATFORM` | `bitbucket` | `bitbucket-server` |
| Authentification | email Atlassian + token d'API | token d'accès HTTP |
| `RENOVATE_ENDPOINT` | inutile | obligatoire |
| Nom du dépôt | `workspace/repo` | `PROJET/repo` |

Utiliser un fichier séparé, `.env.bitbucket`, pour ne pas mélanger avec GitHub.

### Bitbucket Cloud

1. Créer un [token d'API](https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token/) avec ces scopes :
   - `read:repository:bitbucket` et `write:repository:bitbucket`
   - `read:pullrequest:bitbucket` et `write:pullrequest:bitbucket`
   - `read:user:bitbucket`
   - `read:workspace:bitbucket`

2. Créer `.env.bitbucket`. Le token va dans `RENOVATE_PASSWORD`, pas dans `RENOVATE_TOKEN` :

   ```dotenv
   RENOVATE_PLATFORM=bitbucket
   RENOVATE_USERNAME=YOUR_ATLASSIAN_EMAIL
   RENOVATE_PASSWORD=YOUR_BITBUCKET_API_TOKEN
   RENOVATE_GITHUB_COM_TOKEN=YOUR_GITHUB_TOKEN
   LOG_LEVEL=info
   ```

### Bitbucket Data Center / Server

1. Créer un token d'accès HTTP avec un droit d'écriture sur le dépôt.

2. Créer `.env.bitbucket` :

   ```dotenv
   RENOVATE_PLATFORM=bitbucket-server
   RENOVATE_ENDPOINT=https://bitbucket.example.com
   RENOVATE_TOKEN=YOUR_HTTP_ACCESS_TOKEN
   RENOVATE_GITHUB_COM_TOKEN=YOUR_GITHUB_TOKEN
   LOG_LEVEL=info
   ```

   Ajouter `RENOVATE_USERNAME` si le compte ne s'appelle pas `renovate-bot`.

### Lancer (Cloud ou Data Center)

`RENOVATE_GITHUB_COM_TOKEN` sert à récupérer les notes de version sur github.com sans atteindre la limite d'API. Un accès en lecture seule suffit.

Simuler :

```bash
docker run --rm --env-file .env.bitbucket renovate/renovate:45 --dry-run=full mon-workspace/mon-repo
```

Lancer pour de vrai :

```bash
docker run --rm --env-file .env.bitbucket renovate/renovate:45 mon-workspace/mon-repo
```

Sur Bitbucket Cloud, le *Dependency Dashboard* n'est pas disponible, car il repose sur les issues.

## Ce qui se passe au premier lancement

Si le dépôt n'a pas de configuration Renovate, la première exécution ouvre seulement une PR « Configure Renovate » qui ajoute `renovate.json`. Il faut la merger, **puis relancer la commande** pour obtenir les PR de mise à jour.

Pour simuler directement les mises à jour sur un dépôt sans configuration :

```bash
docker run --rm --env-file .env renovate/renovate:45 --dry-run=full --onboarding=false --require-config=optional mon-compte/mon-repo
```

Renovate s'arrête à la fin de chaque exécution : il faut le relancer (à la main, par cron ou en CI) pour mettre à jour les PR.

## Dépannage

| Symptôme | Piste |
|---|---|
| Aucune mise à jour affichée en mode local | Ajouter `LOG_LEVEL=debug` |
| Erreur d'authentification | Vérifier le token, ses droits, et l'absence de guillemets dans le fichier d'environnement |
| Seule la PR « Configure Renovate » apparaît | Normal au premier lancement, voir ci-dessus |
| Limite d'API GitHub atteinte | Définir `RENOVATE_GITHUB_COM_TOKEN` |
| Moteur Node non supporté | Utiliser Docker, ou la commande npx avec `node@24` |

## Sécurité

- Ne jamais committer `.env` ni `.env.bitbucket` : ils sont déjà dans `.gitignore`.
- Ne pas passer de token avec `--token=` : il resterait dans l'historique du shell.

## Références

- [Plateforme `local`](https://docs.renovatebot.com/modules/platform/local/)
- [GitHub](https://docs.renovatebot.com/modules/platform/github/), [Bitbucket Cloud](https://docs.renovatebot.com/modules/platform/bitbucket/), [Bitbucket Data Center](https://docs.renovatebot.com/modules/platform/bitbucket-server/)
- [Options de `renovate.json`](https://docs.renovatebot.com/configuration-options/) et [options globales](https://docs.renovatebot.com/self-hosted-configuration/)
