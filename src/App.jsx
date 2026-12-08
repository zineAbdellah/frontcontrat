import React, { useEffect, useMemo, useState } from "react";
import {
  Routes,
  Route,
  NavLink,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Users,
  FolderKanban,
  BookOpen,
  FileText,
  FilePlus2,
  Settings,
  Download,
  Plus,
  Search,
  Trash2,
  Edit3,
  Copy,
  Printer,
  ArrowLeft,
  CheckCircle2,
  Menu,
  X,
  Save,
  FileDown,
  RefreshCw,
} from "lucide-react";
import {
  loadData,
  saveData,
  loadRemoteData,
  uid,
  exportBackup,
  nextNumber,
} from "./services/storageService";
import { calculateTotals, money } from "./services/calculationService";
import { generateCommercialPdf } from "./services/pdfService";
import {
  createDevis,
  duplicateDevis,
  convertDevisToContract,
} from "./services/devisService";
import { uploadCompanyLogo, getAssetUrl } from "./services/storageService";

const nav = [
  ["/dashboard", "Tableau de bord", LayoutDashboard],
  ["/companies", "Sociétés", Building2],
  ["/clients", "Clients", Users],
  ["/projects", "Projets", FolderKanban],
  ["/articles", "Bibliothèque BPU", BookOpen],
  ["/contract-articles", "Articles contractuels", FileText],
  ["/contract-types", "Types de contrats", Settings],
  ["/devis", "Devis", FilePlus2],
  ["/contracts", "Contrats", FileText],
  ["/settings", "Paramètres", Settings],
];
const blankClient = {
  raisonSociale: "",
  formeJuridique: "",
  adresse: "",
  ville: "",
  pays: "Maroc",
  telephone: "",
  email: "",
  ice: "",
  if: "",
  rc: "",
  patente: "",
  representant: "",
  fonctionRepresentant: "",
};
const blankProject = {
  reference: "",
  nom: "",
  clientId: "",
  adresseChantier: "",
  ville: "",
  pays: "Maroc",
  maitreOuvrage: "",
  maitreOeuvre: "",
  bureauEtudes: "",
  description: "",
  dateDebut: "",
  dateFin: "",
  observations: "",
};

const CONDITION_LABELS = {
  paiement: "Conditions de paiement",
  delai: "Délai d’exécution",
  validite: "Validité de l’offre",
  realisation: "Conditions de réalisation",
  facturation: "Modalités de facturation",
  observations: "Observations",
  particulieres: "Conditions particulières",
};

// Génère le PDF d'un devis. Avec withContract = true, le contrat
// (selon le type choisi) est ajouté sur une page neuve après le devis.
function pdfDevis(
  d,
  data,
  withContract = false,
  typeId = "",
  contractLayout = ["tarifs", "avance", "articles"],
) {
  const company = d.entreprise || data.company;
  if (!withContract) {
    generateCommercialPdf(d, "DEVIS", company);
    return;
  }
  const inferred =
    `${d.typePrestation || ""} ${(d.lignes || []).map((l) => l.designation || "").join(" ")}`.toLowerCase();
  const guessed =
    data.contractTypes.find(
      (x) => inferred.includes("rc") && /rc/i.test(x.nom),
    ) ||
    data.contractTypes.find(
      (x) => inferred.includes("carott") && /carott/i.test(x.nom),
    );
  const contractType = data.contractTypes.find((x) => x.id === typeId) ||
    guessed ||
    data.contractTypes.find((x) => /rc/i.test(x.nom)) ||
    data.contractTypes[0] || { nom: "Contrat de forage" };
  generateCommercialPdf(d, "DEVIS", company, {
    contractType,
    contractArticles: data.contractArticles,
    contractLayout,
  });
}

export default function App() {
  const [data, setData] = useState(loadData),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(""),
    [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    loadRemoteData()
      .then((remote) => {
        if (active) {
          setData(remote);
          setReady(true);
        }
      })
      .catch((error) => {
        if (active) {
          setToast(error.message);
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(async () => {
      try {
        setSaving(true);
        await saveData(data);
      } catch (error) {
        setToast(error.message);
      } finally {
        setSaving(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [data, ready]);
  const update = (key, val) => setData((d) => ({ ...d, [key]: val }));
  const notify = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };
  const ctx = { data, setData, update, notify };
  if (!ready)
    return (
      <div className="shell">
        <main className="main-content">
          <div className="panel" style={{ margin: 32, padding: 28 }}>
            Connexion à la base de données...
          </div>
        </main>
      </div>
    );
  return (
    <div className="shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">FG</div>
          <div>
            <b>FORAGE GESTION</b>
            <small>ERP • COMMERCIAL</small>
          </div>
          <button className="mobile-close" onClick={() => setMobile(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="side-label">ESPACE DE TRAVAIL</div>
        <nav>
          {nav.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobile(false)}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="avatar">FG</div>
          <div>
            <b>Administrateur</b>
            <small>Gestion locale</small>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobile(true)}>
            <Menu />
          </button>
          <div>
            <span className="eyebrow">ESPACE DE GESTION</span>
            <b>Gestion des travaux de forage</b>
          </div>
          <div className="top-actions">
            <button className="btn light" onClick={() => exportBackup(data)}>
              <Download size={16} /> Sauvegarder
            </button>
            <span className="status-dot" />{" "}
            <small>
              {saving ? "Enregistrement…" : "Synchronisé avec le serveur"}
            </small>
          </div>
        </header>
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard {...ctx} />} />
            <Route path="/dashboard" element={<Dashboard {...ctx} />} />
            <Route path="/companies" element={<Company {...ctx} />} />
            <Route path="/company" element={<Company {...ctx} />} />
            <Route path="/clients" element={<Clients {...ctx} />} />
            <Route path="/projects" element={<Projects {...ctx} />} />
            <Route path="/articles" element={<Articles {...ctx} />} />
            <Route
              path="/contract-articles"
              element={<ContractArticles {...ctx} />}
            />
            <Route
              path="/contract-types"
              element={<ContractTypes {...ctx} />}
            />
            <Route path="/devis" element={<DevisList {...ctx} />} />
            <Route path="/devis/new" element={<DevisForm {...ctx} />} />
            <Route path="/devis/:id/edit" element={<DevisForm {...ctx} />} />
            <Route path="/devis/:id" element={<DevisDetail {...ctx} />} />
            <Route path="/contracts" element={<Contracts {...ctx} />} />
            <Route
              path="/contracts/:id"
              element={<ContractDetail {...ctx} />}
            />
            <Route path="/settings" element={<SettingsPage {...ctx} />} />
            <Route path="*" element={<Dashboard {...ctx} />} />
          </Routes>
        </div>
      </main>
      {toast && (
        <div className="toast">
          <CheckCircle2 size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
function PageHead({ eyebrow, title, desc, action }) {
  return (
    <div className="page-head">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {action}
    </div>
  );
}
function Dashboard({ data }) {
  const amount = data.contracts.reduce((s, c) => s + (c.totalTTC || 0), 0);
  return (
    <>
      <PageHead
        eyebrow="VUE D’ENSEMBLE"
        title="Tableau de bord"
        desc="Suivez votre activité commerciale et vos documents."
      />
      <div className="stats">
        <Stat label="Clients" value={data.clients.length} hint="Base clients" />
        <Stat
          label="Projets"
          value={data.projects.length}
          hint="Chantiers enregistrés"
        />
        <Stat
          label="Devis"
          value={data.devis.length}
          hint={`${data.devis.filter((x) => x.statut === "Accepté").length} acceptés`}
        />
        <Stat
          label="Contrats"
          value={data.contracts.length}
          hint={money(amount)}
        />
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-title">
            <div>
              <h3>Derniers devis</h3>
              <p>Activité commerciale récente</p>
            </div>
            <NavLink className="text-link" to="/devis">
              Voir tout →
            </NavLink>
          </div>
          <DataTable
            headers={["Numéro", "Client", "Date", "Montant TTC", "Statut"]}
            rows={data.devis
              .slice(-5)
              .reverse()
              .map((d) => [
                d.numero,
                d.client?.raisonSociale || "—",
                d.date,
                money(d.totalTTC, d.devise),
                d.statut,
              ])}
          />
          {!data.devis.length && <Empty text="Aucun devis pour le moment." />}
        </section>
        <section className="panel">
          <div className="panel-title">
            <div>
              <h3>Accès rapides</h3>
              <p>Créer et gérer vos documents</p>
            </div>
          </div>
          <div className="quick-links">
            <NavLink to="/devis/new">
              <FilePlus2 />
              Créer un devis<span>→</span>
            </NavLink>
            <NavLink to="/clients">
              <Users />
              Ajouter un client<span>→</span>
            </NavLink>
            <NavLink to="/projects">
              <FolderKanban />
              Gérer les projets<span>→</span>
            </NavLink>
            <NavLink to="/contracts">
              <FileText />
              Consulter les contrats<span>→</span>
            </NavLink>
          </div>
        </section>
      </div>
      <div className="notice">
        <b>Stockage local activé</b>
        <span>
          Les données sont enregistrées dans le navigateur utilisé. Exportez
          régulièrement une sauvegarde JSON depuis le bouton en haut.
        </span>
      </div>
    </>
  );
}
function Stat({ label, value, hint }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}
function Empty({ text }) {
  return <div className="empty">{text}</div>;
}
function DataTable({ headers, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder = "",
  required = false,
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required ? " *" : ""}
      </span>
      <input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function TextField({ label, value, onChange, rows = 3 }) {
  return (
    <label className="field full">
      <span>{label}</span>
      <textarea
        rows={rows}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function CrudPage({
  data,
  update,
  keyName,
  title,
  desc,
  fields,
  columns,
  makeItem,
  notify,
}) {
  const [search, setSearch] = useState(""),
    [form, setForm] = useState(null);
  const items = data[keyName] || [];
  const filtered = items.filter((x) =>
    JSON.stringify(x).toLowerCase().includes(search.toLowerCase()),
  );
  const save = (e) => {
    e.preventDefault();
    if (form.id) {
      update(
        keyName,
        items.map((x) => (x.id === form.id ? form : x)),
      );
    } else update(keyName, [...items, { ...form, id: uid(keyName) }]);
    setForm(null);
    notify("Informations enregistrées.");
  };
  const remove = (id) => {
    if (confirm("Confirmer la suppression ?")) {
      update(
        keyName,
        items.filter((x) => x.id !== id),
      );
      notify("Élément supprimé.");
    }
  };
  return (
    <>
      <PageHead
        eyebrow="RÉFÉRENTIELS"
        title={title}
        desc={desc}
        action={
          <button className="btn primary" onClick={() => setForm(makeItem())}>
            <Plus size={16} /> Ajouter
          </button>
        }
      />
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input
            placeholder="Rechercher…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="muted">{filtered.length} élément(s)</span>
      </div>
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  {columns.map((c) => (
                    <td key={c.key}>
                      {c.render ? c.render(item) : item[c.key] || "—"}
                    </td>
                  ))}
                  <td>
                    <div className="row-actions">
                      <button
                        title="Modifier"
                        onClick={() => setForm({ ...item })}
                      >
                        <Edit3 size={16} />
                      </button>
                      <button title="Supprimer" onClick={() => remove(item.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <Empty text="Aucun élément trouvé." />}
        </div>
      </div>
      {form && (
        <Modal
          title={form.id ? "Modifier" : "Ajouter"}
          close={() => setForm(null)}
        >
          <form onSubmit={save}>
            <div className="form-grid">
              {fields.map((f) =>
                f.type === "image" ? (
                  <div className="field" key={f.key}>
                    <span>{f.label}</span>

                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;

                        if (file.size > 2 * 1024 * 1024) {
                          notify("Le logo ne doit pas dépasser 2 Mo.");
                          e.target.value = "";
                          return;
                        }

                        try {
                          const logo = await uploadCompanyLogo(file);

                          setForm((prev) => ({
                            ...prev,
                            [f.key]: logo,
                          }));

                          notify("Logo téléchargé avec succès.");
                        } catch (error) {
                          notify(error.message);
                        }

                        e.target.value = "";
                      }}
                    />

                    {form[f.key] && (
                      <img
                        src={getAssetUrl(form[f.key])}
                        alt="Logo société"
                        style={{
                          width: 100,
                          height: 100,
                          objectFit: "contain",
                          marginTop: 10,
                          border: "1px solid #ddd",
                          borderRadius: 8,
                          padding: 8,
                        }}
                      />
                    )}
                  </div>
                ) : f.type === "textarea" ? (
                  <TextField
                    key={f.key}
                    label={f.label}
                    value={form[f.key]}
                    onChange={(v) => setForm({ ...form, [f.key]: v })}
                  />
                ) : f.type === "select" ? (
                  <label className="field" key={f.key}>
                    <span>{f.label}</span>
                    <select
                      value={form[f.key] || ""}
                      onChange={(e) =>
                        setForm({ ...form, [f.key]: e.target.value })
                      }
                    >
                      <option value="">Sélectionner…</option>
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <Field
                    key={f.key}
                    label={f.label}
                    type={f.type || "text"}
                    value={form[f.key]}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        [f.key]: f.type === "number" ? Number(v) : v,
                      })
                    }
                  />
                ),
              )}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn light"
                onClick={() => setForm(null)}
              >
                Annuler
              </button>
              <button className="btn primary">
                <Save size={16} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
function Modal({ title, children, close }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className="modal">
        <div className="modal-head">
          <h3>{title}</h3>
          <button onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Company(p) {
  return (
    <CrudPage
      {...p}
      keyName="companies"
      title="Sociétés"
      desc="Gérez les sociétés émettrices et leurs logos."
      makeItem={() => ({
        raisonSociale: "",
        logo: "",
        formeJuridique: "",
        adresse: "",
        ville: "",
        pays: "Maroc",
        telephone: "",
        email: "",
        siteWeb: "",
        ice: "",
        if: "",
        rc: "",
        patente: "",
        cnss: "",
        representant: "",
        fonctionRepresentant: "",
        rib: "",
        statut: "Active",
      })}
      columns={[
        {
          key: "logo",
          label: "Logo",
          render: (item) =>
            item.logo ? (
              <img
                src={getAssetUrl(item.logo)}
                alt={`Logo ${item.raisonSociale}`}
                style={{
                  width: 55,
                  height: 55,
                  objectFit: "contain",
                  borderRadius: 8,
                  background: "#fff",
                  padding: 4,
                }}
              />
            ) : (
              "—"
            ),
        },
        { key: "raisonSociale", label: "Raison sociale" },
        { key: "ville", label: "Ville" },
        { key: "telephone", label: "Téléphone" },
        { key: "email", label: "Email" },
        { key: "ice", label: "ICE" },
        { key: "statut", label: "Statut" },
      ]}
      fields={[
        { key: "logo", label: "Logo de la société", type: "image" },
        { key: "raisonSociale", label: "Raison sociale" },
        { key: "formeJuridique", label: "Forme juridique" },
        { key: "adresse", label: "Adresse" },
        { key: "ville", label: "Ville" },
        { key: "pays", label: "Pays" },
        { key: "telephone", label: "Téléphone" },
        { key: "email", label: "Email" },
        { key: "siteWeb", label: "Site web" },
        { key: "ice", label: "ICE" },
        { key: "if", label: "IF" },
        { key: "rc", label: "Registre de commerce" },
        { key: "patente", label: "Patente" },
        { key: "cnss", label: "CNSS" },
        { key: "representant", label: "Représentant légal" },
        { key: "fonctionRepresentant", label: "Fonction du représentant" },
        { key: "rib", label: "RIB / Coordonnées bancaires" },
        {
          key: "statut",
          label: "Statut",
          type: "select",
          options: [
            { value: "Active", label: "Active" },
            { value: "Inactive", label: "Inactive" },
          ],
        },
      ]}
    />
  );
}

function Clients(p) {
  return (
    <CrudPage
      {...p}
      keyName="clients"
      title="Clients"
      desc="Gérez les coordonnées administratives et commerciales de vos clients."
      makeItem={() => ({ ...blankClient })}
      columns={[
        { key: "raisonSociale", label: "Raison sociale" },
        { key: "ville", label: "Ville" },
        { key: "telephone", label: "Téléphone" },
        { key: "email", label: "Email" },
        { key: "ice", label: "ICE" },
      ]}
      fields={[
        { key: "raisonSociale", label: "Raison sociale" },
        { key: "formeJuridique", label: "Forme juridique" },
        { key: "adresse", label: "Adresse" },
        { key: "ville", label: "Ville" },
        { key: "pays", label: "Pays" },
        { key: "telephone", label: "Téléphone" },
        { key: "email", label: "Email" },
        { key: "ice", label: "ICE" },
        { key: "if", label: "IF" },
        { key: "rc", label: "RC" },
        { key: "patente", label: "Patente" },
        { key: "representant", label: "Représentant" },
        { key: "fonctionRepresentant", label: "Fonction" },
      ]}
    />
  );
}
function Projects(p) {
  return (
    <CrudPage
      {...p}
      keyName="projects"
      title="Projets"
      desc="Associez les chantiers à vos clients et centralisez leurs informations."
      makeItem={() => ({ ...blankProject })}
      columns={[
        { key: "reference", label: "Référence" },
        { key: "nom", label: "Projet" },
        {
          key: "clientId",
          label: "Client",
          render: (i) =>
            p.data.clients.find((c) => c.id === i.clientId)?.raisonSociale ||
            "—",
        },
        { key: "ville", label: "Ville" },
        { key: "adresseChantier", label: "Adresse chantier" },
      ]}
      fields={[
        { key: "reference", label: "Référence" },
        { key: "nom", label: "Nom du projet" },
        {
          key: "clientId",
          label: "Client associé",
          type: "select",
          options: p.data.clients.map((c) => ({
            value: c.id,
            label: c.raisonSociale,
          })),
        },
        { key: "adresseChantier", label: "Adresse du chantier" },
        { key: "ville", label: "Ville" },
        { key: "pays", label: "Pays" },
        { key: "maitreOuvrage", label: "Maître d’ouvrage" },
        { key: "maitreOeuvre", label: "Maître d’œuvre" },
        { key: "bureauEtudes", label: "Bureau d’études" },
        { key: "dateDebut", label: "Date début", type: "date" },
        { key: "dateFin", label: "Date fin", type: "date" },
        { key: "description", label: "Description", type: "textarea" },
        { key: "observations", label: "Observations", type: "textarea" },
      ]}
    />
  );
}
function Articles(p) {
  return (
    <CrudPage
      {...p}
      keyName="articles"
      title="Bibliothèque BPU"
      desc="Bibliothèque commune des prestations et prix unitaires HT."
      makeItem={() => ({
        code: "",
        designation: "",
        description: "",
        type: "Tous",
        unite: "ML",
        prix: 0,
        tva: Number(p.data.settings.tva) || 20,
        actif: true,
      })}
      columns={[
        { key: "code", label: "Code" },
        { key: "designation", label: "Désignation" },
        { key: "unite", label: "Unité" },
        {
          key: "prix",
          label: "Prix unitaire HT",
          render: (i) => money(i.prix),
        },
        { key: "tva", label: "TVA %" },
      ]}
      fields={[
        { key: "code", label: "Code" },
        { key: "designation", label: "Désignation" },
        { key: "description", label: "Description", type: "textarea" },
        { key: "type", label: "Type de forage" },
        { key: "unite", label: "Unité" },
        { key: "prix", label: "Prix unitaire HT", type: "number" },
        { key: "tva", label: "TVA %", type: "number" },
      ]}
    />
  );
}
function ContractArticles(p) {
  const [form, setForm] = useState(null);
  const [dragId, setDragId] = useState(null);
  const items = [...(p.data.contractArticles || [])].sort(
    (a, b) => Number(a.ordre || 0) - Number(b.ordre || 0),
  );
  const persistOrder = (ordered) =>
    p.update(
      "contractArticles",
      ordered.map((item, index) => ({ ...item, ordre: index + 1 })),
    );
  const move = (fromId, toId) => {
    const next = [...items];
    const from = next.findIndex((x) => x.id === fromId);
    const to = next.findIndex((x) => x.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    persistOrder(next);
    p.notify("Ordre des articles mis à jour.");
  };
  const save = (e) => {
    e.preventDefault();
    const exists = items.some((x) => x.id === form.id);
    const next = exists
      ? items.map((x) => (x.id === form.id ? form : x))
      : [...items, { ...form, id: uid("contractArticles") }];
    persistOrder(next);
    setForm(null);
    p.notify("Article contractuel enregistré.");
  };
  const remove = (id) => {
    if (!confirm("Confirmer la suppression de cet article ?")) return;
    persistOrder(items.filter((x) => x.id !== id));
    p.notify("Article supprimé.");
  };
  return (
    <>
      <PageHead
        eyebrow="RÉFÉRENTIELS"
        title="Articles contractuels"
        desc="Ajoutez vos clauses puis glissez-déposez-les pour définir leur ordre d’apparition dans le contrat PDF."
        action={
          <button
            className="btn primary"
            onClick={() =>
              setForm({
                ordre: items.length + 1,
                titre: "Nouvel article",
                contenu: "",
                actif: true,
              })
            }
          >
            <Plus size={16} /> Ajouter un article
          </button>
        }
      />
      <div className="notice" style={{ marginBottom: 14 }}>
        <b>Ordre d’apparition dans le contrat</b>
        <span>
          Attrapez la poignée ⠿ et déplacez chaque article. Le numéro ARTICLE 1,
          ARTICLE 2, ARTICLE 3… sera généré automatiquement selon cet ordre lors
          de la création du PDF.
        </span>
      </div>
      <div className="panel" style={{ padding: 14 }}>
        {!items.length ? (
          <Empty text="Aucun article contractuel. Cliquez sur Ajouter un article pour commencer." />
        ) : (
          <div style={{ display: "grid", gap: 9 }}>
            {items.map((item, index) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  setDragId(item.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId) move(dragId, item.id);
                  setDragId(null);
                }}
                onDragEnd={() => setDragId(null)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "13px 14px",
                  border: "1px solid var(--line, #ddd)",
                  borderRadius: 10,
                  background: dragId === item.id ? "#f1f5f9" : "white",
                  opacity: dragId === item.id ? 0.55 : 1,
                  cursor: "grab",
                }}
              >
                <span
                  title="Glisser pour réorganiser"
                  style={{ fontSize: 23, color: "#64748b", userSelect: "none" }}
                >
                  ⠿
                </span>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 9,
                    display: "grid",
                    placeItems: "center",
                    background: "var(--soft, #f3f4f6)",
                    fontWeight: 800,
                  }}
                >
                  {index + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>
                    ARTICLE {index + 1} – {item.titre}
                  </b>
                  <div
                    className="muted"
                    style={{
                      marginTop: 4,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {item.contenu || "Aucun contenu renseigné"}
                  </div>
                </div>
                <div className="row-actions">
                  <button title="Modifier" onClick={() => setForm({ ...item })}>
                    <Edit3 size={16} />
                  </button>
                  <button title="Supprimer" onClick={() => remove(item.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {form && (
        <Modal
          title={
            form.id
              ? "Modifier l’article contractuel"
              : "Ajouter un article contractuel"
          }
          close={() => setForm(null)}
        >
          <form onSubmit={save}>
            <div className="form-grid">
              <Field
                label="Titre de l’article"
                value={form.titre}
                onChange={(v) => setForm({ ...form, titre: v })}
                required
              />
              <TextField
                label="Contenu de l’article"
                rows={7}
                value={form.contenu}
                onChange={(v) => setForm({ ...form, contenu: v })}
              />
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn light"
                onClick={() => setForm(null)}
              >
                Annuler
              </button>
              <button className="btn primary">
                <Save size={16} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
function ContractTypes(p) {
  return (
    <CrudPage
      {...p}
      keyName="contractTypes"
      title="Types de contrats"
      desc="Configurez les modèles et préfixes de numérotation."
      makeItem={() => ({ nom: "", prefixe: "CTR", description: "" })}
      columns={[
        { key: "nom", label: "Type" },
        { key: "prefixe", label: "Préfixe" },
        { key: "description", label: "Description" },
      ]}
      fields={[
        { key: "nom", label: "Nom du modèle" },
        { key: "prefixe", label: "Préfixe" },
        { key: "description", label: "Description" },
      ]}
    />
  );
}
function DevisList({ data, update, notify }) {
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("Tous");
  const go = useNavigate();
  const list = data.devis.filter(
    (d) =>
      (status === "Tous" || d.statut === status) &&
      JSON.stringify([d.numero, d.client?.raisonSociale, d.projet?.nom])
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const del = (id) => {
    if (confirm("Supprimer définitivement ce devis ?")) {
      update(
        "devis",
        data.devis.filter((d) => d.id !== id),
      );
      notify("Devis supprimé.");
    }
  };
  return (
    <>
      <PageHead
        eyebrow="GESTION COMMERCIALE"
        title="Devis"
        desc="Créez, suivez et transformez vos propositions commerciales."
        action={
          <button className="btn primary" onClick={() => go("/devis/new")}>
            <Plus size={16} /> Nouveau devis
          </button>
        }
      />
      <div className="stats compact">
        <Stat
          label="Tous les devis"
          value={data.devis.length}
          hint="Documents"
        />
        <Stat
          label="Brouillons"
          value={data.devis.filter((d) => d.statut === "Brouillon").length}
          hint="À finaliser"
        />
        <Stat
          label="Acceptés"
          value={data.devis.filter((d) => d.statut === "Accepté").length}
          hint="Accord client"
        />
        <Stat
          label="Convertis"
          value={
            data.devis.filter((d) => d.statut === "Converti en contrat").length
          }
          hint="Contrats liés"
        />
      </div>
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input
            placeholder="Numéro, client, projet…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option>Tous</option>
          {[
            "Brouillon",
            "Envoyé",
            "En attente",
            "Accepté",
            "Refusé",
            "Expiré",
            "Converti en contrat",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Numéro",
                  "Date",
                  "Société",
                  "Client",
                  "Projet",
                  "Prestation",
                  "Montant HT",
                  "TVA",
                  "TTC",
                  "Validité",
                  "Statut",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td>
                    <b>{d.numero}</b>
                  </td>
                  <td>{d.date}</td>
                  <td>
                    {d.entreprise?.raisonSociale ||
                      data.companies?.find((c) => c.id === d.companyId)
                        ?.raisonSociale ||
                      "—"}
                  </td>
                  <td>{d.client?.raisonSociale || "—"}</td>
                  <td>{d.projet?.nom || "—"}</td>
                  <td>{d.typePrestation || "—"}</td>
                  <td>{money(d.totalHT, d.devise)}</td>
                  <td>{money(d.totalTVA, d.devise)}</td>
                  <td>
                    <b>{money(d.totalTTC, d.devise)}</b>
                  </td>
                  <td>{d.dateValidite}</td>
                  <td>
                    <span
                      className={`pill ${d.statut === "Accepté" ? "green" : ""}`}
                    >
                      {d.statut}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        title="Consulter"
                        onClick={() => go(`/devis/${d.id}`)}
                      >
                        <FileText size={16} />
                      </button>
                      <button
                        title="Modifier"
                        onClick={() => go(`/devis/${d.id}/edit`)}
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        title="Dupliquer"
                        onClick={() => {
                          update("devis", [...data.devis, duplicateDevis(d)]);
                          notify("Devis dupliqué.");
                        }}
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        title="PDF du devis"
                        onClick={() => pdfDevis(d, data, false)}
                      >
                        <FileDown size={16} />
                      </button>
                      <button
                        title="PDF devis + contrat"
                        onClick={() => pdfDevis(d, data, true)}
                      >
                        <BookOpen size={16} />
                      </button>
                      <button title="Supprimer" onClick={() => del(d.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && (
            <Empty text="Aucun devis correspondant. Créez votre premier devis." />
          )}
        </div>
      </div>
    </>
  );
}
function DevisForm({ data, update, notify }) {
  const { id } = useParams(),
    go = useNavigate(),
    existing = data.devis.find((d) => d.id === id);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState(() =>
    existing
      ? {
          ...structuredClone(existing),
          entreprise: structuredClone(
            existing.entreprise ||
              data.companies?.find((c) => c.id === existing.companyId) ||
              data.company ||
              {},
          ),
          companyId:
            existing.companyId ||
            data.companies?.find(
              (c) => c.raisonSociale === existing.entreprise?.raisonSociale,
            )?.id ||
            "",
        }
      : {
          numero: nextNumber(data.devis, data.settings.prefixDevis || "DEV"),
          date: today,
          dateValidite: new Date(
            Date.now() + (data.settings.validiteDevis || 30) * 86400000,
          )
            .toISOString()
            .slice(0, 10),
          typePrestation: "Forage",
          devise: data.settings.devise || "MAD",
          entreprise: structuredClone(
            data.companies?.find((c) => c.statut !== "Inactive") ||
              data.company ||
              {},
          ),
          companyId:
            data.companies?.find((c) => c.statut !== "Inactive")?.id || "",
          clientId: "",
          projetId: "",
          client: {},
          projet: {},
          lignes: [],
          statut: "Brouillon",
          conditions: {
            paiement: data.settings.conditionsPaiement,
            delai: data.settings.delaiExecution,
            validite: `Devis valable jusqu’au ${new Date(Date.now() + (data.settings.validiteDevis || 30) * 86400000).toLocaleDateString("fr-FR")}`,
            realisation: data.settings.conditionsRealisation,
            facturation: data.settings.modalitesFacturation,
            observations: "",
            particulieres: "",
          },
        },
  );
  const totals = useMemo(() => calculateTotals(form.lignes), [form.lignes]);
  const [contractTypeId, setContractTypeId] = useState(() => {
    const match = data.contractTypes.find((x) => /rc/i.test(x.nom));
    return match?.id || data.contractTypes[0]?.id || "";
  });
  const [contractLayout, setContractLayout] = useState([
    "tarifs",
    "avance",
    "articles",
  ]);
  const [dragSection, setDragSection] = useState("");
  const contractSections = [
    {
      id: "tarifs",
      label: "Article des tarifs (BPU)",
      detail: "Tableau des prestations et prix",
    },
    ...(form.avance?.active
      ? [
          {
            id: "avance",
            label: "Avance sur forage et mobilisation",
            detail: "Encadré de calcul et avance TTC",
          },
        ]
      : []),
    {
      id: "articles",
      label: "Articles du contrat",
      detail: "Clauses et conditions contractuelles",
    },
  ];
  const moveContractSection = (from, to) =>
    setContractLayout((current) => {
      const visible = current.filter((id) =>
        contractSections.some((section) => section.id === id),
      );
      const fromIndex = visible.indexOf(from);
      const toIndex = visible.indexOf(to);
      if (fromIndex < 0 || toIndex < 0) return current;
      visible.splice(toIndex, 0, visible.splice(fromIndex, 1)[0]);
      const hidden = current.filter((id) => !visible.includes(id));
      return [...visible, ...hidden];
    });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const chooseCompany = (id) => {
    const company = data.companies.find((item) => item.id === id);
    setForm((f) => ({
      ...f,
      companyId: id,
      entreprise: structuredClone(company || {}),
    }));
  };
  const setEntreprise = (k, v) =>
    setForm((f) => ({
      ...f,
      entreprise: { ...(f.entreprise || {}), [k]: v },
    }));
  const chooseClient = (id) => {
    const c = data.clients.find((x) => x.id === id) || {};
    setForm((f) => ({
      ...f,
      clientId: id,
      client: structuredClone(c),
      projetId: "",
      projet: {},
    }));
  };
  const chooseProject = (id) => {
    const p = data.projects.find((x) => x.id === id) || {};
    setForm((f) => ({ ...f, projetId: id, projet: structuredClone(p) }));
  };
  const addArticle = (id) => {
    const a = data.articles.find((x) => x.id === id);
    if (!a) return;
    set("lignes", [
      ...form.lignes,
      {
        id: uid("line"),
        articleId: a.id,
        code: a.code,
        designation: a.designation,
        unite: a.unite,
        quantite: 1,
        prixUnitaire: a.prix,
        tva: a.tva,
      },
    ]);
  };
  const changeLine = (id, k, v) =>
    set(
      "lignes",
      form.lignes.map((l) =>
        l.id === id
          ? {
              ...l,
              [k]: ["quantite", "prixUnitaire", "tva"].includes(k)
                ? Number(v)
                : v,
            }
          : l,
      ),
    );
  const save = (e) => {
    e.preventDefault();
    if (!form.client?.raisonSociale) {
      notify("Sélectionnez un client ou renseignez ses coordonnées.");
      return;
    }
    if (!form.lignes.length) {
      notify("Ajoutez au moins une prestation.");
      return;
    }
    const doc = {
      ...form,
      ...totals,
      updatedAt: new Date().toISOString(),
      companyId: form.companyId || null,
      entreprise: structuredClone(form.entreprise || {}),
      client: structuredClone(form.client),
      projet: structuredClone(form.projet),
    };
    if (existing)
      update(
        "devis",
        data.devis.map((d) => (d.id === id ? doc : d)),
      );
    else update("devis", [...data.devis, createDevis(doc)]);
    notify("Devis enregistré.");
    go("/devis");
  };
  return (
    <>
      <PageHead
        eyebrow={existing ? "MODIFICATION" : "NOUVEAU DOCUMENT"}
        title={existing ? "Modifier le devis" : "Créer un devis"}
        desc="Complétez les informations, ajoutez les prestations puis enregistrez votre proposition."
        action={
          <button className="btn light" onClick={() => go("/devis")}>
            <ArrowLeft size={16} /> Retour
          </button>
        }
      />
      <form onSubmit={save} className="devis-layout">
        <div className="devis-main">
          <section className="panel form-panel">
            <SectionTitle n="01" title="Informations générales" />
            <div className="form-grid">
              <Field
                label="Numéro du devis"
                value={form.numero}
                onChange={(v) => set("numero", v)}
                required
              />
              <Field
                label="Date du devis"
                type="date"
                value={form.date}
                onChange={(v) => set("date", v)}
                required
              />
              <Field
                label="Date de validité"
                type="date"
                value={form.dateValidite}
                onChange={(v) => set("dateValidite", v)}
              />
              <Field
                label="Type de prestation"
                value={form.typePrestation}
                onChange={(v) => set("typePrestation", v)}
              />
              <label className="field">
                <span>Devise</span>
                <select
                  value={form.devise}
                  onChange={(e) => set("devise", e.target.value)}
                >
                  <option>MAD</option>
                  <option>EUR</option>
                  <option>USD</option>
                </select>
              </label>
              <label className="field">
                <span>Statut</span>
                <select
                  value={form.statut}
                  onChange={(e) => set("statut", e.target.value)}
                >
                  {[
                    "Brouillon",
                    "Envoyé",
                    "En attente",
                    "Accepté",
                    "Refusé",
                    "Expiré",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <section className="panel form-panel">
            <SectionTitle
              n="02"
              title="Informations de l’entreprise émettrice"
            />
            <p className="muted">
              Sélectionnez une société enregistrée. Ses coordonnées sont
              chargées automatiquement, sans ressaisie.
            </p>
            <div className="form-grid">
              <label className="field full">
                <span>Société émettrice</span>
                <select
                  value={form.companyId || ""}
                  onChange={(e) => chooseCompany(e.target.value)}
                  required
                >
                  <option value="">Sélectionner une société…</option>
                  {(data.companies || [])
                    .filter((company) => company.statut !== "Inactive")
                    .map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.raisonSociale}
                      </option>
                    ))}
                </select>
              </label>
              {Object.entries({
                raisonSociale: "Raison sociale",
                formeJuridique: "Forme juridique",
                adresse: "Adresse",
                ville: "Ville",
                pays: "Pays",
                telephone: "Téléphone",
                email: "Email",
                siteWeb: "Site web",
                ice: "ICE",
                if: "IF",
                rc: "Registre de commerce",
                patente: "Patente",
                cnss: "CNSS",
                representant: "Représentant légal",
                fonctionRepresentant: "Fonction",
                rib: "RIB / Coordonnées bancaires",
              }).map(([k, l]) => (
                <Field
                  key={k}
                  label={l}
                  value={form.entreprise?.[k] || ""}
                  onChange={(v) => setEntreprise(k, v)}
                />
              ))}
            </div>
          </section>
          <section className="panel form-panel">
            <SectionTitle n="03" title="Informations du client" />
            <div className="form-grid">
              <label className="field full">
                <span>Client existant</span>
                <select
                  value={form.clientId}
                  onChange={(e) => chooseClient(e.target.value)}
                >
                  <option value="">Sélectionner un client…</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.raisonSociale}
                    </option>
                  ))}
                </select>
              </label>
              {Object.entries({
                raisonSociale: "Raison sociale",
                formeJuridique: "Forme juridique",
                adresse: "Adresse",
                ville: "Ville",
                pays: "Pays",
                telephone: "Téléphone",
                email: "Email",
                ice: "ICE",
                if: "IF",
                rc: "RC",
                patente: "Patente",
                representant: "Représentant",
                fonctionRepresentant: "Fonction du représentant",
              }).map(([k, l]) => (
                <Field
                  key={k}
                  label={l}
                  value={form.client?.[k] || ""}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, client: { ...f.client, [k]: v } }))
                  }
                />
              ))}
            </div>
          </section>
          <section className="panel form-panel">
            <SectionTitle n="04" title="Informations du projet" />
            <div className="form-grid">
              <label className="field full">
                <span>Projet existant</span>
                <select
                  value={form.projetId}
                  onChange={(e) => chooseProject(e.target.value)}
                >
                  <option value="">Sélectionner un projet…</option>
                  {data.projects
                    .filter(
                      (p) => !form.clientId || p.clientId === form.clientId,
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.reference} — {p.nom}
                      </option>
                    ))}
                </select>
              </label>
              {Object.entries({
                nom: "Nom du projet",
                reference: "Référence",
                adresseChantier: "Adresse du chantier",
                ville: "Ville",
                maitreOuvrage: "Maître d’ouvrage",
                maitreOeuvre: "Maître d’œuvre",
                bureauEtudes: "Bureau d’études",
                dateDebut: "Date de début",
                dateFin: "Date de fin",
                description: "Description",
              }).map(([k, l]) => (
                <Field
                  key={k}
                  label={l}
                  value={form.projet?.[k] || ""}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, projet: { ...f.projet, [k]: v } }))
                  }
                />
              ))}
            </div>
          </section>
          <section className="panel form-panel">
            <SectionTitle n="05" title="Bordereau des prix unitaires" />
            <div className="add-line">
              <select id="bpu-select" defaultValue="">
                <option value="">
                  Choisir un article de la bibliothèque BPU…
                </option>
                {data.articles
                  .filter((a) => a.actif !== false)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.designation} ({money(a.prix)}/{a.unite})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  const el = document.getElementById("bpu-select");
                  addArticle(el.value);
                  el.value = "";
                }}
              >
                <Plus size={16} /> Ajouter
              </button>
              <button
                type="button"
                className="btn light"
                onClick={() =>
                  set("lignes", [
                    ...form.lignes,
                    {
                      id: uid("line"),
                      code: "",
                      designation: "Prestation personnalisée",
                      unite: "FORFAIT",
                      quantite: 1,
                      prixUnitaire: 0,
                      tva: Number(data.settings.tva) || 20,
                    },
                  ])
                }
              >
                <Plus size={16} /> Ligne libre
              </button>
            </div>
            <div className="table-wrap line-table">
              <table>
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Prestation</th>
                    <th>Unité</th>
                    <th>Quantité</th>
                    <th>Prix unitaire HT</th>
                    <th>Montant HT</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {totals.lines.map((l, i) => (
                    <tr key={l.id}>
                      <td>{i + 1}</td>
                      <td>
                        <input
                          className="cell-input wide"
                          value={l.designation}
                          onChange={(e) =>
                            changeLine(l.id, "designation", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="cell-input"
                          value={l.unite}
                          onChange={(e) =>
                            changeLine(l.id, "unite", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="cell-input number"
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.quantite}
                          onChange={(e) =>
                            changeLine(l.id, "quantite", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="cell-input number"
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.prixUnitaire}
                          onChange={(e) =>
                            changeLine(l.id, "prixUnitaire", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <b>{money(l.montantHT, form.devise)}</b>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() =>
                            set(
                              "lignes",
                              form.lignes.filter((x) => x.id !== l.id),
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!form.lignes.length && (
                <Empty text="Aucune prestation. Sélectionnez un article BPU ou ajoutez une ligne libre." />
              )}
            </div>
            <div className="totals">
              <div>
                <span>Total HT</span>
                <b>{money(totals.totalHT, form.devise)}</b>
              </div>
              <div>
                <span>TVA</span>
                <b>{money(totals.totalTVA, form.devise)}</b>
              </div>
              <div className="grand">
                <span>Total TTC</span>
                <strong>{money(totals.totalTTC, form.devise)}</strong>
              </div>
            </div>
          </section>
          <section className="panel form-panel">
            <SectionTitle n="06" title="Avance / Acompte éventuel" />
            <label
              className="field"
              style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
            >
              <input
                type="checkbox"
                checked={Boolean(form.avance?.active)}
                onChange={(e) =>
                  set("avance", {
                    ...(form.avance || {}),
                    active: e.target.checked,
                    mode: form.avance?.mode || "classique",
                    type: form.avance?.type || "pourcentage",
                    value: form.avance?.value ?? 30,
                    objectif: form.avance?.objectif || "Forage RC",
                    metresLineaires: form.avance?.metresLineaires ?? 0,
                    prixMetre: form.avance?.prixMetre ?? 0,
                    forfaitMobilisation: form.avance?.forfaitMobilisation ?? 0,
                    pourcentage: form.avance?.pourcentage ?? 30,
                    tva: form.avance?.tva ?? (Number(data.settings.tva) || 20),
                  })
                }
                style={{ width: 16, height: 16 }}
              />
              <span>Prévoir une avance sur ce devis</span>
            </label>
            {form.avance?.active && (
              <>
                <div className="form-grid">
                  <label className="field full">
                    <span>Type de calcul de l’avance</span>
                    <div
                      style={{
                        display: "flex",
                        gap: 18,
                        flexWrap: "wrap",
                        minHeight: 39,
                        alignItems: "center",
                      }}
                    >
                      <label
                        style={{
                          display: "flex",
                          gap: 6,
                          alignItems: "center",
                          fontSize: 12,
                        }}
                      >
                        <input
                          type="radio"
                          name="avance-mode"
                          checked={
                            (form.avance.mode || "classique") === "classique"
                          }
                          onChange={() =>
                            set("avance", { ...form.avance, mode: "classique" })
                          }
                        />
                        Avance classique
                      </label>
                      <label
                        style={{
                          display: "flex",
                          gap: 6,
                          alignItems: "center",
                          fontSize: 12,
                        }}
                      >
                        <input
                          type="radio"
                          name="avance-mode"
                          checked={form.avance.mode === "forage_mobilisation"}
                          onChange={() =>
                            set("avance", {
                              ...form.avance,
                              mode: "forage_mobilisation",
                            })
                          }
                        />
                        Avance sur forage et forfait de mobilisation
                      </label>
                    </div>
                  </label>
                </div>
                {form.avance.mode === "forage_mobilisation" ? (
                  (() => {
                    const metres = Number(form.avance.metresLineaires) || 0;
                    const prix = Number(form.avance.prixMetre) || 0;
                    const mobilisation =
                      Number(form.avance.forfaitMobilisation) || 0;
                    const assiette = metres * prix + mobilisation;
                    const pct = Number(form.avance.pourcentage) || 0;
                    const avanceHT = (assiette * pct) / 100;
                    const tva = Number(form.avance.tva) || 0;
                    const tvaMontant = (avanceHT * tva) / 100;
                    return (
                      <>
                        <div className="form-grid">
                          <Field
                            label="Objectif de forage"
                            value={form.avance.objectif || ""}
                            onChange={(v) =>
                              set("avance", { ...form.avance, objectif: v })
                            }
                          />
                          <Field
                            label="Nombre de mètres linéaires"
                            type="number"
                            value={form.avance.metresLineaires ?? 0}
                            onChange={(v) =>
                              set("avance", {
                                ...form.avance,
                                metresLineaires: Number(v),
                              })
                            }
                          />
                          <Field
                            label="Prix minimum de forage HT / m"
                            type="number"
                            value={form.avance.prixMetre ?? 0}
                            onChange={(v) =>
                              set("avance", {
                                ...form.avance,
                                prixMetre: Number(v),
                              })
                            }
                          />
                          <Field
                            label="Forfait de mobilisation HT"
                            type="number"
                            value={form.avance.forfaitMobilisation ?? 0}
                            onChange={(v) =>
                              set("avance", {
                                ...form.avance,
                                forfaitMobilisation: Number(v),
                              })
                            }
                          />
                          <Field
                            label="Avance sur l’ensemble (%)"
                            type="number"
                            value={form.avance.pourcentage ?? 30}
                            onChange={(v) =>
                              set("avance", {
                                ...form.avance,
                                pourcentage: Number(v),
                              })
                            }
                          />
                          <Field
                            label="TVA applicable à l’avance (%)"
                            type="number"
                            value={form.avance.tva ?? 20}
                            onChange={(v) =>
                              set("avance", { ...form.avance, tva: Number(v) })
                            }
                          />
                        </div>
                        <div className="notice" style={{ display: "block" }}>
                          <b>Calcul de l’avance</b>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: 9,
                            }}
                          >
                            <span>Base forage HT</span>
                            <b>{money(metres * prix, form.devise)}</b>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: 6,
                            }}
                          >
                            <span>Assiette forage + mobilisation HT</span>
                            <b>{money(assiette, form.devise)}</b>
                          </div>
                          <div style={{ marginTop: 8, lineHeight: 1.7 }}>
                            ({metres} m × {money(prix, form.devise)}/m +{" "}
                            {money(mobilisation, form.devise)}) × {pct}% ={" "}
                            <b>{money(avanceHT, form.devise)} HT</b>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: 8,
                            }}
                          >
                            <span>TVA ({tva} %)</span>
                            <b>{money(tvaMontant, form.devise)}</b>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: 8,
                              fontSize: 15,
                            }}
                          >
                            <b>AVANCE À VERSER TTC</b>
                            <strong>
                              {money(avanceHT + tvaMontant, form.devise)}
                            </strong>
                          </div>
                          <small className="muted">
                            La TVA est appliquée uniquement au versement de
                            l’avance, selon le taux renseigné.
                          </small>
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <div className="form-grid">
                    <label className="field">
                      <span>Mode de calcul</span>
                      <div
                        style={{
                          display: "flex",
                          gap: 16,
                          alignItems: "center",
                          minHeight: 39,
                        }}
                      >
                        <label
                          style={{
                            display: "flex",
                            gap: 6,
                            alignItems: "center",
                            fontSize: 12,
                          }}
                        >
                          <input
                            type="radio"
                            name="avance-type"
                            checked={form.avance.type === "montant"}
                            onChange={() =>
                              set("avance", { ...form.avance, type: "montant" })
                            }
                          />{" "}
                          Prix fixe
                        </label>
                        <label
                          style={{
                            display: "flex",
                            gap: 6,
                            alignItems: "center",
                            fontSize: 12,
                          }}
                        >
                          <input
                            type="radio"
                            name="avance-type"
                            checked={form.avance.type === "pourcentage"}
                            onChange={() =>
                              set("avance", {
                                ...form.avance,
                                type: "pourcentage",
                              })
                            }
                          />{" "}
                          Pourcentage du total TTC
                        </label>
                      </div>
                    </label>
                    <Field
                      label={
                        form.avance.type === "pourcentage"
                          ? "Pourcentage (%)"
                          : `Montant (${form.devise})`
                      }
                      type="number"
                      value={form.avance.value ?? ""}
                      onChange={(value) =>
                        set("avance", { ...form.avance, value: Number(value) })
                      }
                    />
                    <div className="field full">
                      <span>Montant de l’avance estimé</span>
                      <b>
                        {money(
                          form.avance.type === "pourcentage"
                            ? (totals.totalTTC *
                                (Number(form.avance.value) || 0)) /
                                100
                            : form.avance.value,
                          form.devise,
                        )}
                      </b>
                      <small className="muted">
                        Solde après avance :{" "}
                        {money(
                          Math.max(
                            0,
                            totals.totalTTC -
                              (form.avance.type === "pourcentage"
                                ? (totals.totalTTC *
                                    (Number(form.avance.value) || 0)) /
                                  100
                                : Number(form.avance.value) || 0),
                          ),
                          form.devise,
                        )}
                      </small>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
          <section className="panel form-panel">
            <SectionTitle n="07" title="Conditions commerciales" />
            <div className="form-grid">
              {[
                ["paiement", "Conditions de paiement"],
                ["delai", "Délai d’exécution"],
                ["validite", "Durée de validité"],
                ["realisation", "Conditions de réalisation"],
                ["facturation", "Modalités de facturation"],
                ["observations", "Observations"],
                ["particulieres", "Conditions particulières"],
              ].map(([k, l]) => (
                <TextField
                  key={k}
                  label={l}
                  value={form.conditions?.[k] || ""}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      conditions: { ...f.conditions, [k]: v },
                    }))
                  }
                />
              ))}
            </div>
          </section>
        </div>
        <aside className="devis-side">
          <div className="panel sticky-card">
            <span className="eyebrow">RÉCAPITULATIF</span>
            <h3>{form.numero}</h3>
            <p>{form.client?.raisonSociale || "Client non renseigné"}</p>
            <div className="summary-row">
              <span>Prestations</span>
              <b>{form.lignes.length}</b>
            </div>
            <div className="summary-row">
              <span>Total HT</span>
              <b>{money(totals.totalHT, form.devise)}</b>
            </div>
            <div className="summary-row">
              <span>TVA</span>
              <b>{money(totals.totalTVA, form.devise)}</b>
            </div>
            <div className="summary-total">
              <span>Total TTC</span>
              <strong>{money(totals.totalTTC, form.devise)}</strong>
            </div>
            <button className="btn primary block">
              <Save size={16} /> Enregistrer le devis
            </button>
            <button
              type="button"
              className="btn light block"
              onClick={() => pdfDevis({ ...form, ...totals }, data, false)}
            >
              <FileDown size={16} /> PDF du devis
            </button>
            <label className="field" style={{ marginTop: 14 }}>
              <span>Type de contrat à joindre au devis</span>
              <select
                value={contractTypeId}
                onChange={(e) => setContractTypeId(e.target.value)}
              >
                {data.contractTypes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nom}
                  </option>
                ))}
              </select>
            </label>
            <div className="field full" style={{ marginTop: 12 }}>
              <span>
                Organisation du contrat — glissez les blocs pour changer leur
                ordre
              </span>
              <div style={{ display: "grid", gap: 7, marginTop: 8 }}>
                {contractLayout
                  .filter((id) =>
                    contractSections.some((section) => section.id === id),
                  )
                  .map((id) => {
                    const section = contractSections.find(
                      (item) => item.id === id,
                    );
                    if (!section) return null;
                    const visibleOrder = contractLayout.filter((x) =>
                      contractSections.some((item) => item.id === x),
                    );
                    const index = visibleOrder.indexOf(id);
                    return (
                      <div
                        key={id}
                        draggable
                        onDragStart={() => setDragSection(id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragSection && dragSection !== id)
                            moveContractSection(dragSection, id);
                          setDragSection("");
                        }}
                        onDragEnd={() => setDragSection("")}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          border: "1px solid var(--line, #ddd)",
                          borderRadius: 9,
                          padding: "10px 12px",
                          background:
                            dragSection === id
                              ? "var(--soft, #f3f4f6)"
                              : "white",
                          cursor: "grab",
                        }}
                      >
                        <span style={{ fontSize: 18, color: "#7b8490" }}>
                          ⠿
                        </span>
                        <span style={{ flex: 1 }}>
                          <b style={{ display: "block", fontSize: 12 }}>
                            {section.label}
                          </b>
                          <small className="muted">{section.detail}</small>
                        </span>
                        <button
                          type="button"
                          className="btn light"
                          style={{ padding: "4px 8px" }}
                          disabled={index === 0}
                          onClick={() => {
                            const next = [...visibleOrder];
                            [next[index - 1], next[index]] = [
                              next[index],
                              next[index - 1],
                            ];
                            setContractLayout([
                              ...next,
                              ...contractLayout.filter(
                                (x) => !next.includes(x),
                              ),
                            ]);
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="btn light"
                          style={{ padding: "4px 8px" }}
                          disabled={index === visibleOrder.length - 1}
                          onClick={() => {
                            const next = [...visibleOrder];
                            [next[index + 1], next[index]] = [
                              next[index],
                              next[index + 1],
                            ];
                            setContractLayout([
                              ...next,
                              ...contractLayout.filter(
                                (x) => !next.includes(x),
                              ),
                            ]);
                          }}
                        >
                          ↓
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
            <button
              type="button"
              className="btn light block"
              onClick={() =>
                pdfDevis(
                  { ...form, ...totals },
                  data,
                  true,
                  contractTypeId,
                  contractLayout,
                )
              }
            >
              <BookOpen size={16} /> PDF devis + contrat
            </button>
            <small className="muted">
              Les coordonnées, prestations et prix sont copiés dans le devis
              pour préserver son historique.
            </small>
          </div>
        </aside>
      </form>
    </>
  );
}
function SectionTitle({ n, title }) {
  return (
    <div className="section-title">
      <span>{n}</span>
      <h3>{title}</h3>
    </div>
  );
}
function DevisDetail({ data, update, notify }) {
  const { id } = useParams(),
    go = useNavigate(),
    d = data.devis.find((x) => x.id === id);
  const [type, setType] = useState(data.contractTypes[0]?.id || "");
  if (!d) return <Empty text="Devis introuvable." />;
  const convert = () => {
    if (
      d.statut !== "Accepté" &&
      !confirm(
        "Ce devis n’est pas marqué comme accepté. Confirmer la conversion ?",
      )
    )
      return;
    if (
      data.contracts.some((c) => c.devisId === d.id) &&
      !confirm("Un contrat existe déjà pour ce devis. Créer un autre contrat ?")
    )
      return;
    const t = data.contractTypes.find((x) => x.id === type);
    if (!t) return;
    const numero = nextNumber(data.contracts, t.prefixe || "CTR");
    const c = convertDevisToContract(d, t, numero);
    c.articles = data.contractArticles
      .filter((a) => a.actif !== false)
      .map((a) => ({ titre: a.titre, contenu: a.contenu, sourceId: a.id }));
    c.entreprise = structuredClone(d.entreprise || data.company || {});
    update("contracts", [...data.contracts, c]);
    update(
      "devis",
      data.devis.map((x) =>
        x.id === d.id
          ? { ...x, statut: "Converti en contrat", contratId: c.id }
          : x,
      ),
    );
    notify("Contrat créé à partir du devis.");
    go(`/contracts/${c.id}`);
  };
  return (
    <>
      <PageHead
        eyebrow="FICHE DEVIS"
        title={d.numero}
        desc={`${d.client?.raisonSociale || "Client"} • ${d.projet?.nom || "Projet non défini"}`}
        action={
          <button className="btn light" onClick={() => go("/devis")}>
            <ArrowLeft size={16} /> Retour
          </button>
        }
      />
      <div className="detail-actions">
        <button className="btn light" onClick={() => go(`/devis/${d.id}/edit`)}>
          <Edit3 size={16} /> Modifier
        </button>
        <button className="btn light" onClick={() => pdfDevis(d, data, false)}>
          <FileDown size={16} /> PDF du devis
        </button>
        <label className="field" style={{ minWidth: 210 }}>
          <span>Type de contrat</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {data.contractTypes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nom}
              </option>
            ))}
          </select>
        </label>
        <button
          className="btn primary"
          onClick={() => pdfDevis(d, data, true, type)}
        >
          <BookOpen size={16} /> PDF devis + contrat
        </button>
        <button className="btn light" onClick={() => window.print()}>
          <Printer size={16} /> Imprimer
        </button>
      </div>
      <div className="detail-grid">
        <div className="panel form-panel">
          <SectionTitle n="01" title="Identification du devis" />
          <div className="detail-info">
            <Info label="Numéro" value={d.numero} />
            <Info label="Date d’émission" value={d.date} />
            <Info label="Date de validité" value={d.dateValidite} />
            <Info label="Type de prestation" value={d.typePrestation} />
            <Info label="Statut" value={d.statut} />
            <Info label="Devise" value={d.devise} />
          </div>
          <SectionTitle n="02" title="Entreprise émettrice" />
          <div className="detail-info">
            <Info label="Raison sociale" value={d.entreprise?.raisonSociale} />
            <Info
              label="Forme juridique"
              value={d.entreprise?.formeJuridique}
            />
            <Info
              label="Adresse"
              value={[
                d.entreprise?.adresse,
                d.entreprise?.ville,
                d.entreprise?.pays,
              ]
                .filter(Boolean)
                .join(", ")}
            />
            <Info label="Téléphone" value={d.entreprise?.telephone} />
            <Info label="Email" value={d.entreprise?.email} />
            <Info label="ICE" value={d.entreprise?.ice} />
            <Info label="IF" value={d.entreprise?.if} />
            <Info label="RC" value={d.entreprise?.rc} />
            <Info
              label="Représentant légal"
              value={d.entreprise?.representant}
            />
          </div>
          <SectionTitle n="03" title="Informations du client" />
          <div className="detail-info">
            <Info label="Raison sociale" value={d.client?.raisonSociale} />
            <Info label="Forme juridique" value={d.client?.formeJuridique} />
            <Info
              label="Adresse"
              value={[d.client?.adresse, d.client?.ville, d.client?.pays]
                .filter(Boolean)
                .join(", ")}
            />
            <Info label="Téléphone" value={d.client?.telephone} />
            <Info label="Email" value={d.client?.email} />
            <Info label="ICE" value={d.client?.ice} />
            <Info label="IF" value={d.client?.if} />
            <Info label="RC" value={d.client?.rc} />
            <Info label="Représentant" value={d.client?.representant} />
          </div>
          <SectionTitle n="04" title="Informations du projet / chantier" />
          <div className="detail-info">
            <Info label="Projet" value={d.projet?.nom} />
            <Info label="Référence" value={d.projet?.reference} />
            <Info
              label="Adresse du chantier"
              value={d.projet?.adresseChantier}
            />
            <Info label="Ville" value={d.projet?.ville} />
            <Info label="Maître d’ouvrage" value={d.projet?.maitreOuvrage} />
            <Info label="Maître d’œuvre" value={d.projet?.maitreOeuvre} />
            <Info label="Bureau d’études" value={d.projet?.bureauEtudes} />
          </div>
          <SectionTitle n="05" title="Bordereau des prix unitaires" />
          <DataTable
            headers={[
              "Prestation",
              "Unité",
              "Quantité",
              "Prix unitaire HT",
              "Montant HT",
            ]}
            rows={d.lignes.map((l) => [
              l.designation,
              l.unite,
              l.quantite,
              money(l.prixUnitaire, d.devise),
              money(l.montantHT, d.devise),
            ])}
          />
          <div className="totals">
            <div>
              <span>Total HT</span>
              <b>{money(d.totalHT, d.devise)}</b>
            </div>
            <div>
              <span>TVA</span>
              <b>{money(d.totalTVA, d.devise)}</b>
            </div>
            <div className="grand">
              <span>Total TTC</span>
              <strong>{money(d.totalTTC, d.devise)}</strong>
            </div>
          </div>
        </div>
        <div className="panel form-panel">
          <SectionTitle n="06" title="Contrat" />
          <p className="muted">
            Choisissez le type de contrat. Il sert à la fois pour le PDF « devis
            + contrat » et pour la conversion du devis en contrat (le devis
            original est conservé et lié au contrat).
          </p>
          <label className="field">
            <span>Type de contrat</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {data.contractTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nom}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary block" onClick={convert}>
            <RefreshCw size={16} /> Transformer en contrat
          </button>
          {d.contratId && (
            <p className="success-text">
              Contrat lié :{" "}
              {data.contracts.find((c) => c.id === d.contratId)?.numero ||
                "contrat existant"}
            </p>
          )}
          <hr />
          <SectionTitle n="07" title="Conditions commerciales" />
          {Object.entries(d.conditions || {})
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <p className="condition-line" key={k}>
                <b>{CONDITION_LABELS[k] || k}</b>
                <br />
                {v}
              </p>
            ))}
        </div>
      </div>
    </>
  );
}
function Info({ label, value }) {
  return (
    <div>
      <small>{label}</small>
      <b>{value || "—"}</b>
    </div>
  );
}
function Contracts({ data, update, notify }) {
  const [search, setSearch] = useState("");
  const go = useNavigate();
  const list = data.contracts.filter((c) =>
    JSON.stringify([c.numero, c.client?.raisonSociale, c.projet?.nom])
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const direct = () => {
    const t = data.contractTypes[0];
    if (!t) {
      notify("Créez d’abord un type de contrat.");
      return;
    }
    const c = {
      id: uid("contract"),
      numero: nextNumber(data.contracts, t.prefixe),
      type: t.nom,
      typeId: t.id,
      statut: "En préparation",
      date: new Date().toISOString().slice(0, 10),
      client: {},
      projet: {},
      lignes: [],
      articles: [],
      conditions: {},
      technique: {},
      devise: data.settings.devise,
    };
    update("contracts", [...data.contracts, c]);
    go(`/contracts/${c.id}`);
  };
  return (
    <>
      <PageHead
        eyebrow="DOCUMENTS JURIDIQUES"
        title="Contrats"
        desc="Contrats issus des devis ou créés directement."
        action={
          <button className="btn primary" onClick={direct}>
            <Plus size={16} /> Contrat direct
          </button>
        }
      />
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input
            placeholder="Rechercher un contrat…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="panel">
        <DataTable
          headers={[
            "Numéro",
            "Type",
            "Client",
            "Projet",
            "Date",
            "Montant HT",
            "TTC",
            "Statut",
            "Origine",
          ]}
          rows={list.map((c) => [
            <button
              className="link-button"
              onClick={() => go(`/contracts/${c.id}`)}
            >
              {c.numero}
            </button>,
            c.type,
            c.client?.raisonSociale || "—",
            c.projet?.nom || "—",
            c.date,
            money(c.totalHT, c.devise),
            money(c.totalTTC, c.devise),
            c.statut,
            c.devisNumero || "Création directe",
          ])}
        />
        {!list.length && <Empty text="Aucun contrat enregistré." />}
      </div>
    </>
  );
}
function ContractDetail({ data, update, notify }) {
  const { id } = useParams(),
    go = useNavigate(),
    c = data.contracts.find((x) => x.id === id);
  const [v, setV] = useState(c || {});
  const [dragArticleIndex, setDragArticleIndex] = useState(null);
  useEffect(() => setV(c || {}), [id]);
  if (!c) return <Empty text="Contrat introuvable." />;
  const updateLine = (i, k, val) =>
    setV((x) => ({
      ...x,
      lignes: x.lignes.map((l, j) => (j === i ? { ...l, [k]: val } : l)),
    }));
  const save = () => {
    const t = calculateTotals(v.lignes || []);
    update(
      "contracts",
      data.contracts.map((x) => (x.id === id ? { ...v, ...t } : x)),
    );
    notify("Contrat mis à jour.");
  };
  const addArticle = (a) =>
    setV((x) => ({
      ...x,
      articles: [
        ...(x.articles || []),
        { titre: a.titre, contenu: a.contenu, sourceId: a.id },
      ],
    }));
  return (
    <>
      <PageHead
        eyebrow="ÉDITION DU CONTRAT"
        title={v.numero}
        desc={`Type : ${v.type}${v.devisNumero ? ` • Issu du devis ${v.devisNumero}` : " • Création directe"}`}
        action={
          <button className="btn light" onClick={() => go("/contracts")}>
            <ArrowLeft size={16} /> Retour
          </button>
        }
      />
      <div className="detail-actions">
        <button className="btn primary" onClick={save}>
          <Save size={16} /> Enregistrer
        </button>
        <button
          className="btn light"
          onClick={() =>
            generateCommercialPdf(v, "CONTRAT", v.entreprise || data.company, {
              contractType: { nom: v.type || "Contrat de forage" },
              contractArticles: v.articles || [],
            })
          }
        >
          <FileDown size={16} /> Générer PDF
        </button>
      </div>
      <div className="panel form-panel">
        <div className="form-grid">
          <Field
            label="Numéro"
            value={v.numero}
            onChange={(x) => setV({ ...v, numero: x })}
          />
          <Field
            label="Date"
            type="date"
            value={v.date}
            onChange={(x) => setV({ ...v, date: x })}
          />
          <Field
            label="Statut"
            value={v.statut}
            onChange={(x) => setV({ ...v, statut: x })}
          />
          <Field
            label="Type de contrat"
            value={v.type}
            onChange={(x) => setV({ ...v, type: x })}
          />
          <Field
            label="Client"
            value={v.client?.raisonSociale || ""}
            onChange={(x) =>
              setV({ ...v, client: { ...v.client, raisonSociale: x } })
            }
          />
          <Field
            label="Projet"
            value={v.projet?.nom || ""}
            onChange={(x) => setV({ ...v, projet: { ...v.projet, nom: x } })}
          />
          <Field
            label="Adresse chantier"
            value={v.projet?.adresseChantier || ""}
            onChange={(x) =>
              setV({ ...v, projet: { ...v.projet, adresseChantier: x } })
            }
          />
          <Field
            label="Profondeur prévue"
            value={v.technique?.profondeur || ""}
            onChange={(x) =>
              setV({ ...v, technique: { ...v.technique, profondeur: x } })
            }
          />
          <Field
            label="Diamètre"
            value={v.technique?.diametre || ""}
            onChange={(x) =>
              setV({ ...v, technique: { ...v.technique, diametre: x } })
            }
          />
          <Field
            label="Nombre de sondages"
            value={v.technique?.sondages || ""}
            onChange={(x) =>
              setV({ ...v, technique: { ...v.technique, sondages: x } })
            }
          />
        </div>
        <SectionTitle n="01" title="Prestations reprises du devis" />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Désignation</th>
                <th>Unité</th>
                <th>Qté</th>
                <th>Prix HT</th>
                <th>Montant HT</th>
              </tr>
            </thead>
            <tbody>
              {(v.lignes || []).map((l, i) => (
                <tr key={l.id || i}>
                  <td>
                    <input
                      className="cell-input wide"
                      value={l.designation}
                      onChange={(e) =>
                        updateLine(i, "designation", e.target.value)
                      }
                    />
                  </td>
                  <td>{l.unite}</td>
                  <td>
                    <input
                      className="cell-input number"
                      type="number"
                      value={l.quantite}
                      onChange={(e) =>
                        updateLine(i, "quantite", Number(e.target.value))
                      }
                    />
                  </td>
                  <td>
                    <input
                      className="cell-input number"
                      type="number"
                      value={l.prixUnitaire}
                      onChange={(e) =>
                        updateLine(i, "prixUnitaire", Number(e.target.value))
                      }
                    />
                  </td>
                  <td>
                    {money(
                      (Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0),
                      v.devise,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="totals">
          <div>
            <span>Total HT</span>
            <b>{money(calculateTotals(v.lignes || []).totalHT, v.devise)}</b>
          </div>
          <div>
            <span>TVA</span>
            <b>{money(calculateTotals(v.lignes || []).totalTVA, v.devise)}</b>
          </div>
          <div className="grand">
            <span>Total TTC</span>
            <strong>
              {money(calculateTotals(v.lignes || []).totalTTC, v.devise)}
            </strong>
          </div>
        </div>
        <SectionTitle n="02" title="Articles contractuels" />
        <small className="muted">
          Glissez-déposez les articles pour définir leur ordre dans le PDF du
          contrat.
        </small>
        <div className="add-line">
          <select id="article-contract-select" defaultValue="">
            <option value="">Ajouter un article de la bibliothèque…</option>
            {data.contractArticles
              .filter((a) => a.actif !== false)
              .map((a) => (
                <option value={a.id} key={a.id}>
                  {a.ordre}. {a.titre}
                </option>
              ))}
          </select>
          <button
            type="button"
            className="btn light"
            onClick={() => {
              const a = data.contractArticles.find(
                (x) =>
                  x.id ===
                  document.getElementById("article-contract-select").value,
              );
              if (a) addArticle(a);
            }}
          >
            <Plus size={16} /> Ajouter
          </button>
        </div>
        {(v.articles || []).map((a, i) => (
          <div
            className="article-editor"
            key={i}
            draggable
            onDragStart={() => setDragArticleIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragArticleIndex !== null && dragArticleIndex !== i) {
                setV((x) => {
                  const articles = [...(x.articles || [])];
                  const [moved] = articles.splice(dragArticleIndex, 1);
                  articles.splice(i, 0, moved);
                  return { ...x, articles };
                });
              }
              setDragArticleIndex(null);
            }}
            onDragEnd={() => setDragArticleIndex(null)}
            style={{
              cursor: "grab",
              opacity: dragArticleIndex === i ? 0.55 : 1,
            }}
          >
            <div>
              <b>ARTICLE {i + 1} – </b>
              <input
                className="article-title"
                value={a.titre}
                onChange={(e) =>
                  setV((x) => ({
                    ...x,
                    articles: x.articles.map((z, j) =>
                      j === i ? { ...z, titre: e.target.value } : z,
                    ),
                  }))
                }
              />
              <button
                className="icon-btn danger"
                onClick={() =>
                  setV((x) => ({
                    ...x,
                    articles: x.articles.filter((z, j) => j !== i),
                  }))
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
            <textarea
              rows="4"
              value={a.contenu}
              onChange={(e) =>
                setV((x) => ({
                  ...x,
                  articles: x.articles.map((z, j) =>
                    j === i ? { ...z, contenu: e.target.value } : z,
                  ),
                }))
              }
            />
          </div>
        ))}
        <SectionTitle n="03" title="Conditions particulières" />
        <TextField
          label="Conditions et observations"
          value={v.conditions?.particulieres || ""}
          onChange={(x) =>
            setV((z) => ({
              ...z,
              conditions: { ...z.conditions, particulieres: x },
            }))
          }
        />
        <button className="btn primary" onClick={save}>
          <Save size={16} /> Enregistrer le contrat
        </button>
      </div>
    </>
  );
}
function SettingsPage({ data, update, notify }) {
  const [v, setV] = useState(data.settings);
  const importFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || typeof d !== "object") throw Error();
        if (confirm("Remplacer les données actuelles par cette sauvegarde ?")) {
          Object.entries(d).forEach(([k, val]) => update(k, val));
          notify("Sauvegarde restaurée.");
        }
      } catch {
        notify("Fichier JSON invalide.");
      }
    };
    r.readAsText(file);
  };
  return (
    <>
      <PageHead
        eyebrow="CONFIGURATION"
        title="Paramètres"
        desc="Personnalisez la numérotation, la devise et les conditions par défaut."
      />
      <form
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          update("settings", v);
          notify("Paramètres enregistrés.");
        }}
      >
        <div className="form-grid">
          <Field
            label="Devise par défaut"
            value={v.devise}
            onChange={(x) => setV({ ...v, devise: x })}
          />
          <Field
            label="Taux TVA par défaut (%)"
            type="number"
            value={v.tva}
            onChange={(x) => setV({ ...v, tva: Number(x) })}
          />
          <Field
            label="Validité devis (jours)"
            type="number"
            value={v.validiteDevis}
            onChange={(x) => setV({ ...v, validiteDevis: Number(x) })}
          />
          <Field
            label="Préfixe devis"
            value={v.prefixDevis}
            onChange={(x) => setV({ ...v, prefixDevis: x })}
          />
          <Field
            label="Préfixe contrat"
            value={v.prefixContrat}
            onChange={(x) => setV({ ...v, prefixContrat: x })}
          />
          <TextField
            label="Conditions de paiement par défaut"
            value={v.conditionsPaiement}
            onChange={(x) => setV({ ...v, conditionsPaiement: x })}
          />
          <TextField
            label="Délai d’exécution par défaut"
            value={v.delaiExecution}
            onChange={(x) => setV({ ...v, delaiExecution: x })}
          />
          <TextField
            label="Conditions de réalisation"
            value={v.conditionsRealisation}
            onChange={(x) => setV({ ...v, conditionsRealisation: x })}
          />
          <TextField
            label="Modalités de facturation"
            value={v.modalitesFacturation}
            onChange={(x) => setV({ ...v, modalitesFacturation: x })}
          />
        </div>
        <button className="btn primary">
          <Save size={16} /> Enregistrer les paramètres
        </button>
      </form>
      <div className="panel form-panel backup-panel">
        <h3>Sauvegarde et restauration</h3>
        <p className="muted">
          Exportez l’ensemble des données (clients, projets, BPU, devis,
          contrats et paramètres) dans un fichier JSON.
        </p>
        <div className="detail-actions">
          <button className="btn light" onClick={() => exportBackup(data)}>
            <Download size={16} /> Exporter les données
          </button>
          <label className="btn light upload-btn">
            <RefreshCw size={16} /> Restaurer une sauvegarde
            <input
              type="file"
              accept="application/json"
              onChange={importFile}
            />
          </label>
        </div>
        <p className="warning-text">
          Attention : la restauration remplace les données actuellement
          enregistrées dans ce navigateur.
        </p>
      </div>
    </>
  );
}
