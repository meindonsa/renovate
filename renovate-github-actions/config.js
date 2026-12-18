// Configuration globale du bot pour GitHub Actions.
// Le token vient du secret DEMO_RENOVATE_TOKEN, jamais d'ici.
module.exports = {
  platform: 'github',

  // Analyse les dépôts de ce compte qui portent le topic GitHub « renovate ».
  // Le topic est nécessaire : un token voit aussi tous les dépôts publics.
  autodiscover: true,
  autodiscoverFilter: ['meindonsa/*'],
  autodiscoverTopics: ['renovate'],

  // 'full' : simulation, rien n'est créé sur GitHub. null : exécution réelle.
  dryRun: 'full',
};
