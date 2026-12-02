
import { useMemo, useState, useEffect } from "react";
import {
  Search,
  Filter,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingBag,
  Wallet,
  CalendarDays,
  X,
  ArrowUpDown,
  Receipt,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  getBranches,
  getMonthlyFinancialSummary,
} from "../services/financialService";

const currency = (amount) =>
  amount == null ? "N/A" : new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const formatTime = (date) =>
  new Date(date).toLocaleTimeString("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
  });

const getDateKey = (date) =>
  new Date(
    new Date(date).getTime() + 8 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

const getCurrentMonth = () =>
  getDateKey(new Date()).slice(0, 7);

const formatMethod = (method) => {
  if (!method) return "Unknown";

  return method
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const movementLabels = {
  stock_in: "Stock In",
  usage: "Usage",
  spoilage: "Spoilage",
  transfer_in: "Transfer In",
  transfer_out: "Transfer Out",
  adjustment: "Adjustment",
};

const panelClass =
  "rounded-2xl border border-beige/70 bg-white shadow-sm dark:border-coffee dark:bg-coffee/20";

const inputClass =
  "w-full rounded-xl border border-beige bg-ivory px-4 py-3 text-sm outline-none transition focus:border-caramel dark:border-coffee dark:bg-espresso";

function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [branches, setBranches] = useState([]);

  const [inventoryError, setInventoryError] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  const [monthFilter, setMonthFilter] = useState(
    getCurrentMonth
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Track loaded month
  const [loadedKey, setLoadedKey] = useState("");

  const requestKey = `${monthFilter}-${refreshKey}`;

  const isLoading =
    loading || loadedKey !== requestKey;

  // Load records
  useEffect(() => {
    let active = true;

    async function loadTransactions() {
      setLoading(true);
      setError("");
      setInventoryError("");

      try {
        const [year, month] = monthFilter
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

        const branchNames = Object.fromEntries(
          branchData.map((branch) => [
            branch.id,
            branch.name,
          ])
        );

        // Map paid orders
        const records = (financialData.orders ?? [])
          .map((order) => ({
            id: `sale-${order.id}`,
            recordType: "sale",
            reference: order.order_number,
            description: "Order Sale",
            category: "Sales",
            branchId: order.branch_id,
            branch:
              branchNames[order.branch_id] ||
              "Unknown Branch",
            date: order.created_at,
            dateKey: getDateKey(order.created_at),
            amount: Number(order.total || 0),
            discount: Number(order.discount || 0),
            type: "Income",
            method: formatMethod(order.payment_method),
            orderType: order.order_type,
          }))
          .sort(
            (a, b) =>
              new Date(b.date) - new Date(a.date)
          );

        const inventoryRecords = (financialData.inventoryMovements ?? []).map((item) => ({
          id: `stock-${item.id}`,
          recordType: item.type,
          reference: item.ingredient_name,
          description: `${item.change_amount} ${item.ingredient_unit || ""} · ${item.note || "Inventory movement"}`,
          category: movementLabels[item.type] || item.type,
          branchId: item.branch_id,
          branch: branchNames[item.branch_id] || "Unknown Branch",
          date: item.created_at,
          dateKey: getDateKey(item.created_at),
          amount: item.estimated_cost,
          discount: 0,
          type: "Estimate",
          method: "N/A",
          supplier: item.supplier,
        }));

        setInventoryError(financialData.inventoryError ||
          (financialData.inventoryMovements == null ? "Inventory records unavailable." : ""));
        setBranches(branchData);
        setTransactions([...records, ...inventoryRecords].sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        ));

      } catch (err) {
        if (!active) return;

        console.error(
          "Failed to load transactions:",
          err
        );

        setError(
          err.message || "Unable to load transactions."
        );

        setTransactions([]);

      } finally {
        if (active) {
          setLoadedKey(requestKey);
          setLoading(false);
        }
      }
    }

    loadTransactions();

    return () => {
      active = false;
    };

  }, [monthFilter, refreshKey, requestKey]);

  // Payment methods
  const paymentMethods = useMemo(() => {
    return [
      ...new Set(
        transactions.filter((item) => item.recordType === "sale").map((item) => item.method)
      ),
    ].sort();
  }, [transactions]);

  // Filter records
  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return transactions.filter((transaction) => {
      const matchesSearch = [
        transaction.reference,
        transaction.description,
        transaction.category,
        transaction.branch,
        transaction.method,
        transaction.orderType,
        transaction.supplier,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

      const matchesBranch =
        branchFilter === "all" ||
        transaction.branchId === branchFilter;

      const matchesMethod =
        methodFilter === "all" ||
        (transaction.recordType === "sale" && transaction.method === methodFilter);

      const matchesType = typeFilter === "all" || transaction.recordType === typeFilter;

      const matchesDate =
        !dateFilter ||
        transaction.dateKey === dateFilter;

      return (
        matchesSearch &&
        matchesBranch &&
        matchesMethod &&
        matchesDate && matchesType
      );
    });

  }, [
    transactions,
    search,
    branchFilter,
    methodFilter,
    dateFilter,
    typeFilter,
  ]);

  // Calculate sales
  const sales = filteredTransactions.filter((item) => item.recordType === "sale");
  const totalIncome = sales.reduce(
    (sum, transaction) => sum + transaction.amount,
    0
  );

  const totalDiscounts = sales.reduce(
    (sum, transaction) => sum + transaction.discount,
    0
  );

  const totalOrders = sales.length;

  // Calculate recorded inventory estimates
  const estimatedValue = (type) => {
    if (inventoryError) return null;
    const records = filteredTransactions.filter((item) => item.recordType === type);
    if (records.some((item) => item.amount == null || !Number.isFinite(item.amount))) return null;
    return records.reduce((sum, item) => sum + item.amount, 0);
  };

  const averageOrderValue =
    totalOrders > 0
      ? totalIncome / totalOrders
      : 0;

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setBranchFilter("all");
    setMethodFilter("all");
    setDateFilter("");
  };

  const hasFilters =
    search ||
    typeFilter !== "all" ||
    branchFilter !== "all" ||
    methodFilter !== "all" ||
    dateFilter;

  const changeMonth = (value) => {
    if (!value) return;

    setMonthFilter(value);
    setDateFilter("");
    setMethodFilter("all");
  };

  const displayCurrency = (amount) => {
    if (isLoading) return "Loading...";
    if (error) return "N/A";

    return currency(amount);
  };

  const displayCount = (amount) => {
    if (isLoading) return "—";
    if (error) return "N/A";

    return amount;
  };

  const monthLabel = new Date(
    `${monthFilter}-01T00:00:00Z`
  ).toLocaleDateString("en-PH", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-8">

      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

        <div>
          <p className="mb-2 text-sm font-medium text-caramel">
            FINANCIAL RECORDS
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Transactions
          </h1>

          <p className="mt-2 text-sm text-coffee/60 dark:text-cream/60">
            Review and monitor recorded financial
            activities across branches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <div className="flex items-center gap-2 rounded-xl border border-beige/70 bg-white px-4 py-2.5 text-sm dark:border-coffee dark:bg-coffee/40">

            <Receipt
              size={17}
              className="text-caramel"
            />

            <span className="font-medium">
              {displayCount(filteredTransactions.length)} Records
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
          <AlertCircle size={20} className="shrink-0" />

          <div>
            <p className="font-semibold">
              Unable to load financial records
            </p>

            <p className="mt-1 text-sm">{error}</p>
          </div>

        </div>
      )}

      {!isLoading && !error && inventoryError && (
        <div role="alert" className="rounded-xl border border-amber-300 p-4 text-sm text-amber-700 dark:text-amber-300">
          Inventory records unavailable: {inventoryError}. Sales remain available.
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

        <SummaryCard
          title="Total Income"
          amount={displayCurrency(totalIncome)}
          icon={<ArrowDownLeft size={21} />}
          description="Filtered completed and paid orders"
          positive
        />

        <SummaryCard
          title="Total Expenses"
          amount="N/A"
          icon={<ArrowUpRight size={21} />}
          description="Expense records unavailable"
          positive={false}
        />

        <SummaryCard
          title="Net Total"
          amount="N/A"
          icon={<Wallet size={21} />}
          description="Requires verified expense records"
          positive={null}
        />

      </div>

      {/* Additional sales information */}
      <div className="grid gap-4 sm:grid-cols-3">

        <div className={`${panelClass} p-4`}>
          <p className="text-xs text-coffee/60 dark:text-cream/60">
            Paid Orders
          </p>

          <h3 className="mt-2 text-xl font-bold">
            {displayCount(totalOrders)}
          </h3>
        </div>

        <div className={`${panelClass} p-4`}>
          <p className="text-xs text-coffee/60 dark:text-cream/60">
            Average Order Value
          </p>

          <h3 className="mt-2 text-xl font-bold">
            {displayCurrency(averageOrderValue)}
          </h3>
        </div>

        <div className={`${panelClass} p-4`}>
          <p className="text-xs text-coffee/60 dark:text-cream/60">
            Total Discounts
          </p>

          <h3 className="mt-2 text-xl font-bold">
            {displayCurrency(totalDiscounts)}
          </h3>
        </div>

      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[["stock_in", "Estimated Incoming Stock"], ["usage", "Estimated Ingredient Usage"], ["spoilage", "Estimated Spoilage"]].map(([type, label]) => (
          <SummaryCard key={type} title={label} amount={displayCurrency(estimatedValue(type))}
            icon={<ShoppingBag size={21} />} description="Filtered records at current ingredient prices" positive={null} />
        ))}
      </div>

      {/* Filters */}
      <section className={`${panelClass} p-5`}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <Filter
              size={19}
              className="text-caramel"
            />

            <h2 className="font-semibold">
              Filter Transactions
            </h2>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-1 text-sm font-medium text-caramel hover:underline"
            >
              <X size={15} />
              Clear filters
            </button>
          )}

        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

          {/* Search */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">
              Search
            </label>

            <div className="relative">

              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-coffee/40 dark:text-cream/40"
              />

              <input
                type="text"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search transactions..."
                aria-label="Search transactions"
                className={`${inputClass} pl-10`}
              />

            </div>
          </div>

          {/* Month filter */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">
              Reporting Month
            </label>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) =>
                changeMonth(e.target.value)
              }
              aria-label="Reporting month"
              className={inputClass}
            />
          </div>

          {/* Branch filter */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">
              Branch
            </label>

            <select
              value={branchFilter}
              onChange={(e) =>
                setBranchFilter(e.target.value)
              }
              aria-label="Filter by branch"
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

          {/* Payment method filter */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">
              Payment Method
            </label>

            <select
              value={methodFilter}
              onChange={(e) =>
                setMethodFilter(e.target.value)
              }
              aria-label="Filter by payment method"
              className={inputClass}
            >
              <option value="all">
                All Payment Methods
              </option>

              {paymentMethods.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          {/* Specific date filter */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">
              Specific Date
            </label>

            <div className="relative">

              <CalendarDays
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-coffee/40 dark:text-cream/40"
              />

              <input
                type="date"
                value={dateFilter}
                min={`${monthFilter}-01`}
                max={`${monthFilter}-${new Date(
                  Date.UTC(
                    Number(monthFilter.split("-")[0]),
                    Number(monthFilter.split("-")[1]),
                    0
                  )
                ).getUTCDate()}`}
                onChange={(e) => {
                  const value = e.target.value;

                  if (
                    !value ||
                    value.startsWith(`${monthFilter}-`)
                  ) {
                    setDateFilter(value);
                  }
                }}
                aria-label="Filter by specific date"
                className={`${inputClass} pl-10`}
              />

            </div>
          </div>

          {/* Record type */}
          <div>
            <label className="mb-2 block text-xs font-medium text-coffee/60 dark:text-cream/60">Record Type</label>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setMethodFilter("all"); }} aria-label="Record type" className={inputClass}>
              <option value="all">All Records</option>
              <option value="sale">Paid Sales</option>
              {Object.entries(movementLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>

        </div>

      </section>

      {/* Transaction table */}
      <section className={`${panelClass} overflow-hidden`}>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-beige/60 p-5 dark:border-coffee">

          <div>
            <h2 className="font-semibold">
              Transaction History
            </h2>

            <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
              {monthLabel} · Philippine Time
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-coffee/50 dark:text-cream/50">

            <ArrowUpDown size={15} />

            Newest first

          </div>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[850px] text-left text-sm">

            <thead className="bg-cream/60 text-xs uppercase tracking-wider text-coffee/60 dark:bg-espresso/50 dark:text-cream/60">

              <tr>
                <th className="px-5 py-4 font-semibold">
                  Transaction
                </th>

                <th className="px-5 py-4 font-semibold">
                  Date
                </th>

                <th className="px-5 py-4 font-semibold">
                  Branch
                </th>

                <th className="px-5 py-4 font-semibold">
                  Category
                </th>

                <th className="px-5 py-4 font-semibold">
                  Method
                </th>

                <th className="px-5 py-4 text-right font-semibold">
                  Amount
                </th>

                <th className="px-5 py-4 text-center font-semibold">
                  Type
                </th>
              </tr>

            </thead>

            <tbody className="divide-y divide-beige/50 dark:divide-coffee">

              {isLoading ? (

                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-16 text-center"
                  >
                    <div className="flex flex-col items-center gap-3">

                      <RefreshCw
                        size={26}
                        className="animate-spin text-caramel"
                      />

                      <p className="text-sm text-coffee/60 dark:text-cream/60">
                        Loading financial records...
                      </p>

                    </div>
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-16 text-center"
                  >
                    <AlertCircle
                      size={26}
                      className="mx-auto mb-3 text-rose-500"
                    />

                    <p className="font-semibold">
                      Financial records unavailable
                    </p>

                    <p className="mt-2 text-sm text-stone-400">
                      Please refresh and try again.
                    </p>
                  </td>
                </tr>

              ) : filteredTransactions.length > 0 ? (

                filteredTransactions.map((transaction) => (

                  <tr
                    key={transaction.id}
                    className="transition hover:bg-cream/30 dark:hover:bg-espresso/30"
                  >

                    {/* Transaction reference */}
                    <td className="px-5 py-4">

                      <p className="font-semibold">
                        {transaction.reference}
                      </p>

                      <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
                        {transaction.description}
                      </p>

                    </td>

                    {/* Date and time */}
                    <td className="whitespace-nowrap px-5 py-4 text-coffee/70 dark:text-cream/70">

                      <p>
                        {formatDate(transaction.date)}
                      </p>

                      <p className="mt-1 text-xs text-stone-400">
                        {formatTime(transaction.date)}
                      </p>

                    </td>

                    {/* Branch */}
                    <td className="whitespace-nowrap px-5 py-4">
                      {transaction.branch}
                    </td>

                    {/* Category */}
                    <td className="px-5 py-4">

                      <span className="rounded-lg bg-beige/40 px-2.5 py-1 text-xs font-medium text-coffee dark:bg-coffee dark:text-cream">
                        {transaction.category}
                      </span>

                    </td>

                    {/* Payment method */}
                    <td className="px-5 py-4 text-coffee/70 dark:text-cream/70">
                      {transaction.method}
                    </td>

                    {/* Amount */}
                    <td className={`whitespace-nowrap px-5 py-4 text-right font-semibold ${transaction.recordType === "sale" ? "text-green-700 dark:text-green-400" : "text-caramel"}`}>

                      {transaction.recordType === "sale" ? "+" : ""}{currency(transaction.amount)}

                      {transaction.discount > 0 && (
                        <p className="mt-1 text-xs font-normal text-stone-400">
                          Discount: {currency(transaction.discount)}
                        </p>
                      )}

                    </td>

                    {/* Transaction type */}
                    <td className="px-5 py-4 text-center">

                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${transaction.recordType === "sale" ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400" : "bg-beige/40 text-coffee dark:bg-white/10 dark:text-cream"}`}>

                        {transaction.recordType === "sale" && <ArrowDownLeft size={13} />}
                        {transaction.type}

                      </span>

                    </td>

                  </tr>

                ))

              ) : (

                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-16 text-center"
                  >

                    <div className="mx-auto flex max-w-sm flex-col items-center">

                      <div className="mb-3 rounded-full bg-cream p-4 text-caramel dark:bg-coffee">

                        <ShoppingBag size={25} />

                      </div>

                      <p className="font-semibold">
                        No transactions found
                      </p>

                      <p className="mt-1 text-sm text-coffee/50 dark:text-cream/50">
                        No available records match your
                        selected month or filters.
                      </p>

                    </div>

                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

        {/* Table footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-beige/60 px-5 py-4 text-xs text-coffee/50 dark:border-coffee dark:text-cream/50">

          <span>
            Showing {displayCount(filteredTransactions.length)}
            {" "}of {displayCount(transactions.length)} records
          </span>

          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            Sales total: {displayCurrency(totalIncome)}
          </span>

        </div>

      </section>

      {/* Financial data notice */}
      <div className="flex items-start gap-3 rounded-xl border border-beige/60 bg-cream/40 p-4 dark:border-coffee dark:bg-coffee/20">

        <AlertCircle
          size={18}
          className="shrink-0 text-caramel"
        />

        <div className="text-xs leading-relaxed text-coffee/60 dark:text-cream/60">

          <p className="font-semibold">
            Financial Record Information
          </p>

          <p className="mt-1">
            Sales are retrieved from completed and paid
            POS orders. Dates are based on order creation
            time in the Philippine timezone.
            Inventory dates use stock movement creation time. Inventory amounts are estimates at current ingredient prices, not cash payments. Transfers and adjustments are not expenses. Zero means no matching recorded value, not proof of no purchases. Actual expenses and net totals remain unavailable.
          </p>

        </div>

      </div>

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
  description,
  positive,
}) {
  return (
    <div className={`${panelClass} p-5`}>

      <div className="flex items-start justify-between gap-3">

        <div>

          <p className="text-sm text-coffee/60 dark:text-cream/60">
            {title}
          </p>

          <h3 className="mt-3 text-2xl font-bold tracking-tight">
            {amount}
          </h3>

        </div>

        <div
          className={`rounded-xl p-3 ${
            positive === null
              ? "bg-beige/40 text-coffee dark:bg-white/10 dark:text-cream"
              : positive
                ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"
                : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400"
          }`}
        >
          {icon}
        </div>

      </div>

      <p className="mt-3 text-xs text-coffee/50 dark:text-cream/50">
        {description}
      </p>

    </div>
  );
}

export default Transactions;
