// Branche le calculateur sur le formulaire de la page d'accueil.
import { reserve } from "./calcul.js";

const form = document.querySelector("form[data-words]"), lang = form.dataset.lang, words = JSON.parse(form.dataset.words);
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
  const normalized = s
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replaceAll("٫", ".");
  const x = Number(normalized.replace(/[^\d.,]/g, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(x) ? Math.min(x, 99_999_999) : 0;
};
const set = (name, text) => { form.querySelector(`[data-out="${name}"]`).textContent = text; };

const range = form.querySelector("#amount-range");
const opening = form.closest(".opening");
const ticket = form.querySelector("#ticket");
const show = form.querySelector("[data-breakdown]");
const ticks = [...form.querySelectorAll(".scale i")];
const sum = form.querySelector("[data-out=net]");
const equation = form.querySelector(".equation");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let lastNet;
let change;

function showBalance(net, income) {
  const absolute = Math.abs(net);
  const value = nombre(absolute);
  const length = Math.max(value.length, form.paiement.value.trim().length, nombre(income).length);
  const negative = net < 0;
  equation.classList.toggle("compact", length >= 7);
  equation.classList.toggle("long", length >= 10);
  form.paiement.style.setProperty("--length", Math.max(1, form.paiement.value.length));
  sum.closest(".take-home").classList.toggle("shortfall", negative);
  set("netLabel", negative ? words.loss : words.net);
  if (lastNet === net) return;
  sum.textContent = value;
  if (!reduce.matches && lastNet !== undefined && !opening.classList.contains('scrub') && !range.matches(":active")) {
    change?.cancel();
    const dy = net > lastNet ? "12%" : "-12%";
    change = sum.animate([{ transform: "translateY(" + dy + ")", opacity: .68 }, { transform: "none", opacity: 1 }], {
      duration: 200, easing: "ease-out"
    });
  }
  lastNet = net;
}

function markScale(payment) {
  // Keep the chosen scale stable during a drag, even for custom large amounts.
  if (payment > Number(range.max)) range.max = Math.ceil(payment / 50000) * 50000;
  range.value = payment;
  range.setAttribute("aria-valuetext", mad(payment));
  const fraction = payment / Number(range.max);
  opening.style.setProperty("--sun-position", fraction);
  ticks.forEach((tick, i) => tick.classList.toggle("lit", i / (ticks.length - 1) <= fraction));
}

// The scale and the sun are two ways to adjust the same native range control.
function enableScrubbing() {
  const sun = opening.querySelector(".orbit");
  let drag;
  sun.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    sun.setPointerCapture(event.pointerId);
    opening.classList.add("scrub");
    drag = {
      id: event.pointerId,
      y: event.clientY,
      value: range.valueAsNumber,
      distance: sun.parentElement.clientHeight * (matchMedia("(max-width: 680px)").matches ? .32 : .43)
    };
  });
  sun.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    range.value = drag.value + (drag.y - event.clientY) * Number(range.max) / drag.distance;
    range.dispatchEvent(new Event("input", { bubbles: true }));
  });
  sun.addEventListener("lostpointercapture", () => {
    drag = undefined;
    opening.classList.remove("scrub");
  });

  let closest = -1;
  function point(index) {
    if (index === closest) return;
    for (let j = -2; j <= 2; j++) {
      const name = j === 0 ? "over" : "near";
      if (closest >= 0) ticks[closest + j]?.classList.remove(name);
    }
    if (index >= 0) {
      for (let j = -2; j <= 2; j++) ticks[index + j]?.classList.add(j === 0 ? "over" : "near");
    }
    closest = index;
  }
  range.addEventListener("pointermove", event => {
    const bounds = range.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left - 16) / (bounds.width - 32);
    point(Math.round(Math.min(1, Math.max(0, ratio)) * (ticks.length - 1)));
  });
  range.addEventListener("pointerleave", () => point(-1));
}

function start(livre) {
  const previousPayments = form.querySelector(".history");
  previousPayments.addEventListener("click", () => {
    show.click();
    form.deja.focus();
  });
  enableScrubbing();
  const annee = new Date().getFullYear();
  const regles = livre.years.find(y => y.year === annee) ?? livre.years.at(-1);

  function calculer() {
    const activite = form.activite.value;
    const paiement = lire(form.paiement.value);
    const deja = lire(form.deja.value);
    const r = paiement ? reserve(livre, { annee, activite, paiement, deja }) : { impot: 0, cnss: 0, garder: 0, libre: 0 };
    const taux = activite === "commerce" ? regles.ae.rateCommerceBp : regles.ae.rateServicesBp;
    previousPayments.hidden = !deja;
    previousPayments.textContent = words.history.replace("{0}", mad(deja));
    set("activity", form.querySelector(":checked + span").textContent);
    set("taux", words.tax.replace("{0}", pct(taux / 100)));
    set("gross", mad(paiement));
    set("total", mad(r.garder));
    for (const k of ["impot", "cnss", "garder", "libre"]) set(k, mad(r[k]));
    for (const key of ["client", "warning"]) {
      form.querySelector('[data-out="' + key + '"]').hidden = !r.retenuePossible;
    }
    markScale(paiement);
    showBalance(r.libre, paiement);
  }

  set("note", words.note.replace("{0}", regles.year));
  const rule = words.client.replace("{0}", ltr(nombre(regles.ae.clientThreshold))).replace("{1}", pct(regles.ae.clientRateBp / 100));
  set("client", rule);
  set("warning", rule);
  form.addEventListener("input", event => {
    if (event.target === range) form.paiement.value = nombre(range.valueAsNumber);
    if (event.target === form.paiement) range.max = 50000;
    calculer();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!ticket.open) show.click();
  });
  for (const field of [form.paiement, form.deja]) {
    field.addEventListener("blur", () => {
      field.value = nombre(lire(field.value));
      calculer();
    });
    field.addEventListener("focus", () => field.select());
    field.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      field.blur();
      if (field === form.paiement) show.click();
      else ticket.close();
    });
    field.value = nombre(lire(field.value));
  }
  show.disabled = false;
  show.addEventListener("click", () => {
    ticket.showModal();
    ticket.scrollTop = 0;
  });
  ticket.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => ticket.close()));
  ticket.addEventListener("click", event => {
    if (event.target === ticket) ticket.close();
  });
  ticket.querySelector("[data-print]").addEventListener("click", () => window.print());
  ticket.querySelector("[data-reset]").addEventListener("click", () => {
    form.reset();
    range.max = 50000;
    form.paiement.value = nombre(lire(form.paiement.value));
    calculer();
    ticket.close();
  });
  calculer();
}

try {
  const request = await fetch(new URL("./regles.json", import.meta.url));
  if (!request.ok) throw new Error(request.statusText);
  start(await request.json());
} catch (error) {
  console.error(error);
  form.querySelector(".load-error").hidden = false;
  form.querySelectorAll("input").forEach(node => { node.disabled = true; });
}
