
import { useMemo, useState, useEffect } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarDays,
  Building2,
  FileText,
  ReceiptText,
  RefreshCw,
  AlertCircle,
  CircleDollarSign,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  getBranches,
  getAnnualFinancialSummary,
  calculateFinancialSummary,
} from "../services/financialService";

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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

const getPhilippineDate = (value = new Date()) =>
  new Date(
    new Date(value).getTime() + 8 * 60 * 60 * 1000
  );

const getOrderMonth = (value) =>
  getPhilippineDate(value).getUTCMonth() + 1;

const getCurrentYear = () =>
  getPhilippineDate().getUTCFullYear();


function Reports() {
  const currentYear = getCurrentYear();

  const [selectedMonth, setSelectedMonth] = useState("all");

  const [selectedYear, setSelectedYear] = useState(
    String(currentYear)
  );

  const [selectedBranch, setSelectedBranch] = useState("all");

  const [branches, setBranches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [movements, setMovements] = useState(null);
  const [inventoryError, setInventoryError] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");

  const requestKey = `${selectedYear}-${refreshKey}`;

  const isLoading =
    loading || loadedKey !== requestKey;

  const yearOptions = Array.from(
    { length: 6 },
    (_, index) => currentYear - index
  );

  // Retrieve actual annual financial records.
  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      setError("");
      setInventoryError("");

      try {
        const year = Number(selectedYear);

        const [branchData, financialData] = await Promise.all([
          getBranches(),
          getAnnualFinancialSummary({ year, branchId: "all" }),
        ]);

        if (!active) return;

        setBranches(branchData);
        setOrders(financialData.orders ?? []);
        setMovements(financialData.inventoryMovements ?? null);
        setInventoryError(financialData.inventoryError || "");

      } catch (err) {
        if (!active) return;

        console.error(
          "Failed to load financial reports:",
          err
        );

        setError(
          err.message ||
          "Unable to load financial reports."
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

    loadReports();

    return () => {
      active = false;
    };

  }, [selectedYear, refreshKey, requestKey]);

  // Filter annual orders by selected branch.
  const branchOrders = useMemo(() => {
    return orders.filter(
      (order) =>
        selectedBranch === "all" ||
        order.branch_id === selectedBranch
    );
  }, [orders, selectedBranch]);

  // Filter report records by month.
  const reportOrders = useMemo(() => {
    return branchOrders.filter(
      (order) =>
        selectedMonth === "all" ||
        getOrderMonth(order.created_at) ===
          Number(selectedMonth)
    );
  }, [branchOrders, selectedMonth]);

  // Filter inventory records.
  const branchMovements = useMemo(() => movements?.filter(
    (item) => selectedBranch === "all" || item.branch_id === selectedBranch
  ) ?? null, [movements, selectedBranch]);

  const matchesMonth = (item, month) => month === "all" ||
    getOrderMonth(item.created_at) === Number(month);

  const summary = useMemo(() => calculateFinancialSummary(
    reportOrders, branchMovements?.filter(item => matchesMonth(item, selectedMonth)) ?? null
  ), [reportOrders, branchMovements, selectedMonth]);

  const annualSummary = useMemo(() => calculateFinancialSummary(
    branchOrders, branchMovements
  ), [branchOrders, branchMovements]);

  // Monthly chart and table.
  const chartData = useMemo(() => months.map((month, index) => {
    const totals = calculateFinancialSummary(
      branchOrders.filter(item => getOrderMonth(item.created_at) === index + 1),
      branchMovements?.filter(item => getOrderMonth(item.created_at) === index + 1) ?? null
    );
    return { month: month.slice(0, 3), revenue: totals.totalRevenue,
      orders: totals.totalOrders, ...totals };
  }), [branchOrders, branchMovements]);

  // Compare all active branches.
  const branchComparison = useMemo(() => branches.map(branch => ({
    id: branch.id, name: branch.name,
    ...calculateFinancialSummary(
      orders.filter(item => item.branch_id === branch.id && matchesMonth(item, selectedMonth)),
      movements?.filter(item => item.branch_id === branch.id && matchesMonth(item, selectedMonth)) ?? null
    )
  })), [branches, orders, movements, selectedMonth]);

  const comparisonRevenue =
    branchComparison.reduce(
      (sum, branch) =>
        sum + branch.totalRevenue,
      0
    );

  const branchLabel =
    selectedBranch === "all"
      ? "All Branches"
      : branches.find(
          (branch) =>
            branch.id === selectedBranch
        )?.name || "Selected Branch";

  const periodLabel =
    selectedMonth === "all"
      ? `Full Year ${selectedYear}`
      : `${months[Number(selectedMonth) - 1]} ${selectedYear}`;

  const displayCurrency = (amount) => {
    if (isLoading) return "Loading...";
    if (error || amount == null) return "N/A";

    return currency(amount);
  };

  const displayCount = (amount) => {
    if (isLoading) return "—";
    if (error) return "N/A";

    return amount;
  };

  return (
    <div className="space-y-8">

      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

        <div>
          <p className="mb-2 text-sm font-semibold tracking-widest text-caramel">
            BUSINESS PERFORMANCE
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Financial Reports
          </h1>

          <p className="mt-2 text-sm text-coffee/60 dark:text-cream/60">
            Review financial performance and compare
            branch results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <div className="flex items-center gap-2 rounded-xl border border-beige/70 bg-white px-4 py-3 text-sm dark:border-coffee dark:bg-coffee/30">

            <FileText
              size={18}
              className="text-caramel"
            />

            Financial Overview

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
              Unable to load financial reports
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
      {/* Report filters */}
      <section className={`${panelClass} p-5`}>

        <div className="mb-5 flex items-center gap-2">

          <CalendarDays
            size={19}
            className="text-caramel"
          />

          <h2 className="font-semibold">
            Report Filters
          </h2>

        </div>

        <div className="grid gap-4 sm:grid-cols-3">

          {/* Month */}
          <div>
            <label
              htmlFor="report-month"
              className="mb-2 block text-xs font-semibold text-coffee/60 dark:text-cream/60"
            >
              MONTH
            </label>

            <select
              id="report-month"
              value={selectedMonth}
              onChange={(e) =>
                setSelectedMonth(e.target.value)
              }
              className={inputClass}
            >

              <option value="all">
                All Months
              </option>

              {months.map((month, index) => (
                <option
                  key={month}
                  value={index + 1}
                >
                  {month}
                </option>
              ))}

            </select>
          </div>

          {/* Year */}
          <div>
            <label
              htmlFor="report-year"
              className="mb-2 block text-xs font-semibold text-coffee/60 dark:text-cream/60"
            >
              YEAR
            </label>

            <select
              id="report-year"
              value={selectedYear}
              onChange={(e) =>
                setSelectedYear(e.target.value)
              }
              className={inputClass}
            >

              {yearOptions.map((year) => (
                <option
                  key={year}
                  value={year}
                >
                  {year}
                </option>
              ))}

            </select>
          </div>

          {/* Branch */}
          <div>
            <label
              htmlFor="report-branch"
              className="mb-2 block text-xs font-semibold text-coffee/60 dark:text-cream/60"
            >
              BRANCH
            </label>

            <select
              id="report-branch"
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

        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-beige/50 pt-4 dark:border-coffee">

          <p className="text-xs text-coffee/60 dark:text-cream/60">
            Reporting period:{" "}
            <span className="font-semibold text-caramel">
              {periodLabel}
            </span>
          </p>

          <p className="text-xs text-coffee/60 dark:text-cream/60">
            {branchLabel}
          </p>

        </div>

      </section>

      {/* Main summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <SummaryCard
          title="Total Revenue"
          amount={displayCurrency(summary.totalRevenue)}
          description="Completed and paid orders"
          icon={<TrendingUp size={21} />}
          color="green"
        />

        <SummaryCard
          title="Total Expenses"
          amount="N/A"
          description="Expense records unavailable"
          icon={<TrendingDown size={21} />}
          color="red"
        />

        <SummaryCard
          title="Net Profit"
          amount="N/A"
          description="Requires verified expenses"
          icon={<Wallet size={21} />}
          color="caramel"
        />

        <SummaryCard
          title="Profit Margin"
          amount="N/A"
          description="Requires verified profit"
          icon={<BarChart3 size={21} />}
          color="blue"
        />

      </div>

      {/* Additional sales metrics */}
      <div className="grid gap-4 sm:grid-cols-3">

        <SummaryCard
          title="Paid Orders"
          amount={displayCount(summary.totalOrders)}
          description="Recorded paid transactions"
          icon={<ReceiptText size={21} />}
          color="blue"
        />

        <SummaryCard
          title="Average Order Value"
          amount={displayCurrency(
            summary.averageOrderValue
          )}
          description="Revenue per paid order"
          icon={<CircleDollarSign size={21} />}
          color="caramel"
        />

        <SummaryCard
          title="Total Discounts"
          amount={displayCurrency(
            summary.totalDiscounts
          )}
          description="Discounts on paid orders"
          icon={<Wallet size={21} />}
          color="green"
        />

      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Estimated Incoming Stock" amount={displayCurrency(summary.estimatedInventoryPurchases)} description="Based on current ingredient prices" icon={<CircleDollarSign size={21} />} color="blue" />
        <SummaryCard title="Estimated Usage" amount={displayCurrency(summary.estimatedIngredientUsage)} description="Based on current ingredient prices" icon={<CircleDollarSign size={21} />} color="caramel" />
        <SummaryCard title="Estimated Spoilage" amount={displayCurrency(summary.estimatedSpoilageLoss)} description="Based on current ingredient prices" icon={<CircleDollarSign size={21} />} color="red" />
      </div>

      {/* Annual chart */}
      <section className={`${panelClass} p-5 sm:p-6`}>

        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">

          <div>
            <h2 className="font-semibold">
              Annual Financial Overview
            </h2>

            <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
              Monthly sales and estimated inventory values for {selectedYear}
              {" · "}
              {branchLabel}
            </p>
          </div>

          <div className="rounded-lg bg-cream px-3 py-2 text-xs font-medium text-coffee dark:bg-espresso dark:text-cream">
            Philippine Time
          </div>

        </div>

        {isLoading ? (

          <div className="flex h-[320px] flex-col items-center justify-center gap-3">

            <RefreshCw
              size={28}
              className="animate-spin text-caramel"
            />

            <p className="text-sm text-stone-400">
              Loading revenue chart...
            </p>

          </div>

        ) : error ? (

          <div className="flex h-[320px] flex-col items-center justify-center gap-3">

            <AlertCircle
              size={28}
              className="text-rose-500"
            />

            <p className="text-sm text-stone-400">
              Revenue chart unavailable.
            </p>

          </div>

        ) : (

          <div className="h-[320px] w-full">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <BarChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 10,
                  left: 5,
                  bottom: 0,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#DCC8AA"
                  strokeOpacity={0.5}
                />

                <XAxis
                  dataKey="month"
                  tick={{
                    fill: "currentColor",
                    fontSize: 12,
                  }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  width={75}
                  tickFormatter={(value) =>
                    `₱${Number(value).toLocaleString("en-PH", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    })}`
                  }
                  tick={{
                    fill: "currentColor",
                    fontSize: 11,
                  }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  formatter={(value, name) => [value == null ? "N/A" : currency(value), name]}
                  cursor={{
                    fill: "#9A6036",
                    opacity: 0.08,
                  }}
                  contentStyle={{
                    backgroundColor: "#FFFAF0",
                    borderRadius: "12px",
                    border: "1px solid #EBD6B1",
                    color: "#35190D",
                  }}
                  labelStyle={{
                    color: "#35190D",
                    fontWeight: "bold",
                  }}
                />

                <Legend />

                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#9A6036"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={55}
                />

                <Bar dataKey="estimatedInventoryPurchases" name="Estimated Incoming Stock" fill="#3b82f6" radius={[5, 5, 0, 0]} maxBarSize={35} />
                <Bar dataKey="estimatedIngredientUsage" name="Estimated Usage" fill="#f59e0b" radius={[5, 5, 0, 0]} maxBarSize={35} />
                <Bar dataKey="estimatedSpoilageLoss" name="Estimated Spoilage" fill="#ef4444" radius={[5, 5, 0, 0]} maxBarSize={35} />
              </BarChart>

            </ResponsiveContainer>

          </div>

        )}

        {!isLoading && !error && branchOrders.length === 0 && (
          <p className="mt-3 text-center text-xs text-stone-400">
            No completed and paid orders were found
            for this year and branch.
          </p>
        )}

        <p className="mt-4 text-xs text-coffee/50 dark:text-cream/50">
          The annual chart displays all twelve months
          regardless of the selected month.
          Inventory bars show estimates, not verified expenses. Missing estimates are omitted.
        </p>

      </section>

      {/* Monthly breakdown */}
      <section className={`${panelClass} overflow-hidden`}>

        <div className="flex items-center gap-3 border-b border-beige/60 p-5 dark:border-coffee">

          <CalendarDays
            size={20}
            className="text-caramel"
          />

          <div>
            <h2 className="font-semibold">
              Monthly Financial Breakdown
            </h2>

            <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
              {selectedYear} · {branchLabel}
            </p>
          </div>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1050px] text-left text-sm">

            <thead className="bg-cream/60 text-xs uppercase tracking-wider text-coffee/60 dark:bg-espresso/50 dark:text-cream/60">

              <tr>
                <th className="px-5 py-4 font-semibold">
                  Month
                </th>

                <th className="px-5 py-4 text-right font-semibold">
                  Paid Orders
                </th>

                <th className="px-5 py-4 text-right font-semibold">
                  Revenue
                </th>

                <th className="px-5 py-4 text-right font-semibold">Estimated Incoming Stock</th>
                <th className="px-5 py-4 text-right font-semibold">Estimated Usage</th>
                <th className="px-5 py-4 text-right font-semibold">Estimated Spoilage</th>
                <th className="px-5 py-4 text-right font-semibold">
                  Actual Expenses
                </th>

                <th className="px-5 py-4 text-right font-semibold">
                  Net Profit
                </th>
              </tr>

            </thead>

            <tbody className="divide-y divide-beige/50 dark:divide-coffee">

              {chartData.map((item, index) => (

                <tr
                  key={item.month}
                  className={`transition hover:bg-cream/30 dark:hover:bg-espresso/30 ${
                    Number(selectedMonth) === index + 1
                      ? "bg-cream/50 dark:bg-espresso/40"
                      : ""
                  }`}
                >

                  <td className="px-5 py-4 font-medium">
                    {months[index]}
                  </td>

                  <td className="px-5 py-4 text-right">
                    {displayCount(item.orders)}
                  </td>

                  <td className="px-5 py-4 text-right font-semibold text-green-700 dark:text-green-400">
                    {displayCurrency(item.revenue)}
                  </td>

                  <td className="px-5 py-4 text-right">{displayCurrency(item.estimatedInventoryPurchases)}</td>
                  <td className="px-5 py-4 text-right">{displayCurrency(item.estimatedIngredientUsage)}</td>
                  <td className="px-5 py-4 text-right">{displayCurrency(item.estimatedSpoilageLoss)}</td>
                  <td className="px-5 py-4 text-right text-stone-400">
                    N/A
                  </td>

                  <td className="px-5 py-4 text-right text-stone-400">
                    N/A
                  </td>

                </tr>

              ))}

            </tbody>

            <tfoot className="border-t border-beige/70 bg-cream/50 dark:border-coffee dark:bg-espresso/50">

              <tr>

                <td className="px-5 py-4 font-bold">
                  Annual Total
                </td>

                <td className="px-5 py-4 text-right font-bold">
                  {displayCount(branchOrders.length)}
                </td>

                <td className="px-5 py-4 text-right font-bold text-green-700 dark:text-green-400">
                  {displayCurrency(
                    chartData.reduce(
                      (sum, item) =>
                        sum + item.revenue,
                      0
                    )
                  )}
                </td>

                <td className="px-5 py-4 text-right font-bold">{displayCurrency(annualSummary.estimatedInventoryPurchases)}</td>
                <td className="px-5 py-4 text-right font-bold">{displayCurrency(annualSummary.estimatedIngredientUsage)}</td>
                <td className="px-5 py-4 text-right font-bold">{displayCurrency(annualSummary.estimatedSpoilageLoss)}</td>
                <td className="px-5 py-4 text-right text-stone-400">
                  N/A
                </td>

                <td className="px-5 py-4 text-right text-stone-400">
                  N/A
                </td>

              </tr>

            </tfoot>

          </table>

        </div>

      </section>

      {/* Branch comparison */}
      <section className={`${panelClass} p-5 sm:p-6`}>

        <div className="mb-6 flex items-center gap-2">

          <Building2
            size={20}
            className="text-caramel"
          />

          <div>
            <h2 className="font-semibold">
              Branch Comparison
            </h2>

            <p className="mt-1 text-xs text-coffee/50 dark:text-cream/50">
              All active branches · {periodLabel}
            </p>
          </div>

        </div>

        {isLoading ? (

          <div className="py-12 text-center text-sm text-stone-400">
            Loading branch performance...
          </div>

        ) : error ? (

          <div className="py-12 text-center text-sm text-stone-400">
            Branch performance unavailable.
          </div>

        ) : branchComparison.length === 0 ? (

          <div className="py-12 text-center text-sm text-stone-400">
            No active branches found.
          </div>

        ) : (

          <div className="grid gap-4 md:grid-cols-2">

            {branchComparison.map((branch) => {
              const share =
                comparisonRevenue > 0
                  ? (
                      branch.totalRevenue /
                      comparisonRevenue
                    ) * 100
                  : 0;

              return (
                <div
                  key={branch.id}
                  className="rounded-xl border border-beige/70 bg-ivory p-5 dark:border-coffee dark:bg-espresso/50"
                >

                  <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-beige/40 p-3 dark:bg-coffee">

                      <Building2
                        size={20}
                        className="text-caramel"
                      />

                    </div>

                    <div>
                      <h3 className="font-semibold">
                        {branch.name}
                      </h3>

                      <p className="mt-1 text-xs text-stone-400">
                        {periodLabel}
                      </p>
                    </div>

                  </div>

                  <div className="mt-5">

                    <p className="text-xs text-coffee/60 dark:text-cream/60">
                      Total Revenue
                    </p>

                    <h3 className="mt-2 text-2xl font-bold text-green-700 dark:text-green-400">
                      {currency(branch.totalRevenue)}
                    </h3>

                  </div>

                  {/* Revenue share */}
                  <div className="mt-4">

                    <div className="mb-2 flex justify-between text-xs text-stone-400">

                      <span>
                        Revenue Share
                      </span>

                      <span>
                        {share.toFixed(1)}%
                      </span>

                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-beige/50 dark:bg-coffee">

                      <div
                        className="h-full rounded-full bg-caramel transition-all duration-500"
                        style={{
                          width: `${share}%`,
                        }}
                      />

                    </div>

                  </div>

                  <div className="mt-5 space-y-4">

                    <BranchMetric
                      label="Paid Orders"
                      amount={branch.totalOrders}
                    />

                    <BranchMetric
                      label="Average Order Value"
                      amount={currency(
                        branch.averageOrderValue
                      )}
                    />

                    <BranchMetric
                      label="Discounts"
                      amount={currency(
                        branch.totalDiscounts
                      )}
                    />

                    <BranchMetric label="Estimated Incoming Stock" amount={displayCurrency(branch.estimatedInventoryPurchases)} />
                    <BranchMetric label="Estimated Usage" amount={displayCurrency(branch.estimatedIngredientUsage)} />
                    <BranchMetric label="Estimated Spoilage" amount={displayCurrency(branch.estimatedSpoilageLoss)} />
                    <BranchMetric
                      label="Actual Expenses"
                      amount="N/A"
                    />

                    <div className="border-t border-beige/70 pt-4 dark:border-coffee">

                      <BranchMetric
                        label="Net Profit"
                        amount="N/A"
                        strong
                      />

                    </div>

                    <BranchMetric
                      label="Profit Margin"
                      amount="N/A"
                    />

                  </div>

                </div>
              );
            })}

          </div>

        )}

        <p className="mt-4 text-xs text-stone-400">
          Branch comparison includes all active branches
          regardless of the selected branch filter.
        </p>

      </section>

      {/* Financial report notice */}
      <div className="rounded-xl border border-beige/70 bg-cream/50 p-4 text-xs text-coffee/60 dark:border-coffee dark:bg-coffee/20 dark:text-cream/60">

        <div className="flex items-start gap-3">

          <FileText
            size={18}
            className="mt-0.5 shrink-0 text-caramel"
          />

          <div>
            <p className="font-semibold">
              Financial Report Information
            </p>

            <p className="mt-2 leading-relaxed">
              Revenue is calculated from completed and
              paid POS orders retrieved from Supabase.
              Reporting dates are based on order creation
              time in the Philippine timezone.
            </p>

            <p className="mt-2 leading-relaxed">
              Expenses, net profit, and profit margin
              remain unavailable until verified expense
              records are integrated. Missing expenses
              are not treated as zero. Inventory values use current ingredient prices, not historical purchase costs. Zero estimates mean no matching movements were retrieved. Usage may include unpaid orders and is not verified cost of sales. Transfers are excluded from purchase estimates.
            </p>
          </div>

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
  description,
  icon,
  color,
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

      <p className="mt-3 text-xs text-coffee/50 dark:text-cream/50">
        {description}
      </p>

    </div>
  );
}

function BranchMetric({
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

export default Reports;
