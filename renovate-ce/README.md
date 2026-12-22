# Manuel : Renovate Community Edition

Installer un serveur Renovate qui tourne en continu pour des dépôts **GitHub** et **Bitbucket**, **sur sa machine avec ngrok** ou **sur un VPS**.

1. [Comprendre l'ensemble](#1-comprendre-lensemble)
2. [Prérequis](#2-prérequis)
3. [Préparer les fichiers](#3-préparer-les-fichiers)
4. [Choisir l'adresse publique](#4-choisir-ladresse-publique)
5. [Créer la GitHub App](#5-créer-la-github-app)
6. [Compléter `.env`](#6-compléter-env)
7. [Mode local avec ngrok](#7-mode-local-avec-ngrok)
8. [Mode VPS](#8-mode-vps)
9. [Vérifier l'installation](#9-vérifier-linstallation)
10. [Passer de la simulation au réel](#10-passer-de-la-simulation-au-réel)
11. [Utilisation quotidienne](#11-utilisation-quotidienne)
12. [Passer du local au VPS](#12-passer-du-local-au-vps)
13. [Maintenance](#13-maintenance)
14. [Dépannage](#14-dépannage)
15. [Sécurité](#15-sécurité)
16. [Ajouter Bitbucket](#16-ajouter-bitbucket)

**Parcours :** suivre les étapes 1 à 6, puis l'étape 7 **ou** 8, puis les étapes 9 et 10. Ces étapes installent GitHub ; pour Bitbucket, continuer avec l'[étape 16](#16-ajouter-bitbucket).

---

## 1. Comprendre l'ensemble

```text
GitHub ── webhook HTTPS ──> ngrok (local)  ──┐
                       ou   VPS, port 443  ──┴─> Caddy ── /webhook ──> Renovate CE
                                                                           │
GitHub <────────────── issues, branches, PR ───────────────────────────────┘
```

- **Renovate CE** analyse les dépôts toutes les heures et réagit aux webhooks.
- **Caddy** est la seule porte d'entrée. Il transmet `/webhook` et répond 404 au reste. Sur le VPS, il gère aussi le certificat HTTPS.
- **ngrok** donne une adresse publique à une machine qui n'en a pas.
- **La GitHub App** est l'identité du bot. Renovate agit sur les dépôts où elle est installée.

Le cycle, avec la configuration fournie :

1. Renovate compare les versions et liste les mises à jour dans une issue, le *Dependency Dashboard*.
2. Tu coches une mise à jour dans l'issue.
3. GitHub envoie un webhook, et Renovate crée la PR.

### GitHub et Bitbucket

Un serveur Renovate CE ne gère qu'**une seule plateforme**, et Renovate CE ne prend pas en charge Bitbucket Cloud. Chaque Bitbucket est donc un service ajouté à côté du serveur GitHub :

| | GitHub | Bitbucket Data Center | Bitbucket Cloud (bitbucket.org) |
|---|---|---|---|
| Service | `renovate-ce` | `renovate-ce-bitbucket`, un second serveur CE | `renovate-bitbucket-cloud`, le Renovate **open source** |
| Fichier à activer | `compose.yaml` | `compose.bitbucket-server.yaml` | `compose.bitbucket-cloud.yaml` |
| Déclenchement | webhooks et toutes les heures | webhooks et toutes les heures | toutes les heures seulement |
| Accord avant les PR | case à cocher dans l'issue | merge de la PR « Configure Renovate » | merge de la PR « Configure Renovate » |
| Licence Mend | oui | oui | non |

Si **tous** les dépôts sont sur Bitbucket Cloud, Renovate CE n'apporte rien : préférer [Kubernetes](../renovate-k8s/README.md) ou [Bitbucket Pipelines](../renovate-bitbucket-pipelines/README.md).

### Local ou VPS ?

| | Local + ngrok | VPS |
|---|---|---|
| Usage conseillé | essayer | utiliser durablement |
| Disponibilité | quand la machine est allumée | permanente |
| À prévoir | un compte ngrok | un VPS et un nom de domaine |
| HTTPS | fourni par ngrok | fourni par Caddy |

### Les fichiers

| Fichier | Rôle |
|---|---|
| `compose.yaml` | Renovate CE et Caddy, communs aux deux modes |
| `compose.ngrok.yaml` | ajoute ngrok |
| `compose.vps.yaml` | ouvre les ports 80 et 443, active HTTPS |
| `compose.bitbucket-server.yaml`, `compose.bitbucket-cloud.yaml` | ajoutent [Bitbucket](#16-ajouter-bitbucket) |
| `Caddyfile` | ne laisse passer que `/webhook` et `/webhook/bitbucket` |
| `config.js` | comportement de Renovate pour GitHub |
| `config.bitbucket-server.js`, `config.bitbucket-cloud.js` | comportement de Renovate pour Bitbucket |
| `.env.example` | modèle des réglages et secrets |

## 2. Prérequis

**Dans les deux cas**

- Docker avec Compose v2 (`docker compose version`)
- Le droit de créer une GitHub App sur le compte ou l'organisation
- Les *Issues* activées sur les dépôts à suivre

**En local** : un compte [ngrok](https://dashboard.ngrok.com/signup), gratuit.

**Sur un VPS**

- Ubuntu ou Debian, avec un accès SSH et `sudo`
- Un nom de domaine ou sous-domaine, par exemple `renovate.example.com`
- À titre indicatif, 2 vCPU, 4 Go de RAM et 20 Go de disque pour quelques dépôts

> **Un seul Renovate par dépôt.** Avant d'installer l'App sur un dépôt, vérifier qu'aucun autre Renovate ne le traite (GitHub Actions, cron, app Mend). Deux instances se gêneraient sur les mêmes branches et issues.

## 3. Préparer les fichiers

Sur la machine qui fera tourner Renovate (la tienne, ou le VPS après l'[étape 8.1](#81-préparer-le-serveur)), dans le dossier `renovate-ce` :

```bash
cp .env.example .env
```

```bash
chmod 600 .env
```

Générer deux secrets différents, en lançant cette commande deux fois :

```bash
openssl rand -hex 32
```

Mettre le premier dans `WEBHOOK_SECRET` et le second dans `API_SECRET`.

### La licence

1. Lire les [conditions de Mend](https://www.mend.io/terms-of-service/). Pour les accepter, mettre `MEND_RNV_ACCEPT_TOS=y`.
2. Renseigner `MEND_RNV_LICENSE_KEY` :
   - **jusqu'à 10 dépôts** : copier la clé publique donnée dans la [documentation de Mend](https://github.com/mend/renovate-ce-ee/blob/main/docs/setup-for-github.md#essential-configuration-for-mend-renovate-server) ;
   - **au-delà** : demander une clé gratuite avec le [formulaire Mend](https://www.mend.io/mend-renovate-community/).

## 4. Choisir l'adresse publique

GitHub la demande à l'étape suivante.

- **ngrok** : dans le [tableau de bord](https://dashboard.ngrok.com/domains), relever le domaine attribué au compte, par exemple `mon-domaine.ngrok-free.dev`. L'adresse du webhook sera `https://mon-domaine.ngrok-free.dev/webhook`.
- **VPS** : l'adresse sera `https://renovate.example.com/webhook`, avec ton propre domaine.

## 5. Créer la GitHub App

### 5.1 Ouvrir le formulaire

- Compte personnel : [github.com/settings/apps/new](https://github.com/settings/apps/new)
- Organisation : *Settings → Developer settings → GitHub Apps → New GitHub App*

### 5.2 Remplir les champs

| Champ | Valeur |
|---|---|
| GitHub App name | un nom unique, par exemple `renovate-moncompte` (« Renovate » est déjà pris) |
| Homepage URL | n'importe quelle URL, par exemple celle de ton profil GitHub |
| Webhook → Active | coché |
| Webhook URL | l'adresse de l'étape 4, **avec `/webhook`** |
| Webhook secret | la valeur de `WEBHOOK_SECRET` |
| SSL verification | activée |

### 5.3 Permissions

**Repository permissions**

| Permission | Accès |
|---|---|
| Administration | Read-only |
| Checks | Read and write |
| Commit statuses | Read and write |
| Contents | Read and write |
| Dependabot alerts | Read-only (facultatif, pour les alertes de sécurité) |
| Issues | Read and write |
| Metadata | Read-only |
| Pull requests | Read and write |
| Workflows | Read and write |

**Organization permissions** : *Members* en Read-only.

### 5.4 Événements

Dans *Subscribe to events*, cocher : **Security advisory, Check run, Check suite, Issues, Pull request, Push, Repository, Status**.

*Issues* est indispensable pour réagir aux cases cochées. Un événement n'apparaît dans la liste qu'une fois la permission correspondante accordée.

### 5.5 Créer et récupérer la clé

1. Dans *Where can this GitHub App be installed?*, choisir **Only on this account**, puis créer l'App.
2. Relever l'**App ID** (un nombre, à ne pas confondre avec le *Client ID*).
3. Dans *Private keys*, cliquer sur **Generate a private key**. Un fichier `.pem` est téléchargé.

### 5.6 Installer l'App

Dans *Install App*, choisir le compte, puis **Only select repositories** et sélectionner un premier dépôt, par exemple `toolbox-config`. D'autres pourront être ajoutés ensuite.

## 6. Compléter `.env`

Mettre l'App ID dans `GITHUB_APP_ID`.

Placer le fichier `.pem` dans le dossier sous le nom `cle.pem`, puis l'enregistrer dans `.env` sur une seule ligne :

```bash
sed -i "s|^GITHUB_APP_KEY=.*|GITHUB_APP_KEY=base64://$(base64 -w0 < cle.pem)|" .env
```

Ranger ensuite le `.pem` dans un gestionnaire de mots de passe et le supprimer du dossier. (`sed -i` et `base64 -w0` sont les syntaxes Linux.)

| Variable | Local | VPS |
|---|---|---|
| `COMPOSE_FILE` | `compose.yaml:compose.ngrok.yaml` | `compose.yaml:compose.vps.yaml` |
| `MEND_RNV_ACCEPT_TOS`, `MEND_RNV_LICENSE_KEY` | oui | oui |
| `GITHUB_APP_ID`, `GITHUB_APP_KEY` | oui | oui |
| `WEBHOOK_SECRET`, `API_SECRET` | oui | oui |
| `NGROK_AUTHTOKEN`, `NGROK_DOMAIN` | oui | vide |
| `DOMAIN` | vide | oui |
| `RENOVATE_DRY_RUN` | `full` au début | `full` au début |

Grâce à `COMPOSE_FILE`, les commandes `docker compose` sont les mêmes dans les deux modes.

## 7. Mode local avec ngrok

1. Copier l'[authtoken ngrok](https://dashboard.ngrok.com/get-started/your-authtoken) dans `NGROK_AUTHTOKEN`.
2. Mettre le domaine de l'étape 4 dans `NGROK_DOMAIN`, **sans `https://`**.
3. Vérifier la configuration. Aucun message signifie que tout est correct :

   ```bash
   docker compose config -q
   ```

4. Démarrer. Le premier lancement télécharge environ 750 Mo :

   ```bash
   docker compose up -d
   ```

5. Ouvrir [localhost:4040](http://localhost:4040) : l'interface de ngrok affiche chaque webhook reçu.

Si la machine s'éteint, les webhooks envoyés pendant ce temps sont perdus, mais l'analyse horaire rattrape le retard au redémarrage.

Passer à l'[étape 9](#9-vérifier-linstallation).

## 8. Mode VPS

### 8.1 Préparer le serveur

Se connecter :

```bash
ssh utilisateur@IP_DU_VPS
```

Installer Docker en suivant la documentation officielle pour [Ubuntu](https://docs.docker.com/engine/install/ubuntu/) ou [Debian](https://docs.docker.com/engine/install/debian/), puis vérifier :

```bash
sudo docker compose version
```

Pour se passer de `sudo` devant `docker`, ajouter l'utilisateur au groupe puis se reconnecter. Ce groupe donne des droits équivalents à root :

```bash
sudo usermod -aG docker $USER
```

### 8.2 Configurer le DNS

Chez le gestionnaire du domaine, créer un enregistrement **A** pour `renovate.example.com` vers l'IPv4 du VPS. N'ajouter un enregistrement AAAA que si l'IPv6 du VPS fonctionne.

Vérifier que la réponse est bien l'IP du VPS :

```bash
getent hosts renovate.example.com
```

### 8.3 Ouvrir le pare-feu

Autoriser SSH **avant** d'activer le pare-feu, sous peine de perdre l'accès. Si SSH n'utilise pas le port 22, remplacer `OpenSSH` par ce port, par exemple `2222/tcp`.

```bash
sudo ufw allow OpenSSH
```

```bash
sudo ufw allow 80/tcp
```

```bash
sudo ufw allow 443/tcp
```

```bash
sudo ufw enable
```

Si l'hébergeur a son propre pare-feu, y ouvrir aussi 80 et 443. Le port 80 sert à obtenir le certificat HTTPS.

Le port 8080 n'est pas à ouvrir : il n'écoute que sur `127.0.0.1`.

### 8.4 Copier le dossier

Depuis ta machine, dans le dossier parent de `renovate-ce` :

```bash
rsync -av --exclude .env --exclude '*.pem' renovate-ce/ utilisateur@IP_DU_VPS:renovate-ce/
```

Un `git clone` du dépôt convient aussi. Sur le VPS, aller dans `renovate-ce` et faire les étapes [3](#3-préparer-les-fichiers) à [6](#6-compléter-env).

### 8.5 Démarrer

1. Dans `.env`, commenter la ligne `COMPOSE_FILE` de ngrok et activer celle du VPS.
2. Mettre le domaine dans `DOMAIN`, **sans `https://`**.
3. Vérifier, puis démarrer :

   ```bash
   docker compose config -q
   ```

   ```bash
   docker compose up -d
   ```

4. Suivre l'obtention du certificat :

   ```bash
   docker compose logs -f caddy
   ```

Les conteneurs redémarrent seuls après un reboot du VPS, si le service Docker est activé au démarrage.

## 9. Vérifier l'installation

**1. Les conteneurs tournent.** `init-volumes` est absent de la liste, c'est normal : il s'arrête une fois son travail fait.

```bash
docker compose ps
```

**2. Le serveur répond :**

```bash
curl -i http://127.0.0.1:8080/health
```

**3. Il ne signale pas d'erreur de licence ou d'authentification :**

```bash
docker compose logs renovate-ce
```

**4. Seul `/webhook` est accessible de l'extérieur.** Cette commande, avec ton adresse publique, doit répondre 404 :

```bash
curl -i https://renovate.example.com/health
```

**5. GitHub joint le serveur.** Dans les réglages de l'App, *Advanced → Recent Deliveries* liste les envois. Le `ping` envoyé à la création de l'App a échoué si le serveur n'était pas démarré : cliquer sur **Redeliver** et vérifier que la réponse est un code 2xx.

**6. Le dépôt a été analysé.** Lister les journaux :

```bash
docker compose exec renovate-ce find /logs -name '*.log'
```

Afficher l'un d'eux :

```bash
docker compose exec renovate-ce cat /logs/mon-compte/mon-repo/NOM_DU_FICHIER.log
```

Les lignes `DRY-RUN` indiquent ce que Renovate aurait fait.

## 10. Passer de la simulation au réel

Au départ, `RENOVATE_DRY_RUN=full` : rien n'est écrit sur GitHub, pas même l'issue. Quand les journaux sont satisfaisants :

1. Dans `.env`, vider la valeur :

   ```dotenv
   RENOVATE_DRY_RUN=
   ```

2. Appliquer (`docker compose restart` ne relit pas `.env`) :

   ```bash
   docker compose up -d
   ```

3. Attendre le prochain passage horaire, ou [lancer une analyse](#lancer-une-analyse-immédiatement).

L'issue *Dependency Dashboard* apparaît alors dans le dépôt. Aucune PR n'est créée tant qu'aucune case n'est cochée, sauf pour les correctifs de sécurité, si l'App a accès aux alertes Dependabot.

## 11. Utilisation quotidienne

### Valider une mise à jour

Cocher sa case dans l'issue. La PR arrive après le traitement du webhook, ou au plus tard après le passage horaire suivant.

L'issue est créée par le bot : GitHub peut donc t'en avertir par email, si tu suis le dépôt (*Watch*). Ses mises à jour ultérieures n'envoient pas d'email.

### Ajouter ou retirer un dépôt

Dans GitHub, *Settings → Applications → Installed GitHub Apps → Configure*. Si le dépôt ajouté n'est pas pris en compte, forcer une synchronisation avec l'API ci-dessous.

### Lancer une analyse immédiatement

L'API n'est accessible que depuis la machine qui héberge Renovate. Charger d'abord le secret, dans le dossier `renovate-ce` :

```bash
API_SECRET=$(grep '^API_SECRET=' .env | cut -d= -f2-)
```

Analyser un dépôt :

```bash
curl -X POST http://127.0.0.1:8080/system/v1/jobs/add -H "Authorization: Bearer $API_SECRET" -H "Content-Type: application/json" -d '{"repository":"mon-compte/mon-repo"}'
```

Resynchroniser la liste des dépôts :

```bash
curl -X POST http://127.0.0.1:8080/system/v1/sync -H "Authorization: Bearer $API_SECRET"
```

Voir l'état du serveur :

```bash
curl http://127.0.0.1:8080/system/v1/status -H "Authorization: Bearer $API_SECRET"
```

### Changer les règles

- **Pour tous les dépôts** : modifier `config.js`, puis recréer le conteneur :

  ```bash
  docker compose up -d --force-recreate renovate-ce
  ```

- **Pour un seul dépôt** : y ajouter un `renovate.json`.

Par exemple, pour n'exiger un accord que sur les versions majeures, remplacer `dependencyDashboardApproval: true` dans `config.js` par :

```js
  major: { dependencyDashboardApproval: true },
```

### Changer la fréquence

Modifier `MEND_RNV_CRON_JOB_SCHEDULER_ALL` dans `compose.yaml`, au format cron. Par exemple `"0 */4 * * *"` pour toutes les 4 heures, puis `docker compose up -d`.

## 12. Passer du local au VPS

Inutile de recréer l'App ni de copier la base : le serveur retrouve ses dépôts auprès de GitHub.

1. Arrêter l'instance locale, pour ne jamais avoir deux serveurs sur la même App :

   ```bash
   docker compose down
   ```

2. Installer le VPS ([étape 8](#8-mode-vps)) avec les mêmes `GITHUB_APP_ID`, `GITHUB_APP_KEY` et `WEBHOOK_SECRET`.
3. Dans les réglages de l'App, remplacer la *Webhook URL* par l'adresse du VPS.
4. Refaire les vérifications de l'[étape 9](#9-vérifier-linstallation).

## 13. Maintenance

### Mettre à jour Renovate CE

1. Lire les [notes de version](https://github.com/mend/renovate-ce-ee/releases), surtout pour un changement de version majeure.
2. Changer le tag de l'image dans `compose.yaml`, et dans les fichiers `compose.bitbucket-*.yaml` utilisés.
3. Appliquer :

   ```bash
   docker compose pull
   ```

   ```bash
   docker compose up -d
   ```

### Sauvegarder

L'essentiel est `.env` (dans un gestionnaire de mots de passe) et `config.js` (dans git). La base contient la file d'attente et l'historique ; les issues et les PR sont sur GitHub.

### Arrêter

```bash
docker compose down
```

Ajouter `-v` supprime aussi **définitivement** la base, les journaux et les certificats.

Les journaux d'analyse de plus de 30 jours sont effacés automatiquement.

## 14. Dépannage

| Symptôme | Piste |
|---|---|
| `required variable ... is missing a value` | Compléter cette variable dans `.env` |
| `renovate-ce` redémarre en boucle | Lire `docker compose logs renovate-ce` : souvent la licence, l'App ID ou la clé |
| Erreur d'authentification GitHub | Vérifier que c'est l'App ID et non le Client ID, et que la clé commence par `base64://` |
| Aucun dépôt trouvé | Vérifier que l'App est installée sur le dépôt, puis forcer une synchronisation |
| Webhook en 404 | L'URL doit finir exactement par `/webhook`, sans `/` final |
| Webhook en 401 ou 403 | `WEBHOOK_SECRET` différent de celui de l'App |
| Webhook en 502 | Renovate CE n'est pas démarré |
| ngrok ne démarre pas | Vérifier l'authtoken et le domaine, et qu'aucun autre tunnel n'utilise ce domaine |
| Pas de certificat sur le VPS | Vérifier le DNS et l'ouverture des ports 80 et 443, puis lire les logs de Caddy |
| `port is already allocated` | Un autre service occupe 80, 443, 8080 ou 4040 : l'arrêter ou changer le port |
| Issue absente | Simulation encore active, *Issues* désactivées sur le dépôt, ou aucune dépendance détectée |
| Une case cochée reste sans effet | Vérifier l'événement *Issues* de l'App et *Recent Deliveries* |
| Pas assez de détails dans les logs | Mettre `LOG_LEVEL=debug` dans `.env`, puis `docker compose up -d` |

Après un changement de permissions de l'App, GitHub demande d'**accepter** les nouvelles permissions sur l'installation.

## 15. Sécurité

- Ne jamais committer `.env` ni le `.pem`. Le `.gitignore` de ce dossier les exclut.
- En cas de fuite de la clé, en générer une nouvelle dans l'App, mettre à jour `.env`, puis supprimer l'ancienne.
- N'installer l'App que sur les dépôts utiles : elle peut y écrire.
- Ne traiter que des dépôts de confiance : Renovate peut exécuter les outils de build du projet, par exemple pour mettre à jour un wrapper Maven.
- Ne pas exposer le port 8080 : l'API peut révéler le nom des dépôts privés.
- Ne pas partager une sortie de `docker compose config` : elle contient les secrets en clair.
- Tenir à jour le VPS, Docker et les images.

## 16. Ajouter Bitbucket

Le serveur GitHub doit déjà fonctionner. Les deux variantes peuvent être activées ensemble. Bitbucket a sa propre simulation, `BITBUCKET_DRY_RUN`, active au départ.

Le *Dependency Dashboard* n'existe pas sur Bitbucket. **Ne pas y activer `dependencyDashboardApproval`** : les mises à jour attendraient un accord impossible à donner.

### 16.1 Bitbucket Cloud

1. Créer un token d'API : les droits sont dans le [README principal](../README.md#bitbucket-cloud).
2. Dans `config.bitbucket-cloud.js`, remplacer `mon-workspace/mon-repo` par les dépôts à analyser.
3. Dans `.env`, renseigner `BITBUCKET_CLOUD_EMAIL` (email Atlassian), `BITBUCKET_CLOUD_TOKEN` et, si possible, `GITHUB_COM_TOKEN`.
4. Ajouter le fichier à la fin de `COMPOSE_FILE`, par exemple :

   ```dotenv
   COMPOSE_FILE=compose.yaml:compose.vps.yaml:compose.bitbucket-cloud.yaml
   ```

5. Démarrer :

   ```bash
   docker compose up -d
   ```

6. Lire les logs :

   ```bash
   docker compose logs -f renovate-bitbucket-cloud
   ```

Un premier passage démarre aussitôt, puis un autre une heure après la fin du précédent. Pour en lancer un sans attendre :

```bash
docker compose restart renovate-bitbucket-cloud
```

### 16.2 Bitbucket Data Center

Le serveur Bitbucket et Renovate doivent pouvoir se joindre dans les deux sens.

1. Dans Bitbucket, un administrateur crée un compte `renovate-bot`, **sans droit d'administration** : sinon Renovate analyserait tous les dépôts.
2. Connecté avec ce compte, créer un token d'accès HTTP : *Project read* et *Repository write*.
3. Donner à `renovate-bot` le droit *Repository write* sur chaque dépôt ou projet à suivre. C'est ce qui choisit les dépôts analysés.
4. Dans `.env`, renseigner `BITBUCKET_SERVER_URL` (**avec le `/` final**), `BITBUCKET_SERVER_USER`, `BITBUCKET_SERVER_TOKEN` et, si possible, `GITHUB_COM_TOKEN`.
5. Ajouter `:compose.bitbucket-server.yaml` à la fin de `COMPOSE_FILE`, puis démarrer et recharger Caddy :

   ```bash
   docker compose up -d
   ```

   ```bash
   docker compose restart caddy
   ```

6. Dans chaque dépôt ou projet, *Settings → Webhooks → Create webhook* :

| Champ | Valeur |
|---|---|
| URL | l'adresse publique suivie de `/webhook/bitbucket`, par exemple `https://renovate.example.com/webhook/bitbucket` |
| Secret | la valeur de `WEBHOOK_SECRET` |
| Events | *Repository* : Push, Modified ; *Pull request* : Modified |

Sans webhook, les dépôts sont tout de même analysés toutes les heures. Un nouveau dépôt est détecté à la prochaine synchronisation, toutes les 4 heures par défaut.

L'[API](#lancer-une-analyse-immédiatement) de ce serveur répond sur le port **8081** au lieu de 8080, avec le même `API_SECRET`.

### 16.3 Passer au réel

1. Vérifier dans les logs les lignes `DRY-RUN`. Pour un dépôt sans `renovate.json`, elles n'annoncent que la PR « Configure Renovate ».
2. S'assurer qu'aucun autre Renovate ne traite ces dépôts.
3. Dans `.env`, vider `BITBUCKET_DRY_RUN=`, puis `docker compose up -d`.
4. Merger la PR « Configure Renovate » dans les dépôts voulus. Leurs mises à jour arrivent aux passages suivants.

### 16.4 Dépannage

| Symptôme | Piste |
|---|---|
| Cloud : `Repository has unknown error` | Regarder `statusCode` : 401, email ou token invalide ; 403, scope manquant ; 404, nom du dépôt inexact ou compte sans accès |
| Data Center : aucun dépôt trouvé | `renovate-bot` n'a pas le droit d'écriture sur le dépôt, ou la synchronisation n'a pas encore eu lieu |
| Data Center : tous les dépôts sont analysés | `renovate-bot` est administrateur |
| Data Center : webhook en 404 | URL inexacte, ou Caddy pas redémarré depuis le changement du `Caddyfile` |
| Data Center : webhook en 502 | `compose.bitbucket-server.yaml` absent de `COMPOSE_FILE`, ou serveur arrêté |

## Références

- [Présentation de Renovate CE](https://github.com/mend/renovate-ce-ee/blob/main/docs/overview.md)
- [Installation pour GitHub](https://github.com/mend/renovate-ce-ee/blob/main/docs/setup-for-github.md)
- [Installation pour Bitbucket Data Center](https://github.com/mend/renovate-ce-ee/blob/main/docs/setup-for-bitbucket-data-center.md)
- [Toutes les options du serveur](https://github.com/mend/renovate-ce-ee/blob/main/docs/configuration-options.md)
- [API](https://mend.github.io/renovate-ce-ee/api.html)
- [Options de `config.js` et `renovate.json`](https://docs.renovatebot.com/configuration-options/)
