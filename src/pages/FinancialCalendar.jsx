
import { useState, useEffect, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ShoppingCart,
  Package,
  TrendingUp,
  Clock,
  ReceiptText,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  getBranches,
  getMonthlyFinancialSummary,
  calculateFinancialSummary,
  calculateInventorySummary,
} from "../services/financialService";

const weekdays = [
  "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
];

const panelClass =
  "rounded-2xl border border-beige/70 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#2A1D17]";

const buttonClass =
  "rounded-lg border border-beige px-3 py-2 text-xs font-semibold text-coffee transition hover:bg-cream dark:border-white/10 dark:text-cream dark:hover:bg-white/5";

const formatCurrency = (amount) =>
  amount == null ? "N/A" : new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);

// Philippine dates
const getPhilippineToday = () => {
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000);

  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    )
  );
};

const getOrderDateKey = (value) =>
  new Date(
    new Date(value).getTime() + 8 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

const getDateKey = (date) =>
  date.toISOString().slice(0, 10);

const formatTime = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

function FinancialCalendar() {
  const today = getPhilippineToday();

  const [currentMonth, setCurrentMonth] = useState(
    () =>
      new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          1
        )
      )
  );

  const [selectedDate, setSelectedDate] = useState(
    () => getPhilippineToday()
  );

  const [selectedBranch, setSelectedBranch] = useState("all");

  const [branches, setBranches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [movements, setMovements] = useState(null);
  const [inventoryError, setInventoryError] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const year = currentMonth.getUTCFullYear();
  const month = currentMonth.getUTCMonth();

  const requestKey = `${year}-${month}-${selectedBranch}-${refreshKey}`;
  const busy = loading || loadedKey !== requestKey;

  // Load records
  useEffect(() => {
    let active = true;

    async function loadFinancialRecords() {
      setLoading(true);
      setError("");
      setInventoryError(null);
      setMovements(null);

      try {
        const [branchData, financialData] = await Promise.all([
          getBranches(),
          getMonthlyFinancialSummary({
            year,
            month: month + 1,
            branchId: selectedBranch,
          }),
        ]);

        if (!active) return;

        setBranches(branchData);
        setOrders(financialData.orders ?? []);
        setMovements(financialData.inventoryMovements ?? null);
        setInventoryError(financialData.inventoryError ?? null);

      } catch (err) {
        if (!active) return;

        console.error(
          "Failed to load calendar records:",
          err
        );

        setError(
          err.message || "Unable to load financial records."
        );

        setOrders([]);

      } finally {
        if (active) {
          setLoadedKey(requestKey);
          setLoading(false);
        }
      }
    }

    loadFinancialRecords();

    return () => {
      active = false;
    };

  }, [year, month, selectedBranch, refreshKey, requestKey]);

  // Branch options
  const branchOptions = [
    { value: "all", label: "All Branches" },
    ...branches.map((branch) => ({
      value: branch.id,
      label: branch.name,
    })),
  ];

  const branchNames = useMemo(
    () =>
      Object.fromEntries(
        branches.map((branch) => [
          branch.id,
          branch.name,
        ])
      ),
    [branches]
  );

  const branchLabel =
    branchOptions.find(
      (branch) => branch.value === selectedBranch
    )?.label || "Selected Branch";

  // Monthly summary
  const monthlySummary = useMemo(
    () => calculateFinancialSummary(orders, movements),
    [orders, movements]
  );

  // Group daily records
  const dailyRecords = useMemo(() => {
    const records = {};

    orders.forEach((order) => {
      const dateKey = getOrderDateKey(order.created_at);

      if (!records[dateKey]) {
        records[dateKey] = {
          revenue: 0,
          count: 0,
          orders: [],
          movements: [],
        };
      }

      records[dateKey].revenue += Number(
        order.total || 0
      );

      records[dateKey].count += 1;

      records[dateKey].orders.push(order);
    });

    (movements ?? []).forEach((item) => {
      const key = getOrderDateKey(item.created_at);
      records[key] ??= { revenue: 0, count: 0, orders: [], movements: [] };
      records[key].movements.push(item);
    });
    Object.values(records).forEach((record) => {
      record.inventory = calculateInventorySummary(record.movements);
    });
    return records;
  }, [orders, movements]);

  const selectedDayRecords =
    dailyRecords[getDateKey(selectedDate)] || {
      revenue: 0,
      count: 0,
      orders: [],
      movements: [],
    };

  const dailyInventory = movements === null ? null : calculateInventorySummary(selectedDayRecords.movements);

  // Calendar grid
  const firstDay = new Date(
    Date.UTC(year, month, 1)
  ).getUTCDay();

  const startingOffset = (firstDay + 6) % 7;

  const calendarDays = Array.from(
    { length: 42 },
    (_, index) => {
      const date = new Date(
        Date.UTC(
          year,
          month,
          index - startingOffset + 1
        )
      );

      return {
        day: date.getUTCDate(),
        date,
        current: date.getUTCMonth() === month,
      };
    }
  );

  const isSameDate = (first, second) =>
    getDateKey(first) === getDateKey(second);

  const isToday = (date) =>
    isSameDate(date, today);

  const isSelected = (date) =>
    isSameDate(date, selectedDate);

  const changeMonth = (amount) => {
    const nextMonth = new Date(
      Date.UTC(year, month + amount, 1)
    );

    setCurrentMonth(nextMonth);
    setSelectedDate(nextMonth);
  };

  const goToToday = () => {
    const currentDate = getPhilippineToday();

    setCurrentMonth(
      new Date(
        Date.UTC(
          currentDate.getUTCFullYear(),
          currentDate.getUTCMonth(),
          1
        )
      )
    );

    setSelectedDate(currentDate);
  };

  const selectCalendarDate = (item) => {
    setSelectedDate(item.date);

    if (!item.current) {
      setCurrentMonth(
        new Date(
          Date.UTC(
            item.date.getUTCFullYear(),
            item.date.getUTCMonth(),
            1
          )
        )
      );
    }
  };

  const monthLabel = currentMonth.toLocaleDateString(
    "en-US",
    {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }
  );

  const selectedDateLabel =
    selectedDate.toLocaleDateString("en-US", {
      timeZone: "UTC",
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  const displayCurrency = (amount) => {
    if (busy) return "Loading...";
    if (error) return "N/A";

    return formatCurrency(amount);
  };

  const summaryCards = [
    {
      title: "Monthly Sales",
      value: displayCurrency(monthlySummary.totalRevenue),
      icon: TrendingUp,
      background: "bg-emerald-50 dark:bg-emerald-500/10",
      color: "text-emerald-600 dark:text-emerald-400",
      description: "Completed and paid orders",
    },
    {
      title: "Estimated Inventory Purchases",
      value: displayCurrency(monthlySummary.estimatedInventoryPurchases),
      icon: ShoppingCart,
      background: "bg-rose-50 dark:bg-rose-500/10",
      color: "text-rose-600 dark:text-rose-400",
      description: "Restocking at current ingredient prices",
    },
    {
      title: "Paid Orders",
      value: busy
        ? "Loading..."
        : error
          ? "N/A"
          : monthlySummary.totalOrders,
      icon: ReceiptText,
      background: "bg-blue-50 dark:bg-blue-500/10",
      color: "text-blue-600 dark:text-blue-400",
      description: "Recorded sales activities",
    },
    {
      title: "Estimated Inventory Usage",
      value: displayCurrency(monthlySummary.estimatedIngredientUsage),
      icon: Package,
      background: "bg-amber-50 dark:bg-amber-500/10",
      color: "text-amber-600 dark:text-amber-400",
      description: "Recorded ingredient consumption",
    },
    {
      title: "Estimated Spoilage Losses",
      value: displayCurrency(monthlySummary.estimatedSpoilageLoss),
      icon: AlertCircle,
      background: "bg-rose-50 dark:bg-rose-500/10",
      color: "text-rose-600 dark:text-rose-400",
      description: "Recorded inventory losses",
    },
  ];

  return (
    <div className="space-y-7">

      {/* Page header */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">

        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-caramel" />

            <p className="text-xs font-bold tracking-[2px] text-caramel">
              J. CRESCENT CAFE & EATERY
            </p>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-espresso dark:text-cream">
            Financial Calendar
          </h1>

          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
            Monitor daily sales and inventory costs.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">

          <select
            value={selectedBranch}
            onChange={(e) =>
              setSelectedBranch(e.target.value)
            }
            className="rounded-xl border border-beige bg-white px-4 py-3 text-sm font-medium text-espresso outline-none dark:border-white/10 dark:bg-[#2A1D17] dark:text-cream"
          >
            {branchOptions.map((branch) => (
              <option
                key={branch.value}
                value={branch.value}
              >
                {branch.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setRefreshKey((prev) => prev + 1)
            }
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-coffee px-4 py-3 text-sm font-semibold text-white transition hover:bg-espresso disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={busy ? "animate-spin" : ""}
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

      {!busy && !error && inventoryError && (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Inventory records unavailable: {inventoryError}. Sales remain available.
        </p>
      )}
      <p className="text-xs text-stone-500 dark:text-stone-400">
        Inventory costs use current ingredient prices. Purchases, usage and spoilage are separate estimates and must not be added together as total expenses. Zero means no matching recorded value. Sales use order creation dates; inventory uses movement dates.
      </p>
      {/* Monthly summary */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">

        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className={panelClass}
            >
              <div className="flex items-center gap-3">

                <div className={`rounded-xl p-3 ${card.background}`}>
                  <Icon
                    size={21}
                    className={card.color}
                  />
                </div>

                <div>
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {card.title}
                  </p>

                  <h3 className="mt-1 text-xl font-bold text-espresso dark:text-cream">
                    {card.value}
                  </h3>
                </div>

              </div>

              <p className="mt-3 text-xs text-stone-400">
                {card.description}
              </p>
            </div>
          );
        })}

      </section>

      {/* Calendar and daily details */}
      <section className="grid items-start gap-5 xl:grid-cols-3">

        {/* Calendar */}
        <div className={`${panelClass} min-w-0 xl:col-span-2`}>

          {/* Calendar header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-3">

              <div className="rounded-xl bg-cream p-3 dark:bg-white/5">
                <CalendarDays
                  size={22}
                  className="text-caramel"
                />
              </div>

              <div>
                <h2 className="font-bold text-espresso dark:text-cream">
                  {monthLabel}
                </h2>

                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {branchLabel} · Philippine Time
                </p>
              </div>

            </div>

            <div className="flex items-center gap-2">

              <button
                type="button"
                onClick={goToToday}
                className={buttonClass}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Previous month"
                className={buttonClass}
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Next month"
                className={buttonClass}
              >
                <ChevronRight size={18} />
              </button>

            </div>

          </div>

          {/* Loading indicator */}
          {busy && (
            <div className="mb-4 flex items-center gap-2 rounded-lg bg-cream p-3 text-xs text-coffee dark:bg-white/5 dark:text-cream">
              <RefreshCw
                size={14}
                className="animate-spin"
              />

              Loading financial activities...
            </div>
          )}

          {/* Weekdays */}
          <div className="grid grid-cols-7 border-b border-beige/70 pb-3 dark:border-white/10">

            {weekdays.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-bold text-stone-500 dark:text-stone-400"
              >
                {day}
              </div>
            ))}

          </div>

          {/* Calendar days */}
          <div className="mt-2 grid grid-cols-7">

            {calendarDays.map((item) => {
              const dateKey = getDateKey(item.date);

              const activity =
                item.current && !busy && !error
                  ? dailyRecords[dateKey]
                  : null;

              return (
                <button
                  type="button"
                  key={dateKey}
                  onClick={() => selectCalendarDate(item)}
                  aria-pressed={isSelected(item.date)}
                  aria-label={
                    activity
                      ? `${dateKey}, ${activity.count} paid orders, ${formatCurrency(activity.revenue)}, ${activity.movements.length} inventory movements`
                      : dateKey
                  }
                  className={`relative flex min-h-[85px] min-w-0 flex-col items-center justify-center gap-1 border-b border-r border-beige/40 p-1 transition sm:min-h-[110px] sm:p-2 dark:border-white/5 ${
                    !item.current
                      ? "text-stone-300 dark:text-stone-600"
                      : "text-stone-700 dark:text-stone-300"
                  } ${
                    isSelected(item.date)
                      ? "bg-cream dark:bg-white/10"
                      : "hover:bg-beige/20 dark:hover:bg-white/5"
                  }`}
                >

                  {/* Date number */}
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                      isToday(item.date)
                        ? "bg-espresso text-cream dark:bg-cream dark:text-espresso"
                        : isSelected(item.date)
                          ? "bg-caramel text-white"
                          : ""
                    }`}
                  >
                    {item.day}
                  </span>

                  {/* Sales marker */}
                  {activity?.count > 0 && (
                    <div className="w-full min-w-0 space-y-1">

                      <div
                        title={formatCurrency(activity.revenue)}
                        className="truncate rounded-md bg-emerald-50 px-1 py-1 text-center text-[9px] font-bold text-emerald-700 sm:text-xs dark:bg-emerald-500/10 dark:text-emerald-400"
                      >
                        {formatCurrency(activity.revenue)}
                      </div>

                      <p className="hidden text-center text-[10px] text-stone-400 sm:block">
                        {activity.count}{" "}
                        {activity.count === 1
                          ? "order"
                          : "orders"}
                      </p>

                    </div>
                  )}

                  {activity?.inventory && [
                    ["Purchases", "stockInCount", "estimatedInventoryPurchases", "bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"],
                    ["Usage", "usageCount", "estimatedIngredientUsage", "bg-amber-100 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"],
                    ["Spoilage", "spoilageCount", "estimatedSpoilageLoss", "bg-rose-100 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300"],
                  ].map(([label, count, value, color]) => activity.inventory[count] > 0 && (
                    <span key={label} title={`${label} (est.): ${formatCurrency(activity.inventory[value])}`} className={`w-full truncate rounded px-1 py-1 text-center text-[9px] font-semibold ${color}`}>
                      {label}: {formatCurrency(activity.inventory[value])}
                    </span>
                  ))}
                  {activity?.movements.some(item => !["stock_in", "usage", "spoilage"].includes(item.type)) && (
                    <span className="text-[9px] text-stone-500">Other stock activity</span>
                  )}
                </button>
              );
            })}

          </div>

          {/* Legend */}
          <div className="mt-5 flex flex-wrap gap-5">

            <span className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />

              Paid Sales
            </span>

            <span className="flex items-center gap-2 text-xs text-stone-400">
              <span className="h-2 w-2 rounded-full bg-blue-500" />

              Estimated inventory purchases
            </span>

          </div>

          <div className="mt-2 flex flex-wrap gap-4 text-xs text-stone-500 dark:text-stone-400"><span>🟠 Estimated inventory usage</span><span>🔴 Estimated spoilage losses</span></div>
          <p className="mt-3 text-xs text-stone-400">
            Select a date to view its recorded transactions.
          </p>

        </div>

        {/* Daily details */}
        <div className={panelClass}>

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-cream p-3 dark:bg-white/5">
              <Clock
                size={21}
                className="text-caramel"
              />
            </div>

            <div>
              <h2 className="font-bold text-espresso dark:text-cream">
                Daily Activities
              </h2>

              <p className="text-xs text-stone-500 dark:text-stone-400">
                Selected date
              </p>
            </div>

          </div>

          {/* Selected date */}
          <div className="mt-5 rounded-xl bg-cream/70 p-4 dark:bg-white/5">

            <p className="text-sm font-semibold text-espresso dark:text-cream">
              {selectedDateLabel}
            </p>

            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {branchLabel}
            </p>

          </div>

          {/* Daily summary */}
          <div className="mt-4 grid grid-cols-2 gap-3">

            <div className="rounded-xl border border-beige/50 p-3 dark:border-white/10">

              <p className="text-xs text-stone-500 dark:text-stone-400">
                Daily Sales
              </p>

              <h3 className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {displayCurrency(selectedDayRecords.revenue)}
              </h3>

            </div>

            <div className="rounded-xl border border-beige/50 p-3 dark:border-white/10">

              <p className="text-xs text-stone-500 dark:text-stone-400">
                Paid Orders
              </p>

              <h3 className="mt-2 text-lg font-bold text-espresso dark:text-cream">
                {busy || error
                  ? "—"
                  : selectedDayRecords.count}
              </h3>

            </div>

          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              ["Estimated inventory purchases", dailyInventory?.estimatedInventoryPurchases],
              ["Estimated inventory usage", dailyInventory?.estimatedIngredientUsage],
              ["Estimated spoilage losses", dailyInventory?.estimatedSpoilageLoss],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-beige/50 p-3 dark:border-white/10">
                <p className="text-xs text-stone-500 dark:text-stone-400">{label}</p>
                <p className="mt-2 font-bold text-espresso dark:text-cream">{displayCurrency(value)}</p>
              </div>
            ))}
          </div>

          {/* Daily inventory */}
          {!busy && !error && (
            <div className="mt-5">
              <h3 className="mb-3 text-sm font-bold text-espresso dark:text-cream">Inventory Cost Activities</h3>
              {movements === null ? (
                <p className="text-xs text-stone-400">Inventory records unavailable.</p>
              ) : selectedDayRecords.movements.length === 0 ? (
                <p className="text-xs text-stone-400">No inventory movements recorded.</p>
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto">
                  {selectedDayRecords.movements.map(item => (
                    <div key={item.id} className="rounded-xl border border-beige/60 p-3 dark:border-white/10">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="text-sm font-bold text-espresso dark:text-cream">{item.ingredient_name}</p>
                        <p className="text-sm font-semibold text-caramel">{formatCurrency(item.estimated_cost)} (est.)</p>
                      </div>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                        {item.type.replaceAll("_", " ")} · {item.change_amount} {item.ingredient_unit}
                      </p>
                      <p className="mt-1 text-xs text-stone-400">{branchNames[item.branch_id] || "Unknown Branch"} · {formatTime(item.created_at)}</p>
                      {item.note && <p className="mt-1 break-words text-xs text-stone-400">{item.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Daily sales */}
          {busy ? (

            <div className="py-12 text-center text-sm text-stone-400">
              Loading daily activities...
            </div>

          ) : error ? (

            <div className="py-12 text-center text-sm text-stone-400">
              Financial activities unavailable.
            </div>

          ) : selectedDayRecords.orders.length === 0 ? (

            <div className="flex flex-col items-center py-12 text-center">

              <div className="rounded-2xl bg-beige/30 p-4 dark:bg-white/5">
                <ReceiptText
                  size={30}
                  className="text-caramel"
                />
              </div>

              <h3 className="mt-4 font-bold text-espresso dark:text-cream">
                No paid sales recorded
              </h3>

              <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                No completed and paid orders were found for this date.
              </p>

            </div>

          ) : (

            <div className="mt-5">

              <h3 className="mb-3 text-sm font-bold text-espresso dark:text-cream">
                Recorded Transactions
              </h3>

              <div className="max-h-[420px] space-y-3 overflow-y-auto">

                {selectedDayRecords.orders.map((order) => (

                  <div
                    key={order.id}
                    className="rounded-xl border border-beige/60 p-3 dark:border-white/10"
                  >

                    <div className="flex items-start justify-between gap-2">

                      <div className="flex min-w-0 items-center gap-2">

                        <div className="shrink-0 rounded-lg bg-emerald-50 p-2 dark:bg-emerald-500/10">
                          <TrendingUp
                            size={17}
                            className="text-emerald-600 dark:text-emerald-400"
                          />
                        </div>

                        <div className="min-w-0">

                          <p className="truncate text-sm font-bold text-espresso dark:text-cream">
                            {order.order_number}
                          </p>

                          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                            {branchNames[order.branch_id] ||
                              "Unknown Branch"}
                          </p>

                        </div>

                      </div>

                      <p className="shrink-0 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(order.total)}
                      </p>

                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-beige/40 pt-3 dark:border-white/10">

                      <div className="text-xs text-stone-400">
                        {formatTime(order.created_at)}
                        {" · "}
                        <span className="capitalize">
                          {order.payment_method || "Unknown"}
                        </span>
                      </div>

                      <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                        Paid
                      </span>

                    </div>

                  </div>

                ))}

              </div>

            </div>

          )}

        </div>

      </section>

      {/* Footer */}
      <footer className="pb-3 text-center text-xs text-stone-400">
        J. Crescent Cafe & Eatery · Financial Monitoring System
      </footer>

    </div>
  );
}

export default FinancialCalendar;
