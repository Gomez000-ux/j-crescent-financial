import { useMemo, useState, useEffect } from "react";
import {
  Building2,
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowDownLeft,
  Activity,
  CalendarDays,
  RefreshCw,
  AlertCircle,
  ReceiptText,
  Package,
} from "lucide-react";
import {
  getBranches,
  getMonthlyFinancialSummary,
  calculateFinancialSummary,
} from "../services/financialService";
const panelClass =
  "rounded-2xl border border-beige/70 bg-white shadow-sm dark:border-coffee dark:bg-coffee/20";
const inputClass =
  "w-full rounded-xl border border-beige bg-ivory px-4 py-3 text-sm outline-none focus:border-caramel dark:border-coffee dark:bg-espresso";
const currency = (amount) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
const getCurrentMonth = () =>
  new Date(
    Date.now() + 8 * 60 * 60 * 1000
  ).toISOString().slice(0, 7);
const formatDate = (value) =>
  new Date(value).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const formatMethod = (method) => {
  if (!method) return "Unknown payment method";
  return method
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};
function Branches() {
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState(
    getCurrentMonth
  );
  const [branches, setBranches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [movements, setMovements] = useState(null);
  const [inventoryError, setInventoryError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const requestKey = `${selectedMonth}-${refreshKey}`;
  const isLoading =
    loading || loadedKey !== requestKey;
  // Load actual branches and monthly paid orders.
  useEffect(() => {
    let active = true;
    async function loadBranchData() {
      setLoading(true);
      setError("");
      setInventoryError("");
      try {
        const [year, month] = selectedMonth
          .split("-")
          .map(Number);
        const [branchData, financialData] =
          await Promise.all([
            getBranches(),
            getMonthlyFinancialSummary({
              year,
              month,
              branchId: "all",
            }),
          ]);
        if (!active) return;
        setBranches(branchData);
        setOrders(financialData.orders ?? []);
        setMovements(financialData.inventoryMovements ?? null);
        setInventoryError(financialData.inventoryError || "");
        setSelectedBranch((current) =>
          current === "all" ||
          branchData.some((branch) => branch.id === current)
            ? current
            : "all"
        );
      } catch (err) {
        if (!active) return;
        console.error(
          "Failed to load branch data:",
          err
        );
        setError(
          err.message ||
          "Unable to load branch financial records."
        );
        setOrders([]);
        setMovements(null);
      } finally {
        if (active) {
          setLoadedKey(requestKey);
          setLoading(false);
        }
      }
    }
    loadBranchData();
    return () => {
      active = false;
    };
  }, [selectedMonth, refreshKey, requestKey]);
  // Calculate financial performance per branch.
  const branchPerformance = useMemo(() => {
    return branches.map((branch) => {
      const branchOrders = orders
        .filter(
          (order) => order.branch_id === branch.id
        )
        .sort(
          (a, b) =>
            new Date(b.created_at) -
            new Date(a.created_at)
        );
      const branchMovements = movements?.filter(
        (item) => item.branch_id === branch.id
      ) ?? null;
      const summary = calculateFinancialSummary(branchOrders, branchMovements);
      return {
        ...branch,
        ...summary,
        activities: branchOrders.slice(0, 5),
        inventoryActivities: branchMovements?.slice().sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at)
        ).slice(0, 5) ?? null,
      };
    });
  }, [branches, orders, movements]);
  // Filter visible branch cards.
  const visibleBranches = useMemo(() => {
    return selectedBranch === "all"
      ? branchPerformance
      : branchPerformance.filter(
          (branch) =>
            branch.id === selectedBranch
        );
  }, [branchPerformance, selectedBranch]);
  // Calculate combined revenue of active branches.
  const combinedRevenue = useMemo(() => {
    return branchPerformance.reduce(
      (sum, branch) =>
        sum + branch.totalRevenue,
      0
    );
  }, [branchPerformance]);
  // Summary of selected branches.
  const totals = useMemo(() => {
    return visibleBranches.reduce(
      (result, branch) => ({
        revenue:
          result.revenue + branch.totalRevenue,
        transactions:
          result.transactions + branch.totalOrders,
        discounts:
          result.discounts + branch.totalDiscounts,
      }),
      {
        revenue: 0,
        transactions: 0,
        discounts: 0,
      }
    );
  }, [visibleBranches]);
  const inventoryTotals = useMemo(() => {
    const ids = new Set(visibleBranches.map((branch) => branch.id));
    return calculateFinancialSummary([], movements?.filter(
      (item) => ids.has(item.branch_id)
    ) ?? null);
  }, [visibleBranches, movements]);
  const averageOrderValue =
    totals.transactions > 0
      ? totals.revenue / totals.transactions
      : 0;
  const monthLabel = new Date(
    `${selectedMonth}-01T00:00:00Z`
  ).toLocaleDateString("en-PH", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
  const displayCurrency = (amount) => {
    if (isLoading) return "Loading...";
    if (error || amount == null) return "N/A";
    return currency(amount);
  };
  const displayCount = (amount) => {
    if (isLoading) return "—";
    if (error) return "N/A";
    return Number(amount).toLocaleString("en-PH");
  };
  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm font-semibold tracking-widest text-caramel">
            BRANCH PERFORMANCE
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Branch Monitoring
          </h1>
          <p className="mt-2 text-sm text-coffee/60 dark:text-cream/60">
            Monthly financial performance by branch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-beige/70 bg-white px-4 py-3 text-sm dark:border-coffee dark:bg-coffee/30">
            <Building2
              size={18}
              className="text-caramel"
            />
            <span className="font-medium">
              {displayCount(branches.length)} Active Branches
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setRefreshKey((prev) => prev + 1)
            }
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl bg-coffee px-4 py-3 text-sm font-semibold text-white transition hover:bg-espresso disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={isLoading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>
      {/* Error message */}
      {!isLoading && error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle
            size={20}
            className="shrink-0"
          />
          <div>
            <p className="font-semibold">
              Unable to load branch performance
            </p>
            <p className="mt-1 text-sm">
              {error}
            </p>
          </div>
        </div>
      )}
      {!isLoading && !error && inventoryError && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Inventory records unavailable: {inventoryError}. Sales remain available.
        </div>
      )}
      {/* Branch filters */}
      <section className={`${panelClass} p-5`}>
        <div className="mb-5 flex items-center gap-2">
          <CalendarDays
            size={19}
            className="text-caramel"
          />
          <h2 className="font-semibold">
            Branch Filters
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Select branch */}
          <div>
            <label
              htmlFor="branch-filter"
              className="mb-2 block text-xs font-semibold text-coffee/60 dark:text-cream/60"
            >
              SELECT BRANCH
            </label>
            <select
              id="branch-filter"
              value={selectedBranch}
              onChange={(e) =>
                setSelectedBranch(e.target.value)
              }
              className={inputClass}
            >
              <option value="all">
                All Branches
              </option>
              {branches.map((branch) => (
                <option
                  key={branch.id}
                  value={branch.id}
                >
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
          {/* Select month */}
          <div>
            <label
              htmlFor="branch-month"
              className="mb-2 block text-xs font-semibold text-coffee/60 dark:text-cream/60"
            >
              REPORTING MONTH
            </label>
            <input
              id="branch-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonth(e.target.value);
                }
              }}
              className={inputClass}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-beige/50 pt-4 dark:border-coffee">
          <p className="text-xs text-coffee/60 dark:text-cream/60">
            Reporting period:{" "}
            <span className="font-semibold text-caramel">
              {monthLabel}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedMonth(getCurrentMonth());
              setSelectedBranch("all");
            }}
            className="text-xs font-semibold text-caramel hover:underline"
          >
            Reset Filters
          </button>
        </div>
      </section>
      {/* Overall summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Revenue"
          amount={displayCurrency(totals.revenue)}
          icon={<TrendingUp size={21} />}
          color="green"
          description="Completed and paid orders"
        />
        <SummaryCard
          title="Total Expenses"
          amount="N/A"
          icon={<TrendingDown size={21} />}
          color="red"
          description="Expense records unavailable"
        />
        <SummaryCard
          title="Combined Net Profit"
          amount="N/A"
          icon={<Wallet size={21} />}
          color="caramel"
          description="Requires verified expenses"
        />
        <SummaryCard
          title="Paid Orders"
          amount={displayCount(totals.transactions)}
          icon={<Activity size={21} />}
          color="blue"
          description="Recorded paid transactions"
        />
      </div>
      {/* Additional sales summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Average Order Value"
          amount={displayCurrency(averageOrderValue)}
          icon={<ReceiptText size={21} />}
          color="caramel"
          description="Average revenue per paid order"
        />
        <SummaryCard
          title="Total Discounts"
          amount={displayCurrency(totals.discounts)}
          icon={<Wallet size={21} />}
          color="blue"
          description="Discounts applied to paid orders"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Estimated Incoming Stock", "estimatedInventoryPurchases", "blue"],
          ["Estimated Ingredient Usage", "estimatedIngredientUsage", "caramel"],
          ["Estimated Spoilage", "estimatedSpoilageLoss", "red"],
        ].map(([title, key, color]) => (
          <SummaryCard key={key} title={title} amount={displayCurrency(inventoryTotals[key])}
            icon={<Package size={21} />} color={color} description="Current ingredient prices" />
        ))}
      </div>
      {/* Branch overview */}
      <section className="space-y-5">
        <div>
          <h2 className="text-xl font-bold">
            Branch Overview
          </h2>
          <p className="mt-1 text-sm text-coffee/50 dark:text-cream/50">
            {monthLabel}
          </p>
        </div>
        {isLoading ? (
          <div className={`${panelClass} flex min-h-64 flex-col items-center justify-center gap-3 p-8`}>
            <RefreshCw
              size={28}
              className="animate-spin text-caramel"
            />
            <p className="text-sm text-stone-400">
              Loading branch performance...
            </p>
          </div>
        ) : error ? (
          <div className={`${panelClass} flex min-h-64 flex-col items-center justify-center gap-3 p-8`}>
            <AlertCircle
              size={28}
              className="text-rose-500"
            />
            <p className="font-semibold">
              Branch records unavailable
            </p>
            <p className="text-sm text-stone-400">
              Please refresh and try again.
            </p>
          </div>
        ) : visibleBranches.length === 0 ? (
          <div className={`${panelClass} py-16 text-center`}>
            <Building2
              size={30}
              className="mx-auto mb-4 text-caramel"
            />
            <p className="font-semibold">
              No active branches found
            </p>
            <p className="mt-2 text-sm text-stone-400">
              No branches match your current selection.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            {visibleBranches.map((branch) => {
              const revenueShare =
                combinedRevenue > 0
                  ? (
                      branch.totalRevenue /
                      combinedRevenue
                    ) * 100
                  : 0;
              return (
                <div
                  key={branch.id}
                  className={`${panelClass} overflow-hidden`}
                >
                  {/* Branch header */}
                  <div className="border-b border-beige/60 bg-cream/50 p-5 dark:border-coffee dark:bg-espresso/40">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-beige/60 p-3 text-caramel dark:bg-coffee">
                          <Building2 size={23} />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold">
                            {branch.name}
                          </h3>
                          <div className="mt-1 flex items-center gap-1 text-xs text-coffee/50 dark:text-cream/50">
                            <CalendarDays size={13} />
                            {monthLabel}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-950 dark:text-green-400">
                        Active
                      </span>
                    </div>
                  </div>
                  {/* Branch financial details */}
                  <div className="space-y-5 p-5">
                    <div>
                      <p className="text-sm text-coffee/50 dark:text-cream/50">
                        Branch Revenue
                      </p>
                      <p className="mt-2 text-3xl font-bold text-green-700 dark:text-green-400">
                        {currency(branch.totalRevenue)}
                      </p>
                    </div>
                    {/* Revenue contribution */}
                    <div>
                      <div className="mb-2 flex justify-between gap-3 text-xs">
                        <span className="text-coffee/60 dark:text-cream/60">
                          Revenue contribution
                        </span>
                        <span className="font-semibold">
                          {combinedRevenue > 0
                            ? `${revenueShare.toFixed(1)}%`
                            : "N/A"}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-beige/50 dark:bg-coffee">
                        <div
                          className="h-full rounded-full bg-caramel transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              Math.max(revenueShare, 0),
                              100
                            )}%`,
                          }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-stone-400">
                        Share of all active branches
                      </p>
                    </div>
                    {/* Sales metrics */}
                    <div className="space-y-4">
                      <MetricRow
                        label="Paid Orders"
                        amount={branch.totalOrders.toLocaleString("en-PH")}
                      />
                      <MetricRow
                        label="Average Order Value"
                        amount={currency(
                          branch.averageOrderValue
                        )}
                      />
                      <MetricRow
                        label="Total Discounts"
                        amount={currency(
                          branch.totalDiscounts
                        )}
                      />
                      <div className="border-t border-beige/60 pt-4 dark:border-coffee">
                        <MetricRow
                          label="Estimated Incoming Stock"
                          amount={displayCurrency(branch.estimatedInventoryPurchases)}
                        />
                        <MetricRow label="Estimated Ingredient Usage" amount={displayCurrency(branch.estimatedIngredientUsage)} />
                        <MetricRow label="Estimated Spoilage" amount={displayCurrency(branch.estimatedSpoilageLoss)} />
                        <MetricRow
                          label="Actual Expenses"
                          amount="N/A"
                        />
                      </div>
                      <MetricRow
                        label="Net Profit"
                        amount="N/A"
                        strong
                      />
                      <MetricRow
                        label="Profit Margin"
                        amount="N/A"
                      />
                    </div>
                  </div>
                  {/* Recent financial activities */}
                  <div className="border-t border-beige/60 p-5 dark:border-coffee">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold">
                        Recent Paid Sales
                      </h4>
                      <span className="text-xs text-stone-400">
                        Latest 5
                      </span>
                    </div>
                    {branch.activities.length > 0 ? (
                      <div className="space-y-4">
                        {branch.activities.map((order) => (
                          <div
                            key={order.id}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="shrink-0 rounded-lg bg-green-100 p-2 text-green-700 dark:bg-green-950 dark:text-green-400">
                                <ArrowDownLeft size={16} />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">
                                  {order.order_number}
                                </p>
                                <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
                                  {formatDate(order.created_at)}
                                </p>
                                <p className="mt-1 text-xs text-stone-400">
                                  {formatMethod(
                                    order.payment_method
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="whitespace-nowrap text-sm font-semibold text-green-700 dark:text-green-400">
                                +{currency(
                                  Number(order.total || 0)
                                )}
                              </span>
                              <p className="mt-1 text-xs text-stone-400">
                                Paid
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center py-8 text-center">
                        <div className="mb-3 rounded-full bg-cream p-3 text-caramel dark:bg-coffee">
                          <ReceiptText size={23} />
                        </div>
                        <p className="text-sm font-semibold">
                          No paid sales recorded
                        </p>
                        <p className="mt-1 text-xs text-stone-400">
                          No sales for {monthLabel}.
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-beige/60 p-5 dark:border-coffee">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold">Recent Inventory Activities</h4>
                      <span className="text-xs text-stone-400">Latest 5</span>
                    </div>
                    {branch.inventoryActivities === null ? (
                      <p className="text-sm text-stone-400">Inventory records unavailable.</p>
                    ) : branch.inventoryActivities.length === 0 ? (
                      <p className="text-sm text-stone-400">No inventory movements recorded.</p>
                    ) : (
                      <div className="space-y-4">
                        {branch.inventoryActivities.map((item) => (
                          <div key={item.id} className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-3">
                              <div className="shrink-0 rounded-lg bg-beige/40 p-2 text-caramel dark:bg-coffee"><Package size={16} /></div>
                              <div className="min-w-0">
                                <p className="break-words text-sm font-medium">{item.ingredient_name}</p>
                                <p className="mt-1 text-xs text-stone-400">{formatMethod(item.type)} · {item.quantity} {item.ingredient_unit}</p>
                                <p className="mt-1 text-xs text-stone-400">{formatDate(item.created_at)}</p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-semibold">{displayCurrency(item.estimated_cost)}</p>
                              <p className="text-xs text-stone-400">Estimated value</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      {/* Footer */}
      <footer className="pb-3 text-center text-xs text-stone-400">
        J. Crescent Cafe & Eatery · Financial Monitoring System
      </footer>
    </div>
  );
}
function SummaryCard({
  title,
  amount,
  icon,
  color,
  description,
}) {
  const colors = {
    green:
      "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
    red:
      "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
    caramel:
      "bg-beige/50 text-caramel dark:bg-coffee dark:text-beige",
    blue:
      "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  };
  return (
    <div className={`${panelClass} p-5`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm text-coffee/60 dark:text-cream/60">
            {title}
          </p>
          <h3 className="mt-3 text-2xl font-bold tracking-tight">
            {amount}
          </h3>
        </div>
        <div className={`rounded-xl p-3 ${colors[color]}`}>
          {icon}
        </div>
      </div>
      {description && (
        <p className="mt-3 text-xs text-coffee/50 dark:text-cream/50">
          {description}
        </p>
      )}
    </div>
  );
}
function MetricRow({
  label,
  amount,
  strong = false,
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-coffee/60 dark:text-cream/60">
        {label}
      </span>
      <span
        className={
          strong
            ? "font-bold text-caramel"
            : "text-sm font-medium"
        }
      >
        {amount}
      </span>
    </div>
  );
}
export default Branches;
