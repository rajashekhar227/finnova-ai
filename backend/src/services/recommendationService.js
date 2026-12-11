const transactionService = require("./transactionService");
const healthService = require("./healthService");
const budgetService = require("./budgetService");
const goalService = require("./goalService");
const { detectHybridAnomalies } = require("./anomalyService");

const NON_ESSENTIAL_CATEGORIES = new Set([
  "shopping",
  "entertainment",
  "others",
  "gift",
  "travel",
  "restaurant",
  "leisure",
]);

const formatINR = (val) => `₹${Math.round(Math.abs(Number(val) || 0)).toLocaleString("en-IN")}`;

/**
 * Generates personalized, impact-ranked financial recommendations in a single
 * parallel telemetry pass (no duplicate DB queries).
 */
const generateUserRecommendations = async (userId) => {
  try {
    const current = new Date();
    const currentMonth = current.getMonth() + 1;
    const currentYear = current.getFullYear();

    // Single parallel fetch — avoids redundant DB queries inside healthService
    const [transactions, budgets, goals] = await Promise.all([
      transactionService.getAllTransactions(userId),
      budgetService.getBudgets(userId, currentMonth, currentYear),
      goalService.getAllGoals(userId),
    ]);

    const currentMonthTransactions = (transactions || []).filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() + 1 === currentMonth && d.getFullYear() === currentYear;
    });

    const activeTransactions =
      currentMonthTransactions.length > 0 ? currentMonthTransactions : transactions || [];

    let totalIncome = 0;
    let totalExpenses = 0;
    let nonEssentialExpenses = 0;
    const spendByCategory = new Map();

    for (const t of activeTransactions) {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") {
        totalIncome += amt;
      } else if (t.type === "expense") {
        totalExpenses += amt;
        const cat = t.category || "Others";
        const catLower = cat.toLowerCase().trim();
        spendByCategory.set(cat, (spendByCategory.get(cat) || 0) + amt);
        if (NON_ESSENTIAL_CATEGORIES.has(catLower)) {
          nonEssentialExpenses += amt;
        }
      }
    }

    const netSavings = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;
    const nonEssentialRatio = totalExpenses > 0 ? (nonEssentialExpenses / totalExpenses) * 100 : 0;

    // Budget adherence check
    const exceededBudgets = [];
    for (const b of budgets || []) {
      const spent = activeTransactions
        .filter((t) => t.type === "expense" && (t.category || "").toLowerCase() === (b.category || "").toLowerCase())
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      if (spent > b.limit) {
        const overBy = spent - b.limit;
        const overPct = b.limit > 0 ? Math.round((overBy / b.limit) * 100) : 100;
        exceededBudgets.push({ category: b.category, spent, limit: b.limit, overBy, overPct });
      }
    }
    exceededBudgets.sort((a, b) => b.overBy - a.overBy);

    // Goal progress check
    const activeGoals = (goals || []).filter((g) => (g.status || "active") === "active");
    let averageGoalProgress = 0;
    if (activeGoals.length > 0) {
      const sumProgress = activeGoals.reduce(
        (sum, g) => sum + (g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0),
        0
      );
      averageGoalProgress = Math.round(sumProgress / activeGoals.length);
    }

    // In-memory health score computation (zero extra DB calls)
    const healthResult = healthService.computeHealthScoreBreakdown({
      totalIncome,
      totalExpense: totalExpenses,
      nonEssentialExpenses,
      totalBudgetsCount: (budgets || []).length,
      exceededBudgetsCount: exceededBudgets.length,
      goalsCount: activeGoals.length,
      averageGoalProgress,
    });
    const healthScore = healthResult ? healthResult.score : 70;

    // In-memory Hybrid Isolation Forest anomaly check
    const formattedForAnomaly = (transactions || []).map((t) => ({
      id: t._id ? t._id.toString() : "",
      amount: Number(t.amount) || 0,
      category: t.category || "Uncategorized",
      type: t.type || "expense",
      date: t.date ? new Date(t.date).toISOString() : new Date().toISOString(),
      description: t.description || "",
    }));
    const anomalies = detectHybridAnomalies(formattedForAnomaly);

    // Build scored candidate recommendations
    const candidates = [];

    // 1. Exceeded Budget Alert
    if (exceededBudgets.length > 0) {
      const top = exceededBudgets[0];
      candidates.push({
        id: "rec-budget-exceeded",
        impactScore: top.overPct >= 20 ? 96 : 88,
        title: `Trim ${top.category} Spend (+${top.overPct}% Over Cap)`,
        category: "Budgeting",
        priority: "Critical",
        impactLabel: `Over by ${formatINR(top.overBy)}`,
        targetRoute: "/budget",
        reason: `You spent ${formatINR(top.spent)} against a ${formatINR(top.limit)} ${top.category} budget${exceededBudgets.length > 1 ? ` (${exceededBudgets.length} budgets exceeded)` : ""}.`,
        actionText: "Adjust Budget",
      });
    }

    // 2. Hybrid Anomaly Alert
    if (anomalies.length > 0) {
      const highest = [...anomalies].sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0))[0];
      candidates.push({
        id: "rec-anomaly-review",
        impactScore: highest.severity === "high" ? 93 : 84,
        title: `Review ${anomalies.length} Unusual Transaction${anomalies.length > 1 ? "s" : ""}`,
        category: "Anomaly Alert",
        priority: highest.severity === "high" ? "Critical" : "High",
        impactLabel: `${highest.riskScore || 75}/100 Risk`,
        targetRoute: "/transactions",
        reason: `Top flag: ${formatINR(highest.amount)} in ${highest.category} (${(highest.signals || []).join(", ") || "outlier detected"}).`,
        actionText: "Inspect Ledger",
      });
    }

    // 3. Negative Cashflow or Missing Income
    if (totalIncome > 0 && netSavings < 0) {
      candidates.push({
        id: "rec-negative-cashflow",
        impactScore: 91,
        title: "Close Your Monthly Cashflow Deficit",
        category: "Cashflow",
        priority: "Critical",
        impactLabel: `${formatINR(netSavings)} Deficit`,
        targetRoute: "/transactions",
        reason: `Expenses (${formatINR(totalExpenses)}) exceeded income (${formatINR(totalIncome)}) by ${formatINR(netSavings)}. Cut discretionary items first.`,
        actionText: "Review Expenses",
      });
    } else if (totalIncome === 0 && totalExpenses > 0) {
      candidates.push({
        id: "rec-log-income",
        impactScore: 79,
        title: "Log Monthly Income for Accurate Scoring",
        category: "Cashflow",
        priority: "High",
        impactLabel: "Unlock +30 Pts",
        targetRoute: "/transactions",
        reason: `You have ${formatINR(totalExpenses)} in expenses but no income logged this period, capping your Savings Health Score at 0/30.`,
        actionText: "Add Income",
      });
    }

    // 4. Highest Non-Essential Category Optimization
    let topNonEssentialCat = null;
    let topNonEssentialAmt = 0;
    for (const [cat, amt] of spendByCategory.entries()) {
      if (NON_ESSENTIAL_CATEGORIES.has(cat.toLowerCase().trim()) && amt > topNonEssentialAmt) {
        topNonEssentialAmt = amt;
        topNonEssentialCat = cat;
      }
    }
    if (nonEssentialRatio > 30 && topNonEssentialCat) {
      const potentialMonthlySave = Math.round(topNonEssentialAmt * 0.2);
      candidates.push({
        id: "rec-wants-top-cat",
        impactScore: nonEssentialRatio > 50 ? 86 : 78,
        title: `Curb ${topNonEssentialCat} Wants (${Math.round(nonEssentialRatio)}% Discretionary)`,
        category: "Spending",
        priority: nonEssentialRatio > 50 ? "High" : "Medium",
        impactLabel: `Save ${formatINR(potentialMonthlySave)}/mo`,
        targetRoute: "/transactions",
        reason: `${topNonEssentialCat} is your top discretionary drain at ${formatINR(topNonEssentialAmt)}. A 20% trim saves ${formatINR(potentialMonthlySave)}/mo.`,
        actionText: "Analyze Category",
      });
    }

    // 5. Low Savings Rate (< 20%)
    if (totalIncome > 0 && savingsRate >= 0 && savingsRate < 20) {
      const neededFor20Pct = Math.max(0, Math.ceil(0.2 * totalIncome - netSavings));
      candidates.push({
        id: "rec-savings-gap",
        impactScore: 77,
        title: "Reach the 20% Monthly Savings Benchmark",
        category: "Savings",
        priority: "High",
        impactLabel: `+${formatINR(neededFor20Pct)}/mo Needed`,
        targetRoute: "/calculators",
        reason: `Your savings rate is ${Math.round(savingsRate)}%. Saving ${formatINR(neededFor20Pct)} more per month unlocks a higher Health Score tier.`,
        actionText: "Plan Savings",
      });
    }

    // 6. Missing Monthly Budgets
    if ((budgets || []).length === 0 && totalExpenses > 0) {
      candidates.push({
        id: "rec-set-budgets",
        impactScore: 74,
        title: "Set Category Caps to Unlock +10 Health Pts",
        category: "Budgeting",
        priority: "Medium",
        impactLabel: "+10 Health Pts",
        targetRoute: "/budget",
        reason: "No monthly category budgets are configured yet. Setting limits for top categories improves budget adherence scoring.",
        actionText: "Create Budgets",
      });
    }

    // 7. Missing or Low-Progress Goals
    if (activeGoals.length === 0) {
      const targetEmergency = Math.max(30000, Math.round((totalExpenses || 15000) * 3));
      candidates.push({
        id: "rec-create-goal",
        impactScore: 72,
        title: "Create a 3-Month Emergency Fund Goal",
        category: "Goals",
        priority: "Medium",
        impactLabel: `Target ${formatINR(targetEmergency)}`,
        targetRoute: "/goals",
        reason: "You have no active savings goals. Adding and funding an Emergency Fund goal boosts your Goal Progress score up to 20/20.",
        actionText: "Set Goal",
      });
    } else if (averageGoalProgress < 50) {
      candidates.push({
        id: "rec-boost-goal",
        impactScore: 68,
        title: `Accelerate Your ${activeGoals.length} Active Goal${activeGoals.length > 1 ? "s" : ""}`,
        category: "Goals",
        priority: "Medium",
        impactLabel: `${averageGoalProgress}% Funded`,
        targetRoute: "/goals",
        reason: `Your active goals average ${averageGoalProgress}% completion. Raising average funding past 50% adds +5 to +10 Health Score points.`,
        actionText: "Fund Goals",
      });
    }

    // 8. Healthy Surplus -> SIP Compounding
    if (totalIncome > 0 && savingsRate >= 25 && netSavings > 0) {
      const suggestedSip = Math.round(netSavings * 0.6);
      candidates.push({
        id: "rec-sip-surplus",
        impactScore: 69,
        title: `Deploy ${formatINR(suggestedSip)}/mo Surplus into SIPs`,
        category: "Investments",
        priority: "High",
        impactLabel: `${Math.round(savingsRate)}% Savings Rate`,
        targetRoute: "/calculators",
        reason: `You saved ${formatINR(netSavings)} (${Math.round(savingsRate)}%) this period. Automating ${formatINR(suggestedSip)}/mo into an index SIP compounds long-term wealth.`,
        actionText: "Simulate SIP",
      });
    }

    // 9. Tax Optimization (only when actual income is >= ₹60,000/mo)
    if (totalIncome >= 60000) {
      candidates.push({
        id: "rec-tax-80c",
        impactScore: 62,
        title: "Optimize Section 80C & 80D Tax Deductions",
        category: "Taxes",
        priority: "Medium",
        impactLabel: "Up to ₹1.75L Deduction",
        targetRoute: "/calculators",
        reason: `With ${formatINR(totalIncome)}/mo income, utilizing ₹1.5L u/s 80C (ELSS/PPF) and ₹25k u/s 80D significantly lowers taxable income.`,
        actionText: "Calculate Tax",
      });
    }

    // Rank by impactScore descending and return top 3 unique recommendations
    candidates.sort((a, b) => b.impactScore - a.impactScore);

    return {
      success: true,
      metricsSummary: {
        totalIncome,
        totalExpenses,
        savingsRate: Math.round(savingsRate),
        nonEssentialRatio: Math.round(nonEssentialRatio),
        healthScore,
        anomalyCount: anomalies.length,
        exceededBudgetsCount: exceededBudgets.length,
      },
      recommendations: candidates.slice(0, 3),
    };
  } catch (error) {
    console.error("Error generating smart recommendations:", error.message);
    throw error;
  }
};

module.exports = {
  generateUserRecommendations,
};
