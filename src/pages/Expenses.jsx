import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ShoppingCart, Package, PackageX, ReceiptText } from "lucide-react";
import { getBranches, getInventoryMovements, calculateInventorySummary } from "../services/financialService";

const money = (value) => value == null ? "N/A" : new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(value);
const panel = "rounded-2xl border border-beige bg-white p-5 dark:border-white/10 dark:bg-white/5";
const field = "rounded-xl border border-beige bg-ivory px-3 py-2 text-espresso dark:border-white/10 dark:bg-espresso dark:text-cream";
const labels = { stock_in: "Restock", usage: "Usage", spoilage: "Spoilage" };
const types = Object.keys(labels);

export default function Expenses() {
  const [month, setMonth] = useState(() => new Date(Date.now() + 28800000).toISOString().slice(0, 7));
  const [branch, setBranch] = useState("all");
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [branches, setBranches] = useState([]);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const key = `${month}:${branch}:${refresh}`;

  useEffect(() => {
    let active = true;
    const [year, m] = month.split("-").map(Number);
    const startDate = new Date(Date.UTC(year, m - 1, 1) - 28800000).toISOString();
    const endDate = new Date(Date.UTC(year, m, 1) - 28800000).toISOString();
    Promise.all([getBranches(), getInventoryMovements({ branchId: branch, startDate, endDate, types })])
      .then(([b, rows]) => {
        if (!active) return;
        setBranches(b);
        setRecords(rows);
        setError("");
        setLoadedKey(key);
      })
      .catch((err) => {
        if (!active) return;
        setRecords(null);
        setError(err.message || "Unable to load inventory records.");
        setLoadedKey(key);
      });
    return () => { active = false; };
  }, [month, branch, key]);

  const loading = loadedKey !== key;
  const current = loading ? null : records;
  const summary = current ? calculateInventorySummary(current) : null;
  const names = useMemo(() => new Map(branches.map(b => [b.id, b.name])), [branches]);
  const filtered = (current ?? []).filter(r => (type === "all" || r.type === type) && `${r.ingredient_name} ${r.note ?? ""} ${r.supplier ?? ""} ${names.get(r.branch_id) ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const cards = [
    ["Estimated purchases", money(summary?.estimatedInventoryPurchases), ShoppingCart],
    ["Estimated usage", money(summary?.estimatedIngredientUsage), Package],
    ["Estimated spoilage", money(summary?.estimatedSpoilageLoss), PackageX],
    ["Restock records", summary?.stockInCount ?? "N/A", ReceiptText],
  ];

  return (
    <main className="mx-auto max-w-[1600px] space-y-6 p-5 lg:p-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-3xl font-bold">Inventory Expenses</h1><p className="mt-1 text-sm text-stone-500 dark:text-stone-300">Monitor inventory purchases, usage and spoilage.</p></div>
        <button className={field} onClick={() => setRefresh(v => v + 1)}><RefreshCw size={16} className="mr-2 inline" />Refresh</button>
      </div>
      <div className="flex flex-wrap gap-3">
        <input aria-label="Month" type="month" className={field} value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} />
        <select aria-label="Branch" className={field} value={branch} onChange={e => setBranch(e.target.value)}><option value="all">All Branches</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, Icon]) => <div key={label} className={panel}><Icon className="mb-3 text-caramel" /><p className="text-sm text-stone-500 dark:text-stone-300">{label}</p><p className="mt-2 text-2xl font-bold">{loading ? "Loading..." : value}</p></div>)}
      </div>
      <p className="text-sm text-stone-500 dark:text-stone-300">Costs use current ingredient prices, not historical purchase prices. Purchases, usage and spoilage are separate measures. Zero means no matching recorded movements.</p>
      <section className={panel}>
        <h2 className="mb-4 text-xl font-bold">Inventory expense history</h2>
        <div className="mb-4 flex flex-wrap gap-3">
          <input aria-label="Search records" className={field} placeholder="Search ingredient or order" value={search} onChange={e => setSearch(e.target.value)} />
          <select aria-label="Movement type" className={field} value={type} onChange={e => setType(e.target.value)}><option value="all">All expense types</option>{types.map(t => <option key={t} value={t}>{labels[t]}</option>)}</select>
        </div>
        {loading ? <p>Loading inventory records...</p> : error ? <p role="alert" className="text-red-500">{error}</p> : !filtered.length ? <p>No matching inventory records.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-beige dark:border-white/10">{["Date", "Branch", "Ingredient", "Type", "Quantity", "Estimated cost", "Details"].map(h => <th key={h} className="whitespace-nowrap p-3">{h}</th>)}</tr></thead><tbody>{filtered.map(r => <tr key={r.id} className="border-b border-beige/50 dark:border-white/10"><td className="whitespace-nowrap p-3">{new Date(r.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</td><td className="p-3">{names.get(r.branch_id) ?? "Unknown branch"}</td><td className="p-3">{r.ingredient_name}</td><td className="p-3">{labels[r.type]}</td><td className="whitespace-nowrap p-3">{r.quantity} {r.ingredient_unit}</td><td className="whitespace-nowrap p-3 font-semibold">{money(r.estimated_cost)}</td><td className="p-3">{r.note || r.supplier || "—"}</td></tr>)}</tbody></table></div>}
      </section>
    </main>
  );
}
