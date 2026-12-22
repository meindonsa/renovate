// Réglages du moteur Renovate pour Bitbucket Data Center.
// L'authentification et la liste des dépôts sont gérées par le serveur CE.
//
// Bitbucket n'a pas de Dependency Dashboard : ne pas ajouter ici
// dependencyDashboardApproval, les PR attendraient un accord impossible à donner.
// L'accord se donne une fois par dépôt, en mergeant la PR « Configure Renovate ».
module.exports = {
  onboarding: true,
};
