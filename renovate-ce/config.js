// Réglages du moteur Renovate, communs à tous les dépôts où l'App est installée.
// La plateforme, l'authentification et la liste des dépôts sont gérées par le serveur CE.
module.exports = {
  extends: ['config:recommended'],

  // Pas de PR de configuration : un renovate.json dans le dépôt reste possible.
  onboarding: false,
  requireConfig: 'optional',

  // Lister les mises à jour dans une issue et attendre l'accord avant chaque PR.
  dependencyDashboard: { enabled: true },
  dependencyDashboardApproval: true,
};
