
import { supabase } from "../lib/supabase";

const PH_OFFSET = 8 * 60 * 60 * 1000;
const PAGE_SIZE = 500;

// Helper functions
function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getMonthRange(year, month) {
  return {
    startDate: new Date(
      Date.UTC(year, month - 1, 1) - PH_OFFSET
    ).toISOString(),

    endDate: new Date(
      Date.UTC(year, month, 1) - PH_OFFSET
    ).toISOString(),
  };
}

async function fetchAllRows(query) {
  const rows = [];
  let offset = 0;

  while (true) {
    const { data, error } = await query.range(
      offset,
      offset + PAGE_SIZE - 1
    );

    if (error) throw error;

    rows.push(...(data ?? []));

    if (!data || data.length < PAGE_SIZE) break;

    offset += PAGE_SIZE;
  }

  return rows;
}

// Get active branches
export async function getBranches() {
  const { data, error } = await supabase
    .from("branches")
    .select("id, name, is_active")
    .eq("is_active", true)
    .order("name");

  if (error) throw error;

  return data ?? [];
}

// Get paid orders
export async function getPaidOrders({
  branchId = "all",
  startDate = null,
  endDate = null,
} = {}) {
  let query = supabase
    .from("orders")
    .select(`
      id,
      order_number,
      branch_id,
      order_type,
      status,
      payment_status,
      payment_method,
      currency,
      subtotal,
      discount,
      total,
      created_at
    `)
    .eq("status", "completed")
    .eq("payment_status", "paid")
    .eq("currency", "PHP")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });

  if (branchId !== "all") {
    query = query.eq("branch_id", branchId);
  }

  if (startDate) {
    query = query.gte("created_at", startDate);
  }

  if (endDate) {
    query = query.lt("created_at", endDate);
  }

  return fetchAllRows(query);
}

// Get ingredients
export async function getIngredients() {
  const query = supabase
    .from("ingredients")
    .select(`
      id,
      name,
      category,
      unit,
      cost_per_unit,
      supplier,
      is_active
    `)
    .order("name")
    .order("id");

  return fetchAllRows(query);
}

// Get inventory movements
export async function getInventoryMovements({
  branchId = "all",
  startDate = null,
  endDate = null,
  types = [],
} = {}) {
  let query = supabase
    .from("stock_logs")
    .select(`
      id,
      ingredient_id,
      drink_id,
      branch_id,
      change_amount,
      type,
      note,
      supplier,
      previous_stock,
      new_stock,
      cups_sold,
      created_at
    `)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });

  if (branchId !== "all") {
    query = query.eq("branch_id", branchId);
  }

  if (startDate) {
    query = query.gte("created_at", startDate);
  }

  if (endDate) {
    query = query.lt("created_at", endDate);
  }

  if (types.length > 0) {
    query = query.in("type", types);
  }

  const [logs, ingredients] = await Promise.all([
    fetchAllRows(query),
    getIngredients(),
  ]);

  const ingredientMap = new Map(
    ingredients.map((ingredient) => [
      ingredient.id,
      ingredient,
    ])
  );

  return logs.map((log) => {
    const ingredient = ingredientMap.get(log.ingredient_id);
    const quantity = Math.abs(Number(log.change_amount));
    const rawCost = ingredient?.cost_per_unit;

    const unitCost =
      rawCost !== null &&
      rawCost !== undefined &&
      Number.isFinite(Number(rawCost)) &&
      Number(rawCost) >= 0
        ? Number(rawCost)
        : null;

    const estimatedCost =
      unitCost !== null && Number.isFinite(quantity)
        ? quantity * unitCost
        : null;

    return {
      ...log,
      ingredient_name: ingredient?.name || "Unknown Ingredient",
      ingredient_category: ingredient?.category || "Unknown",
      ingredient_unit: ingredient?.unit || "",
      quantity,
      unit_cost: unitCost,
      estimated_cost: estimatedCost,

      cost_source:
        estimatedCost !== null
          ? "current_ingredient_price"
          : "unavailable",

      is_estimated: true,
    };
  });
}

// Calculate inventory costs
export function calculateInventorySummary(movements = []) {
  const stockIn = movements.filter(
    (item) =>
      item.type === "stock_in" &&
      Number(item.change_amount) > 0
  );

  const usage = movements.filter(
    (item) =>
      item.type === "usage" &&
      Number(item.change_amount) < 0
  );

  const spoilage = movements.filter(
    (item) =>
      item.type === "spoilage" &&
      Number(item.change_amount) < 0
  );

  const transferIn = movements.filter(
    (item) => item.type === "transfer_in"
  );

  const transferOut = movements.filter(
    (item) => item.type === "transfer_out"
  );

  const adjustments = movements.filter(
    (item) => item.type === "adjustment"
  );

  function sumEstimatedCosts(records) {
    // Check for missing costs
    if (
      records.some(
        (item) =>
          item.estimated_cost === null ||
          item.estimated_cost === undefined ||
          !Number.isFinite(item.estimated_cost)
      )
    ) {
      return null;
    }

    return roundMoney(
      records.reduce(
        (sum, item) => sum + item.estimated_cost,
        0
      )
    );
  }

  return {
    estimatedInventoryPurchases: sumEstimatedCosts(stockIn),
    estimatedIngredientUsage: sumEstimatedCosts(usage),
    estimatedSpoilageLoss: sumEstimatedCosts(spoilage),
    estimatedTransferInValue: sumEstimatedCosts(transferIn),
    estimatedTransferOutValue: sumEstimatedCosts(transferOut),

    stockInCount: stockIn.length,
    usageCount: usage.length,
    spoilageCount: spoilage.length,
    transferInCount: transferIn.length,
    transferOutCount: transferOut.length,
    adjustmentCount: adjustments.length,

    totalInventoryMovements: movements.length,

    missingCostCount: movements.filter(
      (item) => item.estimated_cost === null
    ).length,

    actualPurchaseExpenses: null,
    operatingExpenses: null,
    isEstimated: true,
  };
}

// Calculate financial summary
export function calculateFinancialSummary(
  orders = [],
  movements = null
) {
  const totalRevenue = roundMoney(
    orders.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    )
  );

  const totalDiscounts = roundMoney(
    orders.reduce(
      (sum, order) => sum + Number(order.discount || 0),
      0
    )
  );

  const totalOrders = orders.length;

  const averageOrderValue =
    totalOrders > 0
      ? roundMoney(totalRevenue / totalOrders)
      : 0;

  const inventorySummary = Array.isArray(movements)
    ? calculateInventorySummary(movements)
    : null;

  return {
    totalRevenue,
    totalDiscounts,
    totalOrders,
    averageOrderValue,

    estimatedInventoryPurchases:
      inventorySummary?.estimatedInventoryPurchases ?? null,

    estimatedIngredientUsage:
      inventorySummary?.estimatedIngredientUsage ?? null,

    estimatedSpoilageLoss:
      inventorySummary?.estimatedSpoilageLoss ?? null,

    estimatedTransferInValue:
      inventorySummary?.estimatedTransferInValue ?? null,

    estimatedTransferOutValue:
      inventorySummary?.estimatedTransferOutValue ?? null,

    stockInCount: inventorySummary?.stockInCount ?? null,
    usageCount: inventorySummary?.usageCount ?? null,
    spoilageCount: inventorySummary?.spoilageCount ?? null,

    totalInventoryMovements:
      inventorySummary?.totalInventoryMovements ?? null,

    inventorySummary,

    // Actual expenses unavailable
    actualPurchaseExpenses: null,
    operatingExpenses: null,
    totalExpenses: null,
    grossProfit: null,
    netProfit: null,
    profitMargin: null,
  };
}

// Get financial records
export async function getFinancialRecords({
  branchId = "all",
  startDate = null,
  endDate = null,
} = {}) {
  const filters = {
    branchId,
    startDate,
    endDate,
  };

  const [orders, inventoryResult] = await Promise.all([
    getPaidOrders(filters),

    getInventoryMovements(filters)
      .then((movements) => ({
        movements,
        error: null,
      }))
      .catch((error) => ({
        movements: null,
        error:
          error.message ||
          "Unable to load inventory records.",
      })),
  ]);

  return {
    ...calculateFinancialSummary(
      orders,
      inventoryResult.movements
    ),

    orders,
    inventoryMovements: inventoryResult.movements,
    inventoryError: inventoryResult.error,
  };
}

// Get monthly summary
export async function getMonthlyFinancialSummary({
  year,
  month,
  branchId = "all",
}) {
  const { startDate, endDate } = getMonthRange(year, month);

  return getFinancialRecords({
    branchId,
    startDate,
    endDate,
  });
}

// Get annual summary
export async function getAnnualFinancialSummary({
  year,
  branchId = "all",
}) {
  const startDate = new Date(
    Date.UTC(year, 0, 1) - PH_OFFSET
  ).toISOString();

  const endDate = new Date(
    Date.UTC(year + 1, 0, 1) - PH_OFFSET
  ).toISOString();

  return getFinancialRecords({
    branchId,
    startDate,
    endDate,
  });
}
