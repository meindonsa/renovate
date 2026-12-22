// Configuration globale du bot. Le token est dans le Secret « renovate-env », jamais ici.
module.exports = {
  platform: 'github',

  // Analyse les dépôts de ce compte qui portent le topic GitHub « renovate ».
  autodiscover: true,
  autodiscoverFilter: ['meindonsa/*'],
  autodiscoverTopics: ['renovate'],

  extends: ['config:recommended'],

  // Pas de PR de configuration : un renovate.json dans le dépôt reste possible.
  onboarding: false,
  requireConfig: 'optional',

  // Lister les mises à jour dans une issue et attendre l'accord avant chaque PR.
  dependencyDashboard: { enabled: true },
  dependencyDashboardApproval: true,

  // 'full' : simulation, rien n'est créé sur GitHub. null : exécution réelle.
  dryRun: 'full',
};
