import jsPDF from "jspdf";
import { calculateTotals } from "./calculationService";
import { getAssetUrl } from "./storageService";

/* ───────────── Constantes de mise en page (A4, mm) ───────────── */
const PAGE_W = 210;
const PAGE_H = 297;
const M = 15; // marge gauche / droite
const TOP = 22; // début du contenu sur les pages suivantes
const LIMIT = PAGE_H - 30; // limite basse du contenu (réserve pied de page)
const CW = PAGE_W - M * 2; // largeur utile

const C = {
  ink: [17, 32, 56],
  text: [51, 60, 74],
  muted: [110, 119, 133],
  line: [221, 226, 234],
  soft: [243, 246, 251],
  zebra: [249, 250, 253],
  head: [18, 52, 94], // bleu marine (couleur principale)
  accent: [37, 99, 170], // bleu accent
  white: [255, 255, 255],
};

/* ───────────── Formatage ───────────── */
const num = (v) => {
  const n = Number(v) || 0;
  const [i, d] = Math.abs(n).toFixed(2).split(".");
  return (n < 0 ? "-" : "") + i.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + "," + d;
};
const amt = (v, dev = "MAD") => `${num(v)} ${dev}`;
const fdate = (s) => {
  if (!s) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
};
const join = (arr, sep = ", ") => arr.filter(Boolean).join(sep);

const CONDITION_LABELS = {
  paiement: "Conditions de paiement",
  delai: "Délai d’exécution",
  validite: "Validité de l’offre",
  realisation: "Conditions de réalisation",
  facturation: "Modalités de facturation",
  observations: "Observations",
  particulieres: "Conditions particulières",
};

/* ───────────── Helpers de dessin ───────────── */
function setText(doc, { size = 9, style = "normal", color = C.text } = {}) {
  doc.setFont("helvetica", style);
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

// Écrit un paragraphe avec saut de page automatique. Retourne le nouveau y.
function para(doc, text, x, y, w, opts = {}) {
  const { lh = 4.6 } = opts;
  setText(doc, opts);
  for (const line of doc.splitTextToSize(String(text), w)) {
    if (y > LIMIT) {
      doc.addPage();
      y = TOP;
      setText(doc, opts);
    }
    doc.text(line, x, y);
    y += lh;
  }
  return y;
}

// Titre de section : texte + filet clair + court trait d'accent
function heading(doc, title, y) {
  if (y > LIMIT - 25) {
    doc.addPage();
    y = TOP;
  }
  setText(doc, { size: 9.5, style: "bold", color: C.head });
  doc.text(title.toUpperCase(), M, y);
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.line(M, y + 2.5, PAGE_W - M, y + 2.5);
  doc.setDrawColor(...C.accent);
  doc.setLineWidth(0.9);
  doc.line(M, y + 2.5, M + 18, y + 2.5);
  return y + 9;
}

// Mesure les lignes d'un bloc d'information
function measure(doc, lines, w) {
  let h = 0;
  lines.forEach((l) => {
    setText(doc, { size: 8.8, style: l.b ? "bold" : "normal" });
    h += doc.splitTextToSize(l.t, w - 10).length * 4.5;
  });
  return h;
}

// Carte d'information : bandeau de titre + barre d'accent à gauche
function infoBox(doc, x, y, w, h, label, lines) {
  doc.setFillColor(...C.soft);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, "F");
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, "S");
  doc.setFillColor(...C.accent);
  doc.rect(x, y + 1.5, 1.2, h - 3, "F");

  setText(doc, { size: 7.6, style: "bold", color: C.accent });
  doc.text(label.toUpperCase(), x + 5, y + 6);

  let cy = y + 12.5;
  lines.forEach((l) => {
    setText(doc, {
      size: 8.8,
      style: l.b ? "bold" : "normal",
      color: l.b ? C.ink : C.text,
    });
    doc.splitTextToSize(l.t, w - 10).forEach((ln) => {
      doc.text(ln, x + 5, cy);
      cy += 4.5;
    });
  });
}

async function loadCompanyLogo(path) {
  if (!path) {
    console.warn("Aucun logo trouvé dans les données de la société.");
    return null;
  }

  const url = getAssetUrl(path);

  try {
    console.log("Chargement du logo PDF :", url);

    const response = await fetch(url, {
      mode: "cors",
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Erreur HTTP ${response.status}`);
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("image/")) {
      throw new Error("Le fichier récupéré n'est pas une image.");
    }

    const objectUrl = URL.createObjectURL(blob);

    try {
      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () =>
          reject(new Error("Impossible de décoder le logo."));
        image.src = objectUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Impossible de créer le canvas.");
      }

      context.drawImage(image, 0, 0);

      return {
        data: canvas.toDataURL("image/png"),
        width: image.naturalWidth,
        height: image.naturalHeight,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch (error) {
    console.error("Erreur chargement logo PDF :", error);
    return null;
  }
}

/* ───────────── Blocs du document ───────────── */
function drawHeader(doc, d, title, company, logo = null) {
  const textX = logo ? M + 32 : M;
  const textW = logo ? 78 : 108;
  let y = 19;

  // Logo
  if (logo) {
    const ratio = Math.min(26 / logo.width, 25 / logo.height);
    doc.addImage(
      logo.data,
      "PNG",
      M,
      13,
      logo.width * ratio,
      logo.height * ratio,
    );
  }

  // Nom de la société
  setText(doc, { size: 14, style: "bold", color: C.ink });
  const nameLines = doc.splitTextToSize(
    String(company.raisonSociale || "").toUpperCase(),
    textW,
  );
  doc.text(nameLines, textX, y);
  y += nameLines.length * 5.8;

  const contact = [
    join([company.adresse, join([company.ville, company.pays])]),
    join(
      [
        company.telephone && `Tél : ${company.telephone}`,
        company.email && `Email : ${company.email}`,
      ],
      "  |  ",
    ),
    company.siteWeb,
  ].filter(Boolean);

  setText(doc, { size: 8.3, color: C.muted });
  contact.forEach((line) => {
    doc.splitTextToSize(line, textW).forEach((ln) => {
      doc.text(ln, textX, y);
      y += 4.1;
    });
  });

  // Carte titre à droite
  const hasValidity = title === "DEVIS" && d.dateValidite;
  const cw = 64;
  const cx = PAGE_W - M - cw;
  const cy = 12;
  const ch = hasValidity ? 31 : 26;

  doc.setFillColor(...C.head);
  doc.roundedRect(cx, cy, cw, ch, 2, 2, "F");
  doc.setFillColor(...C.accent);
  doc.rect(cx, cy + 3, 1.5, ch - 6, "F");

  setText(doc, { size: 19, style: "bold", color: C.white });
  doc.text(title, cx + cw - 5, cy + 10, { align: "right" });
  setText(doc, { size: 10, style: "bold", color: [200, 214, 235] });
  doc.text(`N° ${d.numero || ""}`, cx + cw - 5, cy + 16.5, { align: "right" });
  setText(doc, { size: 8.5, color: [200, 214, 235] });
  doc.text(`Date : ${fdate(d.date)}`, cx + cw - 5, cy + 21.5, {
    align: "right",
  });
  if (hasValidity) {
    doc.text(
      `Valable jusqu’au : ${fdate(d.dateValidite)}`,
      cx + cw - 5,
      cy + 26.2,
      { align: "right" },
    );
  }

  y = Math.max(y, cy + ch) + 3;
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.line(M, y, PAGE_W - M, y);

  return y + 8;
}

function drawParties(doc, d, y) {
  const cl = d.client || {};
  const pr = d.projet || {};
  const idLine = join(
    [
      cl.ice && `ICE : ${cl.ice}`,
      cl.if && `IF : ${cl.if}`,
      cl.rc && `RC : ${cl.rc}`,
    ],
    "  ·  ",
  );
  const contactLine = join(
    [cl.telephone && `Tél : ${cl.telephone}`, cl.email],
    "  |  ",
  );
  const addrLine = join([cl.adresse, cl.ville, cl.pays]);

  const clientLines = [
    cl.raisonSociale && { t: cl.raisonSociale, b: true },
    addrLine && { t: addrLine },
    contactLine && { t: contactLine },
    idLine && { t: idLine },
    cl.representant && {
      t: `Représentant : ${join([cl.representant, cl.fonctionRepresentant], " – ")}`,
    },
  ].filter(Boolean);

  const projLines = [
    pr.nom && { t: pr.nom, b: true },
    pr.reference && { t: `Réf. : ${pr.reference}` },
    join([pr.adresseChantier, pr.ville]) && {
      t: `Chantier : ${join([pr.adresseChantier, pr.ville])}`,
    },
    pr.maitreOuvrage && { t: `Maître d’ouvrage : ${pr.maitreOuvrage}` },
    pr.maitreOeuvre && { t: `Maître d’œuvre : ${pr.maitreOeuvre}` },
    pr.bureauEtudes && { t: `Bureau d’études : ${pr.bureauEtudes}` },
  ].filter(Boolean);

  if (!clientLines.length) clientLines.push({ t: "—" });
  if (!projLines.length) projLines.push({ t: "—" });

  const w = (CW - 6) / 2;
  const h =
    Math.max(measure(doc, clientLines, w), measure(doc, projLines, w)) + 16;
  infoBox(doc, M, y, w, h, "Client", clientLines);
  infoBox(doc, M + w + 6, y, w, h, "Projet / Chantier", projLines);
  return y + h + 8;
}

/* ───────────── Tableau des prix (partagé devis + contrat) ───────────── */
const COLS = [
  { k: "n", label: "N°", w: 10, a: "center" },
  { k: "d", label: "DÉSIGNATION", w: 74, a: "left" },
  { k: "u", label: "UNITÉ", w: 18, a: "center" },
  { k: "q", label: "QTÉ", w: 18, a: "right" },
  { k: "p", label: "P.U. HT", w: 28, a: "right" },
  { k: "m", label: "MONTANT HT", w: 32, a: "right" },
];
const colX = (i) => M + COLS.slice(0, i).reduce((s, c) => s + c.w, 0);
const cellText = (doc, txt, i, y) => {
  const c = COLS[i];
  const x =
    c.a === "left"
      ? colX(i) + 3
      : c.a === "center"
        ? colX(i) + c.w / 2
        : colX(i) + c.w - 3;
  doc.text(txt, x, y, { align: c.a });
};

function drawTableHead(doc, y) {
  doc.setFillColor(...C.head);
  doc.roundedRect(M, y, CW, 9, 1.2, 1.2, "F");
  setText(doc, { size: 7.8, style: "bold", color: C.white });
  COLS.forEach((c, i) => cellText(doc, c.label, i, y + 5.9));
  return y + 9;
}

function drawTable(doc, rows, y) {
  y = drawTableHead(doc, y);
  rows.forEach((l, idx) => {
    setText(doc, { size: 8.8 });
    const desc = doc.splitTextToSize(
      String(l.designation || ""),
      COLS[1].w - 6,
    );
    const rh = Math.max(9.5, desc.length * 4.3 + 5);
    if (y + rh > LIMIT) {
      doc.addPage();
      y = drawTableHead(doc, TOP);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(...C.zebra);
      doc.rect(M, y, CW, rh, "F");
    }
    const ty = y + 6;

    setText(doc, { size: 8.5, color: C.muted });
    cellText(doc, String(idx + 1), 0, ty);

    setText(doc, { size: 8.8, color: C.text });
    doc.text(desc, colX(1) + 3, ty);

    setText(doc, { size: 8.3, color: C.muted });
    cellText(doc, String(l.unite || ""), 2, ty);

    setText(doc, { size: 8.8, color: C.text });
    cellText(doc, num(l.quantite).replace(/,00$/, ""), 3, ty);
    cellText(doc, num(l.prixUnitaire), 4, ty);

    setText(doc, { size: 8.8, style: "bold", color: C.ink });
    cellText(doc, num(l.montantHT), 5, ty);

    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, y + rh, M + CW, y + rh);
    y += rh;
  });
  // Trait de fermeture du tableau
  doc.setDrawColor(...C.head);
  doc.setLineWidth(0.6);
  doc.line(M, y, M + CW, y);
  return y + 7;
}

function drawTotals(doc, d, t, y) {
  const dev = d.devise || "MAD";
  const rates = [...new Set((d.lignes || []).map((l) => Number(l.tva) || 0))];
  const tvaLabel = rates.length === 1 ? `TVA (${rates[0]} %)` : "TVA";
  if (y > LIMIT - 45) {
    doc.addPage();
    y = TOP;
  }
  const w = 90;
  const x = PAGE_W - M - w;

  // Lignes HT / TVA
  doc.setFillColor(...C.soft);
  doc.roundedRect(x, y, w, 18, 1.5, 1.5, "F");
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, 18, 1.5, 1.5, "S");
  doc.line(x + 4, y + 9, x + w - 4, y + 9);

  const row = (label, value, yy) => {
    setText(doc, { size: 9, color: C.muted });
    doc.text(label, x + 5, yy);
    setText(doc, { size: 9.2, style: "bold", color: C.ink });
    doc.text(amt(value, dev), x + w - 5, yy, { align: "right" });
  };
  row("Total HT", t.totalHT, y + 6);
  row(tvaLabel, t.totalTVA, y + 15);

  // Bandeau TOTAL TTC
  doc.setFillColor(...C.head);
  doc.roundedRect(x, y + 20, w, 11, 1.5, 1.5, "F");
  setText(doc, { size: 10, style: "bold", color: C.white });
  doc.text("TOTAL TTC", x + 5, y + 27.2);
  doc.text(amt(t.totalTTC, dev), x + w - 5, y + 27.2, { align: "right" });

  let endY = y + 31 + 8;

  const advance = d.avance || {};
  if (advance.active) {
    const amount =
      advance.type === "pourcentage"
        ? (t.totalTTC * (Number(advance.value) || 0)) / 100
        : Number(advance.value) || 0;
    if (endY > LIMIT - 20) {
      doc.addPage();
      endY = TOP;
    }
    doc.setFillColor(...C.soft);
    doc.roundedRect(x, endY - 3, w, 16, 1.5, 1.5, "F");
    doc.setFillColor(...C.accent);
    doc.rect(x, endY - 1.5, 1.2, 13, "F");
    setText(doc, { size: 8.5, style: "bold", color: C.ink });
    doc.text(
      `Avance demandée (${advance.type === "pourcentage" ? `${num(advance.value)} %` : "montant fixe"})`,
      x + 5,
      endY + 2.5,
    );
    setText(doc, { size: 9, style: "bold", color: C.accent });
    doc.text(amt(amount, dev), x + w - 5, endY + 2.5, { align: "right" });
    setText(doc, { size: 8, color: C.muted });
    doc.text(
      `Solde après avance : ${amt(Math.max(0, t.totalTTC - amount), dev)}`,
      x + 5,
      endY + 8.5,
    );
    endY += 20;
  }
  return endY;
}

function drawConditions(doc, d, y) {
  const entries = Object.entries(d.conditions || {}).filter(([, v]) => v);
  if (!entries.length) return y;
  y = heading(doc, "Conditions commerciales", y);
  entries.forEach(([k, v]) => {
    if (y > LIMIT - 14) {
      doc.addPage();
      y = TOP;
    }
    const startY = y - 3.5;
    y = para(doc, CONDITION_LABELS[k] || k, M + 4, y, CW - 4, {
      size: 8.8,
      style: "bold",
      color: C.head,
    });
    y = para(doc, v, M + 4, y, CW - 4, { size: 8.8 });
    // barre d'accent sur la hauteur du bloc (si pas de saut de page)
    if (y > startY && startY >= TOP - 5) {
      doc.setFillColor(...C.accent);
      doc.rect(M, startY, 1, y - startY - 2, "F");
    }
    y += 3;
  });
  return y + 3;
}

function drawSignatures(doc, y, isContract) {
  if (y > LIMIT - 42) {
    doc.addPage();
    y = TOP;
  }
  const w = (CW - 8) / 2;
  const h = 34;
  const boxes = [
    [
      M,
      isContract ? "Le client – Lu et approuvé" : "Le client – Bon pour accord",
    ],
    [M + w + 8, "Pour l’entreprise"],
  ];
  boxes.forEach(([x, label]) => {
    doc.setFillColor(...C.zebra);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "F");
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "S");
    setText(doc, { size: 8.8, style: "bold", color: C.head });
    doc.text(label, x + 5, y + 7);
    setText(doc, { size: 7.6, color: C.muted });
    doc.text("Date, signature et cachet", x + 5, y + h - 4);
  });
  return y + h + 4;
}

// Décor de page (bande haute) + pied de page, sur toutes les pages
function drawFooters(doc, d, title, company, contractStart, contractLabel) {
  const n = doc.getNumberOfPages();
  const legal = join(
    [
      company.ice && `ICE : ${company.ice}`,
      company.if && `IF : ${company.if}`,
      company.rc && `RC : ${company.rc}`,
      company.patente && `Patente : ${company.patente}`,
      company.cnss && `CNSS : ${company.cnss}`,
    ],
    "   ·   ",
  );
  const identity = join(
    [
      company.raisonSociale,
      company.formeJuridique,
      join([company.adresse, company.ville]),
    ],
    " – ",
  );
  const rib = company.rib ? `RIB : ${company.rib}` : "";

  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    const inContract = contractStart && i >= contractStart;

    // Bande haute
    doc.setFillColor(...C.head);
    doc.rect(0, 0, PAGE_W, 4, "F");
    doc.setFillColor(...C.accent);
    doc.rect(0, 0, 45, 4, "F");

    // Pied de page
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.3);
    doc.line(M, PAGE_H - 23, PAGE_W - M, PAGE_H - 23);
    setText(doc, { size: 7.2, color: C.muted });
    let fy = PAGE_H - 18.5;
    [identity, legal, rib].filter(Boolean).forEach((l) => {
      doc.text(l, PAGE_W / 2, fy, { align: "center", maxWidth: CW });
      fy += 3.5;
    });
    setText(doc, { size: 7.5, color: C.muted });
    const left = inContract
      ? `${contractLabel} – annexé au devis N° ${d.numero || ""}`
      : `${title} N° ${d.numero || ""}`;
    doc.text(left, M, PAGE_H - 7);
    setText(doc, { size: 7.5, style: "bold", color: C.head });
    doc.text(`Page ${i} / ${n}`, PAGE_W - M, PAGE_H - 7, { align: "right" });
  }
}

function drawForageAdvanceBox(doc, d, t, y) {
  const a = d.avance || {};
  if (!a.active) return y;
  const dev = d.devise || "MAD";
  const isDetailed = a.mode === "forage_mobilisation";
  let pct,
    avanceHT,
    tvaRate,
    tvaAmount,
    rows = [];
  if (isDetailed) {
    const metres = Number(a.metresLineaires) || 0;
    const prix = Number(a.prixMetre) || 0;
    const mobilisation = Number(a.forfaitMobilisation) || 0;
    const base = metres * prix + mobilisation;
    pct = Number(a.pourcentage) || 0;
    avanceHT = (base * pct) / 100;
    tvaRate = Number(a.tva) || 0;
    tvaAmount = (avanceHT * tvaRate) / 100;
    rows = [
      ["Objectif de forage", a.objectif || "Forage RC"],
      ["Prix minimum de forage HT / m", amt(prix, dev)],
      ["Base forage HT", amt(metres * prix, dev)],
      ["Forfait de mobilisation HT", amt(mobilisation, dev)],
      ["Assiette forage + mobilisation HT", amt(base, dev)],
    ];
  } else {
    avanceHT =
      a.type === "pourcentage"
        ? (t.totalTTC * (Number(a.value) || 0)) / 100
        : Number(a.value) || 0;
    tvaRate = (t.totalTVA / (t.totalHT || 1)) * 100 || 0;
    tvaAmount = (avanceHT * tvaRate) / 100;
    pct = 0;
    rows = [["Avance calculée", amt(avanceHT, dev)]];
  }
  const totalTTC = avanceHT + tvaAmount;
  const height = 14 + rows.length * 5.5 + (isDetailed ? 16 : 0) + 27;
  if (y + height > LIMIT) {
    doc.addPage();
    y = TOP;
  }

  // Carte
  doc.setFillColor(...C.zebra);
  doc.roundedRect(M, y, CW, height, 2, 2, "F");
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.roundedRect(M, y, CW, height, 2, 2, "S");
  doc.setFillColor(...C.accent);
  doc.rect(M, y + 2, 1.4, height - 4, "F");

  setText(doc, { size: 9.2, style: "bold", color: C.head });
  doc.text(
    isDetailed
      ? "Avance sur forage et forfait de mobilisation"
      : "Avance / acompte",
    M + 6,
    y + 7,
  );

  let ry = y + 14;
  rows.forEach(([label, value], i) => {
    if (i % 2 === 0) {
      doc.setFillColor(...C.soft);
      doc.rect(M + 4, ry - 3.8, CW - 8, 5.5, "F");
    }
    setText(doc, { size: 8.2, color: C.text });
    doc.text(label, M + 6, ry);
    setText(doc, { size: 8.2, style: "bold", color: C.ink });
    doc.text(value, M + CW - 6, ry, { align: "right" });
    ry += 5.5;
  });

  if (isDetailed) {
    const metres = Number(a.metresLineaires) || 0;
    const prix = Number(a.prixMetre) || 0;
    setText(doc, { size: 7.8, color: C.muted });
    doc.text(
      `${num(metres)} m × ${amt(prix, dev)} / m + ${amt(a.forfaitMobilisation, dev)}`,
      M + 6,
      ry + 1,
    );
    doc.text(
      `= (${amt(metres * prix, dev)} + ${amt(a.forfaitMobilisation, dev)}) × ${num(pct)} %`,
      M + 6,
      ry + 5.5,
    );
    setText(doc, { size: 8.5, style: "bold", color: C.ink });
    doc.text(`= ${amt(avanceHT, dev)} HT`, M + 6, ry + 10.5);
    ry += 16;
  }

  doc.setDrawColor(...C.line);
  doc.line(M + 5, ry + 2, M + CW - 5, ry + 2);
  [
    ["Avance totale HT", amt(avanceHT, dev)],
    [`TVA (${num(tvaRate)} %)`, amt(tvaAmount, dev)],
  ].forEach(([label, value], i) => {
    setText(doc, { size: 8.4, color: C.text });
    doc.text(label, M + 6, ry + 8 + i * 5);
    doc.text(value, M + CW - 6, ry + 8 + i * 5, { align: "right" });
  });

  doc.setFillColor(...C.head);
  doc.roundedRect(M + 4, ry + 16, CW - 8, 8, 1.5, 1.5, "F");
  setText(doc, { size: 9.2, style: "bold", color: C.white });
  doc.text("AVANCE À VERSER TTC", M + 8, ry + 21.3);
  doc.text(amt(totalTTC, dev), M + CW - 8, ry + 21.3, { align: "right" });
  return y + height + 7;
}

/* ───────────── Partie contrat (pages suivant le devis) ───────────── */
function partyText(p, role) {
  const bits = [
    p.raisonSociale,
    p.formeJuridique,
    join([p.adresse, p.ville, p.pays]) &&
      `dont le siège est situé à ${join([p.adresse, p.ville, p.pays])}`,
    p.rc && `immatriculée au Registre de Commerce sous le n° ${p.rc}`,
    p.ice && `ICE n° ${p.ice}`,
    p.if && `IF n° ${p.if}`,
    p.representant &&
      `représentée par ${p.representant}${p.fonctionRepresentant ? `, en qualité de ${p.fonctionRepresentant}` : ""}`,
  ].filter(Boolean);
  return `${bits.join(", ")}, ci-après désignée « ${role} ».`;
}

function drawContractTariffs(doc, d, t, y, articleNumber = 1) {
  const rows = t.lines || [];
  if (!rows.length) return y;
  if (y > LIMIT - 30) {
    doc.addPage();
    y = TOP;
  }
  y = para(
    doc,
    `ARTICLE ${articleNumber} – TARIFS (BORDEREAU DES PRIX UNITAIRES)`,
    M,
    y,
    CW,
    { size: 9.3, style: "bold", color: C.head },
  );
  y += 1.5;
  return drawTable(doc, rows, y);
}

function drawContractDocument(doc, d, t, company, extra) {
  const type = extra.contractType || {};
  const cl = d.client || {};
  const pr = d.projet || {};
  const dev = d.devise || "MAD";
  const typeName = String(type.nom || "Contrat de forage");
  const advance = d.avance || {};

  const vars = {
    entreprise: company.raisonSociale,
    client: cl.raisonSociale,
    projet: pr.nom,
    reference_projet: pr.reference,
    adresse_chantier: join([pr.adresseChantier, pr.ville]),
    maitre_ouvrage: pr.maitreOuvrage,
    maitre_oeuvre: pr.maitreOeuvre,
    bureau_etudes: pr.bureauEtudes,
    numero_devis: d.numero,
    date: fdate(d.date),
    type_contrat: typeName,
    total_ht: amt(t.totalHT, dev),
    total_tva: amt(t.totalTVA, dev),
    total_ttc: amt(t.totalTTC, dev),
    devise: dev,
    avance: d.avance?.active
      ? amt(
          d.avance.type === "pourcentage"
            ? (t.totalTTC * (Number(d.avance.value) || 0)) / 100
            : d.avance.value,
          dev,
        )
      : "aucune",
  };
  const fill = (txt) =>
    String(txt || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) =>
      vars[k] ? String(vars[k]) : "……………",
    );

  // Titre
  let y = TOP + 6;
  if (extra.logo) {
    const ratio = Math.min(25 / extra.logo.width, 22 / extra.logo.height);
    doc.addImage(
      extra.logo.data,
      "PNG",
      M,
      13,
      extra.logo.width * ratio,
      extra.logo.height * ratio,
    );
  }
  setText(doc, { size: 17, style: "bold", color: C.ink });
  doc.text(typeName.toUpperCase(), PAGE_W / 2, y, {
    align: "center",
    maxWidth: CW - 60,
  });
  y += 7;
  setText(doc, { size: 9, color: C.muted });
  doc.text(
    join(
      [
        `Réf. devis : ${d.numero || ""}`,
        pr.reference && `Projet : ${pr.reference}`,
        `Date : ${fdate(d.date)}`,
      ],
      "   |   ",
    ),
    PAGE_W / 2,
    y,
    { align: "center" },
  );
  y += 4;
  if (type.description) {
    setText(doc, { size: 8.5, color: C.muted });
    doc.text(
      doc.splitTextToSize(String(type.description), CW - 20),
      PAGE_W / 2,
      y + 3,
      { align: "center" },
    );
    y += 6;
  }
  y += 2;
  doc.setDrawColor(...C.line);
  doc.setLineWidth(0.3);
  doc.line(M, y, PAGE_W - M, y);
  doc.setDrawColor(...C.accent);
  doc.setLineWidth(0.9);
  doc.line(PAGE_W / 2 - 15, y, PAGE_W / 2 + 15, y);
  y += 9;

  // Parties
  y = para(doc, "ENTRE LES SOUSSIGNÉS", M, y, CW, {
    size: 9.5,
    style: "bold",
    color: C.head,
  });
  y =
    para(doc, partyText(company, "l’Entreprise"), M, y + 1, CW, { size: 9 }) +
    1;
  y =
    para(doc, "D’UNE PART,", M, y, CW, {
      size: 8.8,
      style: "bold",
      color: C.ink,
    }) + 2;
  y = para(doc, "ET", M, y, CW, { size: 9.5, style: "bold", color: C.head });
  y = para(doc, partyText(cl, "le Client"), M, y + 1, CW, { size: 9 }) + 1;
  y =
    para(doc, "D’AUTRE PART,", M, y, CW, {
      size: 8.8,
      style: "bold",
      color: C.ink,
    }) + 2;
  y =
    para(doc, "IL A ÉTÉ CONVENU ET ARRÊTÉ CE QUI SUIT :", M, y, CW, {
      size: 9.5,
      style: "bold",
      color: C.head,
    }) + 3;

  // Encadré récapitulatif du projet
  const lines = [
    pr.nom && { t: `Projet : ${pr.nom}`, b: true },
    pr.reference && { t: `Référence : ${pr.reference}` },
    join([pr.adresseChantier, pr.ville]) && {
      t: `Chantier : ${join([pr.adresseChantier, pr.ville])}`,
    },
    pr.maitreOuvrage && { t: `Maître d’ouvrage : ${pr.maitreOuvrage}` },
    pr.maitreOeuvre && { t: `Maître d’œuvre : ${pr.maitreOeuvre}` },
    pr.bureauEtudes && { t: `Bureau d’études : ${pr.bureauEtudes}` },
    (pr.dateDebut || pr.dateFin) && {
      t: `Période : ${join([fdate(pr.dateDebut), fdate(pr.dateFin)], " au ")}`,
    },
    {
      t: `Montant du marché : ${amt(t.totalHT, dev)} HT  ·  ${amt(t.totalTTC, dev)} TTC`,
      b: true,
    },
  ].filter(Boolean);
  const h = measure(doc, lines, CW) + 16;
  if (y + h > LIMIT) {
    doc.addPage();
    y = TOP;
  }
  infoBox(doc, M, y, CW, h, "Désignation du projet objet du contrat", lines);
  y += h + 9;

  // Les blocs du contrat suivent l'ordre choisi dans l'éditeur avant génération.
  const defaultLayout = ["tarifs", "avance", "articles"];
  const layout = Array.isArray(extra.contractLayout)
    ? extra.contractLayout
    : defaultLayout;
  let articleNumber = 1;
  layout.forEach((section) => {
    if (section === "tarifs") {
      if ((d.lignes || []).length) {
        y = drawContractTariffs(doc, d, t, y, articleNumber++);
      }
    } else if (section === "avance" && advance.active) {
      y = drawForageAdvanceBox(doc, d, t, y);
    } else if (section === "articles") {
      const arts = (extra.contractArticles || []).filter(
        (a) => a.actif !== false,
      );
      arts.forEach((a) => {
        if (y > LIMIT - 22) {
          doc.addPage();
          y = TOP;
        }
        y = para(
          doc,
          `ARTICLE ${articleNumber++} – ${fill(a.titre)}`,
          M,
          y,
          CW,
          {
            size: 9.3,
            style: "bold",
            color: C.head,
          },
        );
        y =
          para(doc, fill(a.contenu), M, y + 0.6, CW, { size: 8.8, lh: 4.5 }) +
          4;
      });
    }
  });

  // Clôture + signatures
  if (y > LIMIT - 50) {
    doc.addPage();
    y = TOP;
  }
  y =
    para(
      doc,
      "Fait en deux exemplaires originaux, à ………………………………, le ………………………………",
      M,
      y + 2,
      CW,
      { size: 9 },
    ) + 5;
  drawSignatures(doc, y, true);
}

/* ───────────── Fonction principale ───────────── */
export async function generateCommercialPdf(
  d,
  title = "DEVIS",
  entreprise = {},
  extra = {},
) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const company = {
    ...(d.entreprise || {}),
    ...(entreprise || {}),
  };

  const logo = await loadCompanyLogo(company.logo || d.entreprise?.logo);
  const isContract = title === "CONTRAT";
  const t = calculateTotals(d.lignes || []);
  let contractStart = null;

  if (isContract) {
    contractStart = 1;
    drawContractDocument(doc, d, t, company, {
      ...extra,
      logo,
      contractType: extra.contractType || {
        nom: d.type || "Contrat de forage",
      },
      contractArticles: extra.contractArticles || d.articles || [],
    });
  } else {
    let y = drawHeader(doc, d, title, company, logo);
    const objet = d.typePrestation;
    if (objet) {
      setText(doc, { size: 9.5, style: "bold", color: C.head });
      doc.text("Objet : ", M, y);
      const lw = doc.getTextWidth("Objet : ");
      setText(doc, { size: 9.5, color: C.text });
      doc.text(String(objet), M + lw, y);
      y += 8;
    }
    y = drawParties(doc, d, y);
    if ((d.lignes || []).length) {
      y = heading(doc, "Bordereau des prix unitaires", y);
      y = drawTable(doc, t.lines, y);
      y = drawTotals(doc, d, t, y);
    }
    y = drawConditions(doc, d, y);
    drawSignatures(doc, y, false);

    // Le contrat commence toujours sur une nouvelle page après le devis.
    if (extra && extra.contractType) {
      doc.addPage();
      contractStart = doc.getNumberOfPages();
      drawContractDocument(doc, d, t, company, { ...extra, logo });
    }
  }

  drawFooters(
    doc,
    d,
    title,
    company,
    contractStart,
    String((extra.contractType || {}).nom || "Contrat").toUpperCase(),
  );

  const safe = String(d.numero || "document").replace(/[^\w.-]+/g, "_");
  doc.save(`${title}${contractStart ? "_CONTRAT" : ""}_${safe}.pdf`);
}
