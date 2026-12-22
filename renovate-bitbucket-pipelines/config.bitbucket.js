// Configuration globale du bot pour les dépôts Bitbucket Cloud.
// Les identifiants sont dans les variables sécurisées du dépôt, jamais ici.
module.exports = {
  platform: 'bitbucket',

  // Dépôts à analyser. Le filtre par topic n'existe pas sur Bitbucket.
  repositories: ['mon-workspace/mon-repo'],

  // Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
  // dependencyDashboardApproval, les PR attendraient un accord impossible à donner.

  // 'full' : simulation, rien n'est créé sur Bitbucket. null : exécution réelle.
  dryRun: 'full',
};
