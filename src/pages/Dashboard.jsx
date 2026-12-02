import { useState, useEffect, useMemo } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ChartNoAxesCombined,
  CalendarDays,
  Building2,
  ReceiptText,
  Package,
  CircleDollarSign,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import {
  getBranches,
  getMonthlyFinancialSummary,
  calculateFinancialSummary,
} from "../services/financialService";

const months = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(amount);
};

const formatDate = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

const getPhilippineDay = (value) =>
  Number(
    new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      day: "numeric",
    }).format(new Date(value))
  );

const philippineNow = new Date(Date.now() + 8 * 60 * 60 * 1000);

const currentYear = philippineNow.getUTCFullYear();
const currentMonth = philippineNow.getUTCMonth();

const panelClass =
  "rounded-2xl border border-beige/70 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#2A1D17]";

const selectClass =
  "rounded-xl border border-beige bg-white px-4 py-3 text-sm font-medium text-espresso outline-none dark:border-white/10 dark:bg-[#2A1D17] dark:text-cream";

function Dashboard() {
  const [selectedMonth, setSelectedMonth] = useState(
    months[currentMonth]
  );

  const [selectedYear, setSelectedYear] = useState(
    String(currentYear)
  );

  const [selectedBranch, setSelectedBranch] = useState("all");

  const [branches, setBranches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [movements, setMovements] = useState(null);
  const [inventoryError, setInventoryError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [fetching, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const monthNumber = months.indexOf(selectedMonth) + 1;
  const requestKey = `${selectedYear}-${monthNumber}-${refreshKey}`;
  const loading = fetching || loadedKey !== requestKey;

  const years = Array.from(
    { length: 7 },
    (_, index) => String(currentYear - 5 + index)
  );

  // Load financial records
  useEffect(() => {
    let active = true;

    async function loadFinancialData() {
      setLoading(true);
      setError("");
      setInventoryError("");

      try {
        const [branchData, financialData] = await Promise.all([
          getBranches(),
          getMonthlyFinancialSummary({
            year: Number(selectedYear),
            month: monthNumber,
            branchId: "all",
          }),
        ]);

        if (!active) return;

        setBranches(branchData);
        setOrders(financialData.orders ?? []);
        setMovements(financialData.inventoryMovements ?? null);
        setInventoryError(financialData.inventoryError || "");
      } catch (err) {
        if (!active) return;

        console.error("Failed to load financial data:", err);

        setError(
          err.message || "Unable to retrieve financial records."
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

    loadFinancialData();

    return () => {
      active = false;
    };
  }, [selectedYear, monthNumber, refreshKey, requestKey]);

  // Filter by branch
  const filteredOrders = useMemo(() => {
    if (selectedBranch === "all") return orders;

    return orders.filter(
      (order) => order.branch_id === selectedBranch
    );
  }, [orders, selectedBranch]);

  const filteredMovements = useMemo(() => {
    if (!Array.isArray(movements)) return null;
    return selectedBranch === "all"
      ? movements
      : movements.filter((item) => item.branch_id === selectedBranch);
  }, [movements, selectedBranch]);

  const summary = useMemo(
    () => calculateFinancialSummary(filteredOrders, filteredMovements),
    [filteredOrders, filteredMovements]
  );

  const branchLabel =
    selectedBranch === "all"
      ? "All Branches"
      : branches.find(
          (branch) => branch.id === selectedBranch
        )?.name || "Selected Branch";

  const branchNames = useMemo(
    () =>
      Object.fromEntries(
        branches.map((branch) => [branch.id, branch.name])
      ),
    [branches]
  );

  // Daily revenue
  const chartData = useMemo(() => {
    const daysInMonth = new Date(
      Number(selectedYear),
      monthNumber,
      0
    ).getDate();

    const dailyRecords = Array.from(
      { length: daysInMonth },
      (_, index) => ({
        day: index + 1,
        revenue: 0,
      })
    );

    filteredOrders.forEach((order) => {
      const day = getPhilippineDay(order.created_at);

      if (dailyRecords[day - 1]) {
        dailyRecords[day - 1].revenue += Number(
          order.total || 0
        );
      }
    });

    return dailyRecords;
  }, [filteredOrders, selectedYear, monthNumber]);

  // Branch summaries
  const branchSummaries = useMemo(() => {
    return branches.map((branch) => {
      const branchOrders = orders.filter(
        (order) => order.branch_id === branch.id
      );

      return {
        ...branch,
        ...calculateFinancialSummary(
          branchOrders,
          movements?.filter((item) => item.branch_id === branch.id) ?? null
        ),
      };
    });
  }, [branches, orders, movements]);

  const recentOrders = filteredOrders.slice(0, 5);
  const recentMovements = (filteredMovements ?? [])
    .filter((item) => ["stock_in", "usage", "spoilage"].includes(item.type))
    .slice(0, 5);

  const movementLabels = {
    stock_in: "Incoming stock",
    usage: "Ingredient usage",
    spoilage: "Spoilage",
  };

  const displayCurrency = (amount) => {
    if (loading) return "Loading...";
    if (error) return "N/A";

    return formatCurrency(amount);
  };

  const summaryCards = [
    {
      title: "Total Revenue",
      value: summary.totalRevenue,
      description: "Completed and paid orders",
      icon: TrendingUp,
      color: "text-emerald-600 dark:text-emerald-400",
      background: "bg-emerald-50 dark:bg-emerald-500/10",
    },
    {
      title: "Total Expenses",
      value: summary.totalExpenses,
      description: "Expense records unavailable",
      icon: TrendingDown,
      color: "text-rose-600 dark:text-rose-400",
      background: "bg-rose-50 dark:bg-rose-500/10",
    },
    {
      title: "Gross Profit",
      value: summary.grossProfit,
      description: "Awaiting complete product costs",
      icon: ChartNoAxesCombined,
      color: "text-blue-600 dark:text-blue-400",
      background: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Net Profit",
      value: summary.netProfit,
      description: "Awaiting complete expense records",
      icon: Wallet,
      color: "text-caramel dark:text-beige",
      background: "bg-beige/40 dark:bg-white/5",
    },
  ];

  const financialDetails = [
    {
      label: "Paid Orders",
      value: loading || error ? "—" : summary.totalOrders,
      icon: ReceiptText,
    },
    {
      label: "Average Order Value",
      value: displayCurrency(summary.averageOrderValue),
      icon: CircleDollarSign,
    },
    {
      label: "Total Discounts",
      value: displayCurrency(summary.totalDiscounts),
      icon: TrendingDown,
    },
    {
      label: "Estimated Incoming Stock Value",
      value: displayCurrency(summary.estimatedInventoryPurchases),
      icon: Package,
    },
    {
      label: "Estimated Ingredient Usage",
      value: displayCurrency(summary.estimatedIngredientUsage),
      icon: Package,
    },
    {
      label: "Estimated Spoilage Loss",
      value: displayCurrency(summary.estimatedSpoilageLoss),
      icon: TrendingDown,
    },
    {
      label: "Recorded Stock-In Entries",
      value: loading || error ? "—" : summary.stockInCount ?? "N/A",
      icon: ReceiptText,
    },
    {
      label: "Actual Branch Expenses",
      value: displayCurrency(summary.totalExpenses),
      icon: Building2,
    },
  ];

  return (
    <div className="space-y-8">

      {/* Header */}
      <section className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-caramel" />

            <p className="text-xs font-bold tracking-[2px] text-caramel">
              J. CRESCENT CAFE & EATERY
            </p>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-espresso dark:text-cream">
            Financial Dashboard
          </h1>

          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
            Monitor and review your business financial performance.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-beige bg-white px-3 dark:border-white/10 dark:bg-white/5">
            <CalendarDays size={17} className="text-caramel" />

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent py-3 text-sm font-medium text-espresso outline-none dark:text-cream"
            >
              {months.map((month) => (
                <option
                  key={month}
                  value={month}
                  className="text-black"
                >
                  {month}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className={selectClass}
          >
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>

          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className={selectClass}
          >
            <option value="all">All Branches</option>

            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setRefreshKey((prev) => prev + 1)}
            disabled={loading}
            title="Refresh financial records"
            className="flex items-center gap-2 rounded-xl bg-coffee px-4 py-3 text-sm font-semibold text-white transition hover:bg-espresso disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </section>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle size={20} className="shrink-0" />

          <div>
            <p className="font-bold">
              Unable to load financial records
            </p>

            <p className="mt-1 text-sm">{error}</p>
          </div>
        </div>
      )}

      {inventoryError && !loading && !error && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
          Inventory costs unavailable: {inventoryError}. Sales remain available.
        </div>
      )}

      {/* Summary */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-espresso dark:text-cream">
              Financial Summary
            </h2>

            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {branchLabel} · {selectedMonth} {selectedYear}
            </p>
          </div>

          <span className="text-xs text-stone-500 dark:text-stone-400">
            {loading
              ? "Loading records..."
              : error
              ? "Connection error"
              : "Database records loaded"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className={`${panelClass} transition hover:-translate-y-1 hover:shadow-md`}
              >
                <div className="flex items-center justify-between">
                  <div className={`rounded-xl p-3 ${card.background}`}>
                    <Icon size={21} className={card.color} />
                  </div>

                  <span className="text-xs text-stone-400">
                    {selectedYear}
                  </span>
                </div>

                <p className="mt-5 text-sm font-medium text-stone-500 dark:text-stone-400">
                  {card.title}
                </p>

                <h3 className="mt-1 text-2xl font-bold text-espresso dark:text-cream">
                  {displayCurrency(card.value)}
                </h3>

                <p className="mt-2 text-xs text-stone-400">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Chart and details */}
      <section className="grid gap-5 xl:grid-cols-3">

        {/* Revenue chart */}
        <div className={`${panelClass} xl:col-span-2`}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-espresso dark:text-cream">
                Daily Revenue
              </h2>

              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {selectedMonth} {selectedYear} · {branchLabel}
              </p>
            </div>

            <span className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="h-2 w-2 rounded-full bg-caramel" />
              Paid Revenue
            </span>
          </div>

          <div className="h-[280px] w-full">
            {loading || error ? (
              <div className="flex h-full items-center justify-center text-sm text-stone-400">
                {loading
                  ? "Loading revenue chart..."
                  : "Revenue chart unavailable"}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient
                      id="revenueGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#9A6036"
                        stopOpacity={0.25}
                      />

                      <stop
                        offset="95%"
                        stopColor="#9A6036"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#BCA58D"
                    opacity={0.3}
                  />

                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#927761", fontSize: 12 }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#927761", fontSize: 11 }}
                    tickFormatter={(value) => `₱${value}`}
                  />

                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(value),
                      "Revenue",
                    ]}
                    labelFormatter={(day) =>
                      `${selectedMonth} ${day}, ${selectedYear}`
                    }
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #EBD6B1",
                      backgroundColor: "#FFFAF0",
                      color: "#35190D",
                    }}
                  />

                  <Area
                    type="linear"
                    dataKey="revenue"
                    stroke="#9A6036"
                    strokeWidth={3}
                    fill="url(#revenueGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <p className="mt-3 text-center text-xs text-stone-400">
            Based on completed and paid orders using Philippine time.
          </p>
        </div>

        {/* Financial details */}
        <div className={panelClass}>
          <h2 className="font-bold text-espresso dark:text-cream">
            Financial Details
          </h2>

          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Additional financial information
          </p>

          <div className="mt-6 space-y-5">
            {financialDetails.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-beige/40 p-2 dark:bg-white/5">
                      <Icon size={18} className="text-caramel" />
                    </div>

                    <span className="text-sm text-stone-600 dark:text-stone-300">
                      {item.label}
                    </span>
                  </div>

                  <span className="text-right font-bold text-espresso dark:text-cream">
                    {item.value}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-8 rounded-xl bg-cream p-4 dark:bg-white/5">
            <div className="flex items-center gap-2">
              <CircleDollarSign size={19} className="text-caramel" />

              <p className="text-sm font-bold text-espresso dark:text-cream">
                Financial Monitoring
              </p>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Inventory values use current ingredient prices, not historical purchase prices.
              Zero means no matching movements were retrieved, not zero actual expenses.
              Usage may include unpaid orders. Transfers are not purchases.
              Actual expenses and profits remain unavailable.
            </p>
          </div>
        </div>
      </section>

      {/* Branch overview */}
      <section>
        <div className="mb-4">
          <h2 className="font-bold text-espresso dark:text-cream">
            Branch Overview
          </h2>

          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Financial comparison for {selectedMonth} {selectedYear}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {branchSummaries.map((branch) => (
            <div
              key={branch.id}
              className={`${panelClass} ${
                selectedBranch === branch.id
                  ? "ring-2 ring-caramel"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-beige/40 p-3 dark:bg-white/5">
                    <Building2 size={21} className="text-caramel" />
                  </div>

                  <div>
                    <h3 className="font-bold text-espresso dark:text-cream">
                      {branch.name}
                    </h3>

                    <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                      Active Branch
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedBranch(branch.id)}
                  className="rounded-lg border border-beige px-3 py-2 text-xs font-semibold text-coffee transition hover:bg-cream dark:border-white/10 dark:text-cream dark:hover:bg-white/10"
                >
                  View Branch
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-beige/50 pt-4 dark:border-white/10">
                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Paid Revenue
                  </p>

                  <p className="mt-1 text-lg font-bold text-espresso dark:text-cream">
                    {displayCurrency(branch.totalRevenue)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Paid Orders
                  </p>

                  <p className="mt-1 text-lg font-bold text-espresso dark:text-cream">
                    {loading || error ? "—" : branch.totalOrders}
                  </p>
                </div>
                {[
                  ["Estimated Incoming Stock", branch.estimatedInventoryPurchases],
                  ["Estimated Usage", branch.estimatedIngredientUsage],
                  ["Estimated Spoilage", branch.estimatedSpoilageLoss],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{label}</p>
                    <p className="mt-1 text-lg font-bold text-espresso dark:text-cream">
                      {displayCurrency(value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {!loading && !error && branches.length === 0 && (
          <p className="py-6 text-center text-sm text-stone-400">
            No active branches found.
          </p>
        )}
      </section>

      {/* Recent activities */}
      <section className={panelClass}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-espresso dark:text-cream">
              Recent Financial Activities
            </h2>

            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Latest completed and paid orders for the selected period
            </p>
          </div>

          <ReceiptText size={22} className="text-caramel" />
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-stone-400">
            Loading financial activities...
          </div>
        ) : error ? (
          <div className="py-12 text-center text-sm text-stone-400">
            Financial activities unavailable.
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-2xl bg-cream p-4 dark:bg-white/5">
              <ReceiptText size={30} className="text-caramel" />
            </div>

            <h3 className="mt-4 font-bold text-espresso dark:text-cream">
              No paid transactions
            </h3>

            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              No completed and paid orders were found for this period.
            </p>
          </div>
        ) : (
          <div className="mt-5 divide-y divide-beige/50 dark:divide-white/10">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
                    <TrendingUp
                      size={20}
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-espresso dark:text-cream">
                      {order.order_number}
                    </p>

                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {branchNames[order.branch_id] || "Unknown Branch"}
                      {" · "}
                      {formatDate(order.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                    Paid
                  </span>

                  <div className="text-right">
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatCurrency(order.total)}
                    </p>

                    <p className="mt-1 text-xs capitalize text-stone-400">
                      {order.payment_method}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Inventory activities */}
      <section className={panelClass}>
        <h2 className="font-bold text-espresso dark:text-cream">
          Recent Inventory Cost Activities
        </h2>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
          Latest recorded stock-in, usage and spoilage movements · Estimated values
        </p>
        {loading ? (
          <p className="py-8 text-center text-sm text-stone-400">Loading inventory activities...</p>
        ) : error || filteredMovements === null ? (
          <p className="py-8 text-center text-sm text-stone-400">Inventory activities unavailable.</p>
        ) : recentMovements.length === 0 ? (
          <p className="py-8 text-center text-sm text-stone-400">No matching inventory movements recorded.</p>
        ) : (
          <div className="mt-5 divide-y divide-beige/50 dark:divide-white/10">
            {recentMovements.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-beige/40 p-3 dark:bg-white/5">
                    <Package size={20} className="text-caramel" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-espresso dark:text-cream">{item.ingredient_name}</p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {movementLabels[item.type]} · {item.quantity} {item.ingredient_unit} · {branchNames[item.branch_id] || "Unknown Branch"}
                    </p>
                    <p className="mt-1 text-xs text-stone-400">{formatDate(item.created_at)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-espresso dark:text-cream">{formatCurrency(item.estimated_cost)}</p>
                  <p className="text-xs text-stone-400">Estimated value</p>
                </div>
              </div>
            ))}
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

export default Dashboard;
