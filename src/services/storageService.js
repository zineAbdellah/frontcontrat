import { initialData } from "../data/initialData";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const LEGACY_KEY = "forage-gestion-v1";

export function loadData() {
  return structuredClone(initialData);
}

function normalizeData(value) {
  const merged = { ...structuredClone(initialData), ...(value || {}) };
  if (!Array.isArray(merged.companies)) merged.companies = [];
  if (
    !merged.companies.length &&
    merged.company?.raisonSociale &&
    merged.company.raisonSociale !== "Votre entreprise de forage"
  ) {
    merged.companies = [
      { ...merged.company, id: uid("company"), statut: "Active" },
    ];
  }
  return merged;
}

export async function loadRemoteData() {
  const response = await fetch(`${API_URL}/data`);
  if (!response.ok)
    throw new Error("Impossible de charger les données depuis le serveur.");
  const result = await response.json();
  if (!result.initialized) {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      try {
        const migrated = normalizeData(JSON.parse(legacy));
        await saveData(migrated);
        localStorage.removeItem(LEGACY_KEY);
        return migrated;
      } catch (error) {
        console.error("Migration des anciennes données impossible:", error);
      }
    }
    const fresh = normalizeData(result.data);
    await saveData(fresh);
    return fresh;
  }
  const merged = normalizeData(result.data);
  if (
    (result.data.companies || []).length === 0 &&
    merged.companies.length > 0
  ) {
    await saveData(merged);
  }
  return merged;
}

export async function saveData(data) {
  const response = await fetch(`${API_URL}/data`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      error.message || "Échec de sauvegarde dans la base de données.",
    );
  }
  return response.json();
}

export function uid(p = "id") {
  return `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
export function nextNumber(items, prefix) {
  const y = new Date().getFullYear();
  const n = (items || [])
    .map((x) =>
      Number(
        String(x.numero || "")
          .split("-")
          .at(-1),
      ),
    )
    .filter(Number.isFinite);
  return `${prefix}-${y}-${String(Math.max(0, ...n) + 1).padStart(3, "0")}`;
}
export function exportBackup(d) {
  const a = document.createElement("a");
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }),
  );
  a.href = u;
  a.download = "sauvegarde-forage.json";
  a.click();
  URL.revokeObjectURL(u);
}

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

export async function uploadCompanyLogo(file) {
  const formData = new FormData();
  formData.append("logo", file);

  const response = await fetch(`${API_URL}/uploads/companies`, {
    method: "POST",
    body: formData,
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Erreur lors de l'upload du logo.");
  }

  return result.logo;
}

export function getAssetUrl(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${API_ORIGIN}${path}`;
}
