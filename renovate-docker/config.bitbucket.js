// Configuration globale du bot pour Bitbucket Cloud.
// Les identifiants sont dans .env.bitbucket, jamais ici.
module.exports = {
  platform: 'bitbucket',

  // Dépôts à analyser. Le filtre par topic n'existe pas sur Bitbucket.
  repositories: ['mon-workspace/mon-repo'],

  // Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
  // dependencyDashboardApproval, les PR attendraient un accord impossible à donner.

  // Simulation par défaut : aucune branche ni PR n'est créée.
  // Pour lancer pour de vrai : docker compose run --rm bitbucket --dry-run=false
  dryRun: 'full',
};
