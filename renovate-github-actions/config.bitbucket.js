// Configuration globale du bot pour Bitbucket Cloud.
// Les identifiants viennent des secrets BITBUCKET_USERNAME et BITBUCKET_API_TOKEN, jamais d'ici.
module.exports = {
  platform: 'bitbucket',

  // Dépôts à analyser. Le filtre par topic n'existe pas sur Bitbucket.
  repositories: ['mon-workspace/mon-repo'],

  // Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
  // dependencyDashboardApproval, les PR attendraient un accord impossible à donner.

  // 'full' : simulation, rien n'est créé sur Bitbucket. null : exécution réelle.
  dryRun: 'full',
};
