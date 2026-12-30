/* Calculateur de prix : cassettes VHS et disques.
   Affiché dans <div data-calculateur="vhs"> ou <div data-calculateur="disques">.
   Les prix sont tous dans TARIFS et OPTIONS ci-dessous. Ils doivent rester
   identiques aux tarifs écrits dans les pages, la FAQ de l'accueil et llms.txt. */
(() => {
  const mount = document.querySelector("[data-calculateur]");
  if (!mount) return;

  /* ========= TARIFS ========= */

  // premier : prix de la première unité. suivant : prix des unités suivantes.
  // rabais : [quantité minimale, fraction], du plus grand au plus petit.
  //          La quantité est celle de tout le groupe, types mélangés.
  // copies : le prix « suivant » vise des copies d'un même disque. Chaque
  //          contenu différent est alors au prix « premier ».
  const RABAIS_DISQUES = [[25, 0.25], [10, 0.15]];
  const TARIFS = [
    {
      id: "vhs", famille: "vhs", titre: "Cassettes VHS et S-VHS", unite: "cassette",
      rabais: [[10, 0.15]],
      articles: [
        { id: "vhs", nom: "Cassettes VHS ou S-VHS", premier: 30, suivant: 20 }
      ]
    },
    {
      id: "fichiers", famille: "disques", titre: "Disque vers appareil", unite: "disque",
      aide: "Le contenu de vos disques devient des fichiers.",
      rabais: RABAIS_DISQUES,
      articles: [
        { id: "cd", nom: "CD audio ou disque de données", premier: 15, suivant: 6 },
        { id: "dvd", nom: "DVD vidéo", premier: 20, suivant: 10 },
        { id: "bluray", nom: "Blu-ray 1080p", premier: 30, suivant: 15 },
        { id: "bluray4k", nom: "Blu-ray 4K", premier: 45, suivant: 25 }
      ]
    },
    {
      id: "copie", famille: "disques", titre: "Disque vers disque", unite: "disque",
      aide: "Une copie de vos disques sur des disques neufs.",
      rabais: RABAIS_DISQUES,
      articles: [
        { id: "copie-dvd", nom: "Copie de CD ou DVD", premier: 20, suivant: 8 },
        { id: "copie-bluray", nom: "Copie de Blu-ray 25 ou 50 Go", premier: 30, suivant: 15 }
      ]
    },
    {
      id: "creation", famille: "disques", titre: "Appareil vers disque", unite: "disque",
      aide: "Vos fichiers gravés sur un disque. Comptez un disque par contenu différent.",
      rabais: [], copies: true,
      articles: [
        { id: "crea-data", nom: "Disque de données", premier: 15, suivant: 5 },
        { id: "crea-dvd", nom: "DVD-Vidéo avec menu", premier: 35, suivant: 10 },
        { id: "crea-bluray", nom: "Blu-ray 1080p avec menu", premier: 50, suivant: 15 },
        { id: "crea-4k", nom: "Disque 4K (fichiers HEVC)", premier: 45, suivant: 15 }
      ]
    }
  ];
  const OPTIONS = { heureSup: 10, deuxiemeCopie: 10, rapide: 0.5 };
  const MAX = 500;

  /* ========= CALCUL ========= */

  // Tout est calculé en cents pour éviter les erreurs d'arrondi.
  const cents = (dollars) => Math.round(dollars * 100);

  function calculer(q, opt) {
    const lignes = [];
    const conseils = [];
    let total = 0;
    let totalDisques = 0;
    let nbDisques = 0;
    let nbVersFichiers = 0;
    let nbVhs = 0;

    for (const g of TARIFS) {
      let sousTotal = 0;
      let nb = 0;
      for (const a of g.articles) {
        const n = q[a.id] || 0;
        if (!n) continue;
        const copies = g.copies ? (q[a.id + "-copies"] || 0) : 0;
        const prix = g.copies
          ? cents(n * a.premier + copies * a.suivant)
          : cents(a.premier + (n - 1) * a.suivant);
        lignes.push({
          nom: `${a.nom} × ${n}` + (copies ? ` + ${copies} ${copies > 1 ? "copies" : "copie"}` : ""),
          prix
        });
        sousTotal += prix;
        nb += n + copies;
      }
      if (!nb) continue;

      const palier = g.rabais.find(([min]) => nb >= min);
      if (palier) {
        const rabais = Math.round(sousTotal * palier[1]);
        lignes.push({ nom: `Rabais de volume −${palier[1] * 100} % (${nb} ${g.unite}s)`, prix: -rabais });
        sousTotal -= rabais;
      }
      // Prochain palier de rabais, s'il est proche
      const prochain = g.rabais.filter(([min]) => min > nb).pop();
      if (prochain && prochain[0] - nb <= 3) {
        const reste = prochain[0] - nb;
        conseils.push(`Encore ${reste} ${g.unite}${reste > 1 ? "s" : ""} et vous obtenez −${prochain[1] * 100} % (${g.titre.toLowerCase().replace("vhs et s-vhs", "VHS et S-VHS")}).`);
      }

      total += sousTotal;
      if (g.famille === "disques") { totalDisques += sousTotal; nbDisques += nb; }
      if (g.id === "fichiers") nbVersFichiers += nb;
      if (g.id === "vhs") nbVhs += nb;
    }

    if (nbDisques && opt.heures) {
      const prix = cents(opt.heures * OPTIONS.heureSup);
      lignes.push({ nom: `Vidéo au-delà de 2 h par disque × ${opt.heures} h`, prix });
      total += prix;
      totalDisques += prix;
    }
    if (nbDisques && opt.rapide) {
      const prix = Math.round(totalDisques * OPTIONS.rapide);
      lignes.push({ nom: "Service rapide en 48 h, disques (+50 %)", prix });
      total += prix;
    }
    const fichiers = nbVhs + nbVersFichiers > 0;
    if (fichiers && opt.copie) {
      const prix = cents(OPTIONS.deuxiemeCopie);
      lignes.push({ nom: "Deuxième copie sur clé USB (clé en sus)", prix });
      total += prix;
    }
    return { lignes, conseils, total, nbVhs, nbDisques, fichiers };
  }

  /* ========= AFFICHAGE ========= */

  const NB = "\u00a0";
  const argent = (c) => {
    const abs = Math.abs(c);
    const texte = abs % 100 ? (abs / 100).toFixed(2).replace(".", ",") : String(abs / 100);
    return (c < 0 ? "−" : "") + texte.replace(/\B(?=(\d{3})+(?!\d))/g, NB) + NB + "$";
  };

  const compteur = (id, nom, detail) => `
    <div class="calc-row">
      <label for="calc-${id}"><span>${nom}</span><span class="micro muted">${detail}</span></label>
      <div class="calc-stepper">
        <button type="button" data-pas="-1" aria-label="Retirer : ${nom}">−</button>
        <input class="calc-qty" type="number" inputmode="numeric" id="calc-${id}" data-qte="${id}" min="0" max="${MAX}" step="1" value="0" />
        <button type="button" data-pas="1" aria-label="Ajouter : ${nom}">+</button>
      </div>
    </div>`;

  const groupe = (g) => `
    <div class="calc-group" role="group" aria-label="${g.titre}">
      <h4>${g.titre}</h4>
      ${g.aide ? `<p class="micro muted">${g.aide}</p>` : ""}
      ${g.articles.map((a) => g.copies
        ? compteur(a.id, a.nom, `${a.premier}${NB}$ par contenu`) +
          `<div class="calc-copies" data-copies-de="${a.id}" hidden>${compteur(a.id + "-copies", "Copies additionnelles", `${a.suivant}${NB}$ par copie`)}</div>`
        : compteur(a.id, a.nom, `${a.premier}${NB}$, puis ${a.suivant}${NB}$ ${g.unite === "cassette" ? "chacune" : "chacun"}`)
      ).join("")}
    </div>`;

  const famille = (f) => TARIFS.filter((g) => g.famille === f).map(groupe).join("") + (f === "disques" ? `
    <div class="calc-group" role="group" aria-label="Options pour les disques">
      <h4>Options pour les disques</h4>
      ${compteur("heures", "Heures de vidéo en plus", `Au-delà de 2${NB}h sur un même disque, ${OPTIONS.heureSup}${NB}$ par heure`)}
      <label class="calc-check"><input type="checkbox" data-opt="rapide" /><span>Service rapide en 48${NB}h (+50${NB}%)</span></label>
      <p class="micro muted">Disque abîmé? La tentative de récupération coûte 25${NB}$, crédités si elle réussit. Elle n'est pas comptée dans l'estimation.</p>
    </div>` : "");

  const vhsDabord = mount.dataset.calculateur === "vhs";
  const principale = vhsDabord ? "vhs" : "disques";
  const autre = vhsDabord ? "disques" : "vhs";

  mount.innerHTML = `
    <div class="calc card">
      <div class="calc-form">
        ${famille(principale)}
        <details class="calc-more">
          <summary>${vhsDabord ? "Ajouter des CD, DVD ou Blu-ray" : "Ajouter des cassettes VHS"}</summary>
          ${famille(autre)}
        </details>
        <label class="calc-check"><input type="checkbox" data-opt="copie" /><span>Deuxième copie des fichiers sur clé USB (${OPTIONS.deuxiemeCopie}${NB}$ plus le coût de la clé)</span></label>
      </div>
      <div class="calc-result">
        <div class="calc-sticky">
          <h4>Votre estimation</h4>
          <ul class="calc-lines"></ul>
          <div class="calc-total" role="status"><span>Total estimé</span><strong></strong></div>
          <p class="calc-tip micro" hidden></p>
          <p class="micro muted">Main-d'œuvre seulement. Les clés USB, disques externes et disques vierges sont facturés au coût. Le prix final est confirmé après l'inspection.</p>
          <a class="btn btn-primary btn-full" href="/#contact">Demander une soumission</a>
          <button class="calc-reset" type="button">Tout remettre à zéro</button>
        </div>
      </div>
    </div>`;

  const $ = (s) => mount.querySelector(s);
  const champs = Array.from(mount.querySelectorAll("[data-qte]"));
  const options = Array.from(mount.querySelectorAll("[data-opt]"));
  const lire = (el) => Math.min(MAX, Math.max(0, Math.floor(Number(el.value) || 0)));

  let resultat;
  function rafraichir() {
    const q = {};
    champs.forEach((el) => {
      q[el.dataset.qte] = lire(el);
      el.previousElementSibling.disabled = q[el.dataset.qte] === 0;
    });
    mount.querySelectorAll("[data-copies-de]").forEach((el) => {
      el.hidden = !q[el.dataset.copiesDe];
    });
    const opt = { heures: q.heures };
    options.forEach((el) => { opt[el.dataset.opt] = el.checked; });

    resultat = calculer(q, opt);
    const ul = $(".calc-lines");
    ul.replaceChildren(...resultat.lignes.map((l) => {
      const li = document.createElement("li");
      const nom = document.createElement("span");
      const prix = document.createElement("span");
      nom.textContent = l.nom;
      prix.textContent = argent(l.prix);
      li.append(nom, prix);
      return li;
    }));
    if (!resultat.lignes.length) {
      const li = document.createElement("li");
      li.className = "muted";
      li.textContent = "Ajoutez vos cassettes ou vos disques pour voir le prix.";
      ul.append(li);
    }
    $(".calc-total strong").textContent = argent(resultat.total);
    const conseil = $(".calc-tip");
    conseil.textContent = resultat.conseils.join(" ");
    conseil.hidden = !resultat.conseils.length;
    $('[data-opt="copie"]').disabled = !resultat.fichiers;
    $('[data-opt="rapide"]').disabled = !resultat.nbDisques;
  }

  mount.addEventListener("input", rafraichir);
  mount.addEventListener("change", (e) => {
    if (e.target.matches("[data-qte]")) e.target.value = lire(e.target);
    rafraichir();
  });
  mount.addEventListener("click", (e) => {
    const pas = e.target.closest("[data-pas]");
    if (pas) {
      const el = pas.parentElement.querySelector("input");
      el.value = Math.min(MAX, Math.max(0, lire(el) + Number(pas.dataset.pas)));
      rafraichir();
    }
    if (e.target.closest(".calc-reset")) {
      champs.forEach((el) => { el.value = 0; });
      options.forEach((el) => { el.checked = false; });
      rafraichir();
    }
    // L'estimation suit le client jusqu'au formulaire de l'accueil (script.js).
    if (e.target.closest(".calc-result .btn") && resultat.lignes.length) {
      const texte = [
        "Estimation du calculateur :",
        ...resultat.lignes.map((l) => `- ${l.nom} : ${argent(l.prix)}`),
        `Total estimé : ${argent(resultat.total)} (clés USB et disques en sus)`,
        "",
        ""
      ].join("\n").replace(/\u00a0/g, " ");
      const vhs = resultat.nbVhs && (!resultat.nbDisques || vhsDabord);
      try {
        sessionStorage.setItem("rpc-estimation", JSON.stringify({
          service: vhs ? "Numérisation de cassettes VHS" : "Sauvegarde / création de disques",
          message: texte
        }));
      } catch (err) { /* stockage bloqué : le formulaire reste vide */ }
    }
  });

  rafraichir();
})();
