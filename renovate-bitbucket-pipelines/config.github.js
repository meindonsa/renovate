// Configuration globale du bot pour les dépôts GitHub.
// Le token est dans la variable sécurisée BOT_GITHUB_TOKEN, jamais ici.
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
