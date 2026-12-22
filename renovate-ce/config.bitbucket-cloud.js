// Configuration du Renovate open source pour Bitbucket Cloud.
// Les identifiants et la simulation (BITBUCKET_DRY_RUN) sont dans .env, jamais ici.
module.exports = {
  platform: 'bitbucket',

  // Dépôts à analyser. Le filtre par topic n'existe pas sur Bitbucket.
  repositories: ['mon-workspace/mon-repo'],

  // Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
  // dependencyDashboardApproval, les PR attendraient un accord impossible à donner.
  // L'accord se donne une fois par dépôt, en mergeant la PR « Configure Renovate ».
};
