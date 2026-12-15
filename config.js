// Configuration globale du bot. Le token est dans .env, jamais ici.
module.exports = {
  platform: 'github',

  // Analyse tous les dépôts accessibles au token, limités à ce compte.
  autodiscover: true,
  autodiscoverFilter: ['meindonsa/*'],

  // Simulation par défaut : aucune branche ni PR n'est créée.
  // Pour lancer pour de vrai : docker compose run --rm renovate --dry-run=false
  dryRun: 'full',
};
