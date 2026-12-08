export function calculateLines(lines = []) {
  return lines.map((l) => ({
    ...l,
    quantite: Number(l.quantite) || 0,
    prixUnitaire: Number(l.prixUnitaire) || 0,
    tva: Number(l.tva) || 0,
    montantHT: (Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0),
  }));
}
export function calculateTotals(lines = []) {
  const rows = calculateLines(lines),
    ht = rows.reduce((s, l) => s + l.montantHT, 0),
    tax = rows.reduce((s, l) => s + (l.montantHT * l.tva) / 100, 0);
  return { lines: rows, totalHT: ht, totalTVA: tax, totalTTC: ht + tax };
}
export const money = (n, c = "MAD") =>
  new Intl.NumberFormat("fr-MA", {
    style: "currency",
    currency: c,
    maximumFractionDigits: 2,
  }).format(Number(n) || 0);
