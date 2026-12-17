// bkpr : combien garder sur un paiement reçu par un auto-entrepreneur au Maroc.
// Même calcul que l'app. Les taux viennent de regles.json, copié de l'app : ne les recopiez pas à la main.

const cents = (x) => Math.round(x * 100);

/** Impôt et part CNSS / AMO d'un trimestre, pour un chiffre d'affaires encaissé. */
export function trimestre(regles, activite, encaisse) {
  const taux = activite === "commerce" ? regles.ae.rateCommerceBp : regles.ae.rateServicesBp;
  const base = Math.ceil(cents(encaisse) / 1000) * 10;                 // arrondie à la dizaine supérieure, CGI art. 167
  const impot = Math.ceil((base * taux) / 10000);                      // au dirham supérieur, même article
  const cnss = regles.ae.cnss.find((b) => b.taxUpTo === null || impot <= b.taxUpTo).due;   // CGI art. 73-II-B-6°
  return { impot, cnss };
}

/**
 * @param livre     contenu de regles.json
 * @param annee     année du paiement ; une année inconnue prend les dernières règles connues
 * @param activite  "services" ou "commerce"
 * @param paiement  montant reçu, en MAD
 * @param deja      déjà encaissé dans le même trimestre, en MAD
 */
export function reserve(livre, { annee, activite = "services", paiement, deja = 0 }) {
  const regles = livre.years.find((y) => y.year === annee) ?? livre.years.at(-1);
  const avant = trimestre(regles, activite, deja), apres = trimestre(regles, activite, deja + paiement);
  const impot = apres.impot - avant.impot;
  const cnss = apres.cnss - (deja > 0 ? avant.cnss : 0);               // le premier paiement du trimestre porte le minimum
  const garder = impot + cnss;
  return {
    impot, cnss, garder,
    libre: (cents(paiement) - garder * 100) / 100,
    // Au-delà de ce montant payé dans l'année par un même client société, une retenue s'ajoute : seule l'app la calcule.
    retenuePossible: activite === "services" && deja + paiement > regles.ae.clientThreshold,
  };
}
