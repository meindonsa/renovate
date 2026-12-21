// Configuration globale du bot. Le token est dans .env, jamais ici.
module.exports = {
  platform: 'github',

  // Analyse les dépôts de ce compte qui portent le topic GitHub « renovate ».
  // Le topic est nécessaire : un token voit aussi tous les dépôts publics.
  autodiscover: true,
  autodiscoverFilter: ['meindonsa/*'],
  autodiscoverTopics: ['renovate'],

  // Simulation par défaut : aucune branche ni PR n'est créée.
  // Pour lancer pour de vrai : docker compose run --rm renovate --dry-run=false
  dryRun: 'full',
};
