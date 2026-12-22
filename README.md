# Renovate : mises à jour automatiques des dépendances

Ce dépôt réunit cinq façons de faire tourner [Renovate](https://docs.renovatebot.com/) soi-même, chacune dans son dossier avec son propre manuel. Toutes ont une configuration pour **GitHub** et une pour **Bitbucket**.

- [Qu'est-ce que Renovate ?](#quest-ce-que-renovate-)
- [Les cinq méthodes](#les-cinq-méthodes)
- [Comparaison détaillée](#comparaison-détaillée)
- [Quelle méthode choisir ?](#quelle-méthode-choisir-)
- [Accès aux plateformes](#accès-aux-plateformes)
- [Organisation du dépôt](#organisation-du-dépôt)

## Qu'est-ce que Renovate ?

Renovate est un bot qui **repère les dépendances obsolètes** d'un dépôt et **propose leur mise à jour** sous forme de pull requests. Il gère la plupart des écosystèmes : Maven, npm, Docker, GitHub Actions, Python, Go, Terraform...

### Un passage de Renovate

1. **Connexion** : il se connecte à la plateforme (GitHub, Bitbucket...) et clone le dépôt.
2. **Extraction** : il lit les fichiers qui déclarent des dépendances avec leur version (`pom.xml`, `package.json`, `Dockerfile`...).
3. **Recherche** : il interroge les registres (Maven Central, npm, Docker Hub...) pour connaître les versions disponibles.
4. **Décision** : il applique ses règles (regroupements, versions ignorées, planning, accord préalable...).
5. **Action** : il crée une branche et une PR par mise à jour, avec les notes de version.

Il ne merge rien tout seul, sauf si on active `automerge`. Sans fichier de dépendances reconnu, il n'a rien à proposer.

### Deux niveaux de configuration

| | Rôle | Où |
|---|---|---|
| **Globale** | comment le bot tourne : plateforme, token, dépôts visés, simulation | les `config*.js` de chaque dossier de ce dépôt |
| **Par dépôt** | comment ce dépôt est mis à jour : regroupements, planning, `automerge` | un `renovate.json` dans le dépôt analysé |

### Valider avant chaque PR

Avec `dependencyDashboardApproval`, Renovate liste les mises à jour dans une issue, le *Dependency Dashboard*, et ne crée une PR que lorsqu'on coche sa case. Cette issue n'existe pas sur Bitbucket.

### Le point clé : un passage ou un serveur

Le Renovate open source fait **un passage, puis s'arrête**. Les quatre premières méthodes ci-dessous le relancent de façons différentes. Renovate CE, l'édition de Mend, est au contraire un **serveur permanent** qui réagit aux événements de la plateforme.

### GitHub et Bitbucket ensemble

Une exécution de Renovate, ou un serveur CE, ne gère qu'**une seule plateforme**. Chaque méthode a donc deux configurations séparées, une par plateforme. On peut n'en utiliser qu'une.

| | GitHub | Bitbucket |
|---|---|---|
| **Choix des dépôts** | topic `renovate` (ou App installée, avec CE) | liste dans la configuration (ou droits du bot, avec CE et Data Center) |
| **Accord avant les PR** | possible, dans une issue | impossible : l'accord se donne en mergeant les PR |

## Les cinq méthodes

| Méthode | Dossier | En une phrase |
|---|---|---|
| **Docker en local** | [`renovate-docker/`](renovate-docker/README.md) | Lancer Renovate à la main depuis sa machine, pour essayer ou tester une configuration |
| **GitHub Actions** | [`renovate-github-actions/`](renovate-github-actions/README.md) | Un workflow lance Renovate toutes les 4 heures sur les serveurs de GitHub |
| **Bitbucket Pipelines** | [`renovate-bitbucket-pipelines/`](renovate-bitbucket-pipelines/README.md) | Un pipeline planifié lance Renovate sur les serveurs d'Atlassian |
| **Kubernetes** | [`renovate-k8s/`](renovate-k8s/README.md) | Un CronJob lance Renovate toutes les heures dans un cluster |
| **Renovate CE** | [`renovate-ce/`](renovate-ce/README.md) | Un serveur Mend tourne en continu et réagit tout de suite aux webhooks |

## Comparaison détaillée

| | Docker en local | GitHub Actions | Bitbucket Pipelines | Kubernetes | Renovate CE |
|---|---|---|---|---|---|
| **Où ça tourne** | ta machine | serveurs de GitHub | serveurs d'Atlassian | ton cluster | ta machine (avec ngrok) ou un VPS |
| **Fonctionnement** | un passage par commande | un passage planifié | un passage planifié | un passage planifié | serveur permanent |
| **Fréquence** | à la main | toutes les 4 h | au choix : heure, jour ou semaine | toutes les heures | toutes les heures, plus les webhooks |
| **Case cochée dans l'issue** (GitHub) | traitée au prochain lancement | traitée au passage suivant | traitée au passage suivant | traitée au passage suivant | traitée tout de suite |
| **Plateformes configurées ici** | GitHub, Bitbucket, dossier local | GitHub, Bitbucket Cloud | Bitbucket Cloud, GitHub | GitHub, Bitbucket | GitHub, Bitbucket Data Center ; Bitbucket Cloud avec un Renovate open source à côté |
| **Authentification** | tokens dans `.env` et `.env.bitbucket` | tokens dans des secrets GitHub | tokens dans des variables sécurisées | tokens dans des Secrets Kubernetes | GitHub App, token Bitbucket |
| **Accès depuis Internet** | aucun | aucun | aucun | aucun | URL HTTPS publique pour les webhooks |
| **Infrastructure** | Docker | aucune | aucune | un cluster et `kubectl` | Docker, plus ngrok ou un VPS avec domaine |
| **Données conservées** | aucune | aucune | aucune | aucune | base SQLite et logs |
| **Licence** | open source (AGPL) | open source (AGPL) | open source (AGPL) | open source (AGPL) | Mend : clé publique jusqu'à 10 dépôts, gratuite au-delà sur demande |
| **Coût** | aucun | minutes Actions si le dépôt est privé | minutes de build du forfait | celui du cluster | celui du VPS, le cas échéant |
| **Accord par issue préconfiguré** (GitHub) | non | non, documenté en option | non, documenté en option | oui | oui |
| **Mise en place** | quelques minutes | quelques minutes | quelques minutes | une heure environ | la plus longue (GitHub App, webhook, HTTPS) |

Toutes démarrent en **simulation** : rien n'est créé sur les dépôts tant qu'on ne l'a pas changé dans la configuration.

## Quelle méthode choisir ?

- **Découvrir Renovate ou tester une configuration** : Docker en local.
- **L'automatiser simplement, surtout pour des dépôts GitHub** : GitHub Actions.
- **L'automatiser simplement, surtout pour des dépôts Bitbucket Cloud** : Bitbucket Pipelines.
- **Tu as déjà un cluster, ou des dépôts sur Bitbucket Data Center** : Kubernetes.
- **Voir les PR arriver dès qu'une case est cochée, sur GitHub** : Renovate CE.

> **Une seule méthode active par dépôt.** Deux Renovate sur le même dépôt se gêneraient sur les mêmes branches, issues et PR. Tester en simulation n'importe laquelle est sans risque ; avant de passer au réel, désactiver les autres.

## Accès aux plateformes

Docker, GitHub Actions, Bitbucket Pipelines et Kubernetes s'authentifient avec un token. Pour GitHub, Renovate CE utilise une GitHub App, décrite dans [son manuel](renovate-ce/README.md#5-créer-la-github-app).

### Token GitHub

| Type | Droits |
|---|---|
| Classique | `repo`, et `workflow` pour mettre à jour les GitHub Actions |
| Fine-grained | *Contents*, *Pull requests*, *Issues*, *Commit statuses*, *Workflows* en lecture/écriture ; *Dependabot alerts* et *Members* (organisation) en lecture |

Avec un token fine-grained, sélectionner les dépôts à analyser. *Dependabot alerts* permet à Renovate de traiter les failles de sécurité.

### Bitbucket Cloud

Créer un [token d'API](https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token/) avec ces scopes :

- `read:repository:bitbucket` et `write:repository:bitbucket`
- `read:pullrequest:bitbucket` et `write:pullrequest:bitbucket`
- `read:user:bitbucket`
- `read:workspace:bitbucket`

Renovate s'y connecte avec l'**email Atlassian** comme identifiant et ce token comme mot de passe.

### Bitbucket Data Center / Server

Créer un token d'accès HTTP avec un droit d'écriture sur les dépôts. Renovate a aussi besoin de l'URL du serveur.

### Bonnes pratiques

- Ne jamais committer de token : chaque méthode le garde hors du dépôt (`.env` ignoré par git, secret GitHub ou Kubernetes, variable sécurisée Bitbucket).
- Donner au token l'accès aux seuls dépôts utiles, avec une date d'expiration.
- Ne faire analyser que des dépôts de confiance : Renovate peut exécuter leurs outils de build.

## Organisation du dépôt

```text
.
├── README.md                    ce fichier
├── .github/workflows/
│   └── renovate.yml             workflow de la méthode GitHub Actions (GitHub l'exige ici)
├── renovate-docker/             Docker en local
├── renovate-github-actions/     configuration du workflow
├── renovate-bitbucket-pipelines/  modèle à copier dans un dépôt Bitbucket
├── renovate-k8s/                CronJobs Kubernetes : github/ et bitbucket/
└── renovate-ce/                 Renovate Community Edition
```

Chaque dossier a son `README.md` et ses propres fichiers de configuration, un par plateforme : modifier l'un ne change pas les autres.

## Références

- [Documentation de Renovate](https://docs.renovatebot.com/)
- [Liste des gestionnaires de dépendances pris en charge](https://docs.renovatebot.com/modules/manager/)
- [Options de `renovate.json`](https://docs.renovatebot.com/configuration-options/) et [options globales](https://docs.renovatebot.com/self-hosted-configuration/)
- [Exemples d'auto-hébergement](https://docs.renovatebot.com/examples/self-hosting/)
- [Renovate Community Edition](https://github.com/mend/renovate-ce-ee)
