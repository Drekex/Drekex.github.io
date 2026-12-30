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
  // choix  : réponse à « Qu'est-ce que vous avez? » qui affiche le groupe.
  const TARIFS = [
    {
      id: "vhs", choix: "Des cassettes VHS", titre: "Vos cassettes VHS et S-VHS", unite: "cassette",
      aide: "Le DVD est simple, sans menu personnalisé, et vos fichiers vidéo sont inclus. Une longue cassette peut demander plus d'un disque.",
      rabais: [[10, 0.15]],
      articles: [
        { id: "vhs", nom: "Cassettes en fichiers vidéo", premier: 30, suivant: 20 },
        { id: "vhs-dvd", nom: "Cassettes sur DVD, fichiers inclus", premier: 40, suivant: 30 }
      ]
    },
    {
      id: "disques", choix: "Des CD, DVD ou Blu-ray", titre: "Vos disques", unite: "disque",
      aide: "En fichiers ou copiés sur un nouveau disque\u00a0: même prix. Blu-ray 4K en fichiers seulement.",
      rabais: [[25, 0.25], [10, 0.15]],
      articles: [
        { id: "cd", nom: "CD audio ou disque de données", premier: 15, suivant: 6 },
        { id: "dvd", nom: "DVD", premier: 20, suivant: 10 },
        { id: "bluray", nom: "Blu-ray 1080p", premier: 30, suivant: 15 },
        { id: "bluray4k", nom: "Blu-ray 4K", premier: 35, suivant: 20 }
      ]
    },
    {
      id: "creation", choix: "Des fichiers à graver", titre: "Vos fichiers à graver sur disque", unite: "disque",
      aide: "Comptez un disque par contenu différent, puis ajoutez les copies identiques.",
      rabais: [], copies: true,
      articles: [
        { id: "crea-data", nom: "Disque de données", premier: 15, suivant: 5 },
        { id: "crea-dvd", nom: "DVD-Vidéo avec menu", premier: 35, suivant: 10 },
        { id: "crea-bluray", nom: "Blu-ray 1080p avec menu", premier: 50, suivant: 15 },
        { id: "crea-4k", nom: "Disque 4K (fichiers HEVC)", premier: 40, suivant: 15 }
      ]
    }
  ];
  // rapide : fraction ajoutée au prix des disques, avec un minimum en dollars.
  const OPTIONS = { deuxiemeCopie: 5, rapide: 0.25, rapideMin: 10 };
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
    let nbVhs = 0;
    let nbSource = 0; // cassettes et disques : ce qui peut donner des fichiers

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
        conseils.push(`Encore ${reste} ${g.unite}${reste > 1 ? "s" : ""} et vous obtenez −${prochain[1] * 100} % sur vos ${g.unite}s.`);
      }

      total += sousTotal;
      if (g.id === "vhs") nbVhs += nb;
      else { totalDisques += sousTotal; nbDisques += nb; }
      if (g.id !== "creation") nbSource += nb;
    }

    if (nbDisques && opt.rapide) {
      const prix = Math.max(cents(OPTIONS.rapideMin), Math.round(totalDisques * OPTIONS.rapide));
      lignes.push({ nom: "Service rapide en 48 h, disques", prix });
      total += prix;
    }
    const fichiers = nbSource > 0;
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
    <div class="calc-group" role="group" aria-label="${g.titre}" data-groupe="${g.id}">
      <h4>${g.titre}</h4>
      ${g.aide ? `<p class="micro muted">${g.aide}</p>` : ""}
      ${g.articles.map((a) => g.copies
        ? compteur(a.id, a.nom, `${a.premier}${NB}$ par contenu`) +
          `<div class="calc-copies" data-copies-de="${a.id}" hidden>${compteur(a.id + "-copies", "Copies additionnelles", `${a.suivant}${NB}$ par copie`)}</div>`
        : compteur(a.id, a.nom, `${a.premier}${NB}$, puis ${a.suivant}${NB}$ ${g.unite === "cassette" ? "chacune" : "chacun"}`)
      ).join("")}
      ${g.id === "disques" ? `<p class="calc-aside micro muted">Disque abîmé? La tentative de récupération coûte 25${NB}$, crédités si elle réussit. Elle n'est pas comptée dans l'estimation.</p>` : ""}
    </div>`;

  const principal = mount.dataset.calculateur === "vhs" ? "vhs" : "disques";

  mount.innerHTML = `
    <div class="calc card">
      <div class="calc-form">
        <div role="group" aria-labelledby="calc-question">
          <h4 id="calc-question">Qu'est-ce que vous avez?</h4>
          <p class="micro muted">Cochez tout ce qui s'applique.</p>
          <div class="calc-choices">
            ${TARIFS.map((g) => `<label class="calc-choice"><input type="checkbox" data-choix="${g.id}"${g.id === principal ? " checked" : ""} /><span>${g.choix}</span></label>`).join("")}
          </div>
        </div>
        ${TARIFS.map(groupe).join("")}
        <div class="calc-group" role="group" aria-label="Options" data-options>
          <h4>Options</h4>
          <label class="calc-check" data-pour="copie"><input type="checkbox" data-opt="copie" /><span>Deuxième copie des fichiers sur clé USB (${OPTIONS.deuxiemeCopie}${NB}$ plus le coût de la clé)</span></label>
          <label class="calc-check" data-pour="rapide"><input type="checkbox" data-opt="rapide" /><span>Service rapide en 48${NB}h pour les disques (+${OPTIONS.rapide * 100}${NB}%, minimum ${OPTIONS.rapideMin}${NB}$)</span></label>
        </div>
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
  const choix = Array.from(mount.querySelectorAll("[data-choix]"));
  const lire = (el) => Math.min(MAX, Math.max(0, Math.floor(Number(el.value) || 0)));

  let resultat;
  function rafraichir() {
    // Un groupe décoché est masqué et ne compte pas, mais garde ses quantités.
    const actifs = {};
    choix.forEach((el) => {
      actifs[el.dataset.choix] = el.checked;
      $(`[data-groupe="${el.dataset.choix}"]`).hidden = !el.checked;
    });
    $('[data-pour="copie"]').hidden = !(actifs.vhs || actifs.disques);
    $('[data-pour="rapide"]').hidden = !(actifs.disques || actifs.creation);
    $("[data-options]").hidden = !choix.some((el) => el.checked);

    const q = {};
    champs.forEach((el) => {
      const n = lire(el);
      el.previousElementSibling.disabled = n === 0;
      q[el.dataset.qte] = actifs[el.closest("[data-groupe]").dataset.groupe] ? n : 0;
    });
    mount.querySelectorAll("[data-copies-de]").forEach((el) => {
      el.hidden = !q[el.dataset.copiesDe];
    });
    const opt = {};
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
      li.textContent = choix.some((el) => el.checked)
        ? "Ajoutez vos quantités pour voir le prix."
        : "Cochez d'abord ce que vous avez.";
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
  });

  // L'estimation suit le client jusqu'au formulaire de l'accueil (script.js),
  // peu importe le bouton de soumission utilisé sur la page.
  document.addEventListener("click", (e) => {
    if (!e.target.closest('a[href="/#contact"]')) return;
    try {
      if (!resultat.lignes.length) {
        sessionStorage.removeItem("rpc-estimation");
        return;
      }
      const texte = [
        "Estimation du calculateur :",
        ...resultat.lignes.map((l) => `- ${l.nom} : ${argent(l.prix)}`),
        `Total estimé : ${argent(resultat.total)} (clés USB et disques en sus)`,
        "",
        ""
      ].join("\n").replace(/\u00a0/g, " ");
      const vhs = resultat.nbVhs && (!resultat.nbDisques || principal === "vhs");
      sessionStorage.setItem("rpc-estimation", JSON.stringify({
        service: vhs ? "Numérisation de cassettes VHS" : "Sauvegarde / création de disques",
        message: texte
      }));
    } catch (err) { /* stockage bloqué : le formulaire reste vide */ }
  });

  rafraichir();
})();
