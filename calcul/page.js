// Branche le calculateur sur le formulaire de la page d'accueil.
import { reserve } from "./calcul.js";

const form = document.querySelector("form[data-words]"), lang = form.dataset.lang, words = JSON.parse(form.dataset.words);
const livre = await (await fetch(new URL("./regles.json", import.meta.url))).json();
const group = lang === "en" ? "," : " ", point = lang === "en" ? "." : ",";

/** Les chiffres restent un bloc de gauche à droite, même en arabe. */
const ltr = (s) => (lang === "ar" ? `⁦${s}⁩` : s);
const nombre = (x) => {
  const [a, b] = Math.abs(x).toFixed(x % 1 ? 2 : 0).split(".");
  return (x < 0 ? "−" : "") + a.replace(/\B(?=(\d{3})+$)/g, group) + (b ? point + b : "");
};
const mad = (x) => ltr(nombre(x) + " MAD");
const pct = (x) => ltr(String(x).replace(".", point) + (lang === "fr" ? " %" : "%"));
const lire = (s) => {
  const x = Number(s.replace(/[^\d.,]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(x) ? Math.min(x, 99_999_999) : 0;
};
const set = (name, text) => { form.querySelector(`[data-out="${name}"]`).textContent = text; };

function calculer() {
  const annee = new Date().getFullYear(), activite = form.activite.value;
  const regles = livre.years.find((y) => y.year === annee) ?? livre.years.at(-1);
  const paiement = lire(form.paiement.value), deja = lire(form.deja.value);
  const r = paiement ? reserve(livre, { annee, activite, paiement, deja }) : { impot: 0, cnss: 0, garder: 0, libre: 0 };
  set("taux", words.tax.replace("{0}", pct((activite === "commerce" ? regles.ae.rateCommerceBp : regles.ae.rateServicesBp) / 100)));
  for (const k of ["impot", "cnss", "garder", "libre"]) set(k, mad(r[k]));
  set("note", words.note.replace("{0}", regles.year));
  set("client", words.client.replace("{0}", ltr(nombre(regles.ae.clientThreshold))).replace("{1}", pct(regles.ae.clientRateBp / 100)));
  form.querySelector('[data-out="client"]').hidden = !r.retenuePossible;
}
form.addEventListener("input", calculer);
// Le montant reste lisible une fois le champ quitté.
for (const f of [form.paiement, form.deja]) {
  f.addEventListener("blur", () => { f.value = nombre(lire(f.value)); });
  f.addEventListener("focus", () => f.select());
  f.value = nombre(lire(f.value));
}
calculer();
