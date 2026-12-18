// Configuration du bot pour Bitbucket Cloud.
// Les identifiants sont dans le Secret « renovate-bitbucket-env », jamais ici.
module.exports = {
  platform: 'bitbucket',

  // Dépôts à analyser. Le filtre par topic n'existe pas sur Bitbucket.
  repositories: ['mon-workspace/mon-repo'],

  // Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
  // dependencyDashboardApproval, les PR attendraient un accord impossible à donner.
  // L'accord se donne une fois par dépôt, en mergeant la PR « Configure Renovate ».

  // 'full' : simulation, rien n'est créé sur Bitbucket. null : exécution réelle.
  dryRun: 'full',
};
