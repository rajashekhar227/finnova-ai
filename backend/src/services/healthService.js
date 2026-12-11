const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");
const Goal = require("../models/Goal");

const computeHealthScoreBreakdown = ({
  totalIncome,
  totalExpense,
  nonEssentialExpenses,
  totalBudgetsCount,
  exceededBudgetsCount,
  goalsCount,
  averageGoalProgress,
}) => {
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (balance / totalIncome) * 100 : 0;
  const nonEssentialRatio = totalExpense > 0 ? (nonEssentialExpenses / totalExpense) * 100 : 0;

  // A. Savings Rate Score (Max: 30 points)
  let savingsRateScore = 0;
  if (totalIncome === 0) {
    savingsRateScore = 0;
  } else if (savingsRate >= 30) {
    savingsRateScore = 30;
  } else if (savingsRate >= 20) {
    savingsRateScore = 20;
  } else if (savingsRate >= 10) {
    savingsRateScore = 10;
  } else if (savingsRate >= 0) {
    savingsRateScore = 5;
  } else {
    savingsRateScore = 0;
  }

  // B. Budget Adherence Score (Max: 30 points)
  let budgetScore = 0;
  if (totalBudgetsCount === 0) {
    budgetScore = 20;
  } else {
    const exceededRatio = exceededBudgetsCount / totalBudgetsCount;
    if (exceededRatio === 0) {
      budgetScore = 30;
    } else if (exceededRatio <= 0.2) {
      budgetScore = 20;
    } else if (exceededRatio <= 0.5) {
      budgetScore = 10;
    } else {
      budgetScore = 0;
    }
  }

  // C. Wants/Non-Essential Ratio Score (Max: 20 points)
  let essentialScore = 0;
  if (totalExpense === 0) {
    essentialScore = 20;
  } else if (nonEssentialRatio <= 30) {
    essentialScore = 20;
  } else if (nonEssentialRatio <= 50) {
    essentialScore = 15;
  } else if (nonEssentialRatio <= 70) {
    essentialScore = 8;
  } else {
    essentialScore = 2;
  }

  // D. Goals Progress Score (Max: 20 points)
  let goalScore = 0;
  if (goalsCount === 0) {
    goalScore = 10;
  } else if (averageGoalProgress >= 80) {
    goalScore = 20;
  } else if (averageGoalProgress >= 50) {
    goalScore = 15;
  } else if (averageGoalProgress >= 20) {
    goalScore = 10;
  } else {
    goalScore = 5;
  }

  const totalScore = savingsRateScore + budgetScore + essentialScore + goalScore;

  let grade = "Needs Improvement";
  let gradeColor = "text-amber-500";
  if (totalScore >= 80) {
    grade = "Excellent";
    gradeColor = "text-emerald-500";
  } else if (totalScore >= 60) {
    grade = "Good";
    gradeColor = "text-indigo-500";
  } else if (totalScore >= 40) {
    grade = "Fair";
    gradeColor = "text-amber-500";
  } else {
    grade = "High Risk";
    gradeColor = "text-rose-500";
  }

  const roundedSavingsRate = Math.round(savingsRate);
  const roundedNonEssentialRatio = Math.round(nonEssentialRatio);
  const neededFor30Pct =
    totalIncome > 0 && savingsRate < 30
      ? Math.max(0, Math.ceil(0.3 * totalIncome - balance))
      : 0;

  const factors = [
    {
      key: "savingsRate",
      label: "Savings Rate",
      points: savingsRateScore,
      maxPoints: 30,
      weightPercent: 30,
      status: savingsRateScore >= 20 ? "optimal" : savingsRateScore >= 10 ? "moderate" : "risk",
      reason:
        totalIncome === 0
          ? "Savings Score: 0/30 — No income transactions recorded yet."
          : `Savings Score: ${savingsRateScore}/30 — Current savings rate is ${roundedSavingsRate}% (₹${balance.toLocaleString("en-IN")} saved of ₹${totalIncome.toLocaleString("en-IN")}).`,
      counterfactual:
        savingsRateScore === 30
          ? "Maximum 30/30 achieved (>=30% savings rate)."
          : totalIncome === 0
          ? "Log your monthly income to unlock up to +30 pts."
          : `Save ₹${neededFor30Pct.toLocaleString("en-IN")} more (or cut spending by that amount) to reach 30% savings rate (+${30 - savingsRateScore} pts).`,
      potentialGain: 30 - savingsRateScore,
    },
    {
      key: "budgetAdherence",
      label: "Budget Adherence",
      points: budgetScore,
      maxPoints: 30,
      weightPercent: 30,
      status: budgetScore >= 25 ? "optimal" : budgetScore >= 15 ? "moderate" : "risk",
      reason:
        totalBudgetsCount === 0
          ? "Budget Score: 20/30 — No monthly category budgets set; baseline buffer applied."
          : `Budget Score: ${budgetScore}/30 — ${totalBudgetsCount - exceededBudgetsCount} of ${totalBudgetsCount} category budgets stayed within limit.`,
      counterfactual:
        budgetScore === 30
          ? "Maximum 30/30 achieved (all budgets within limit)."
          : totalBudgetsCount === 0
          ? "Set category budgets and stay within limits to gain +10 pts."
          : `Bring ${exceededBudgetsCount} exceeded budget(s) back under cap to gain +${30 - budgetScore} pts.`,
      potentialGain: 30 - budgetScore,
    },
    {
      key: "discretionaryControl",
      label: "Discretionary Control",
      points: essentialScore,
      maxPoints: 20,
      weightPercent: 20,
      status: essentialScore >= 15 ? "optimal" : essentialScore >= 8 ? "moderate" : "risk",
      reason:
        totalExpense === 0
          ? "Discretionary Score: 20/20 — No non-essential spending recorded."
          : `Discretionary Score: ${essentialScore}/20 — Non-essential (Wants) spending is ${roundedNonEssentialRatio}% of total expenses.`,
      counterfactual:
        essentialScore === 20
          ? "Maximum 20/20 achieved (Wants <= 30% of expenses)."
          : `Keep discretionary Wants <=30% of expenses to gain +${20 - essentialScore} pts.`,
      potentialGain: 20 - essentialScore,
    },
    {
      key: "goalProgress",
      label: "Goal Progress",
      points: goalScore,
      maxPoints: 20,
      weightPercent: 20,
      status: goalScore >= 15 ? "optimal" : goalScore >= 10 ? "moderate" : "risk",
      reason:
        goalsCount === 0
          ? "Goal Score: 10/20 — No active savings goals created; baseline buffer applied."
          : `Goal Score: ${goalScore}/20 — ${goalsCount} active goal(s) averaging ${averageGoalProgress}% funded.`,
      counterfactual:
        goalScore === 20
          ? "Maximum 20/20 achieved (>=80% average goal progress)."
          : goalsCount === 0
          ? "Adding an Emergency Fund goal and funding it to >=80% adds +10 pts."
          : `Raise average goal funding to >=80% to gain +${20 - goalScore} pts.`,
      potentialGain: 20 - goalScore,
    },
  ];

  return {
    score: totalScore,
    grade,
    gradeColor,
    breakdown: {
      savingsRateScore,
      budgetScore,
      essentialScore,
      goalScore,
    },
    metrics: {
      savingsRate: roundedSavingsRate,
      totalBudgetsCount,
      exceededBudgetsCount,
      nonEssentialRatio: roundedNonEssentialRatio,
      averageGoalProgress,
    },
    xai: {
      model: "Weighted Additive Attribution (0–100)",
      factors,
      baseline: {
        totalIncome,
        totalExpense,
        nonEssentialExpenses,
        totalBudgetsCount,
        exceededBudgetsCount,
        goalsCount,
        averageGoalProgress,
      },
    },
  };
};

const calculateHealthScore = async (userId) => {
  const current = new Date();
  const month = current.getMonth() + 1;
  const year = current.getFullYear();

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  let transactions = await Transaction.find({
    userId,
    date: { $gte: startDate, $lte: endDate },
  });

  // Fall back to all recorded transactions if none exist in the current calendar month
  if (transactions.length === 0) {
    transactions = await Transaction.find({ userId });
  }

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  const nonEssentialCats = ["shopping", "entertainment", "others", "gift"];
  const nonEssentialExpenses = transactions
    .filter((t) => t.type === "expense" && nonEssentialCats.includes(t.category.toLowerCase()))
    .reduce((sum, item) => sum + item.amount, 0);

  const budgets = await Budget.find({ userId, month, year });
  const totalBudgetsCount = budgets.length;
  let exceededBudgetsCount = 0;

  if (totalBudgetsCount > 0) {
    for (const b of budgets) {
      const spent = transactions
        .filter((t) => t.type === "expense" && t.category.toLowerCase() === b.category.toLowerCase())
        .reduce((sum, item) => sum + item.amount, 0);
      if (spent > b.limit) {
        exceededBudgetsCount++;
      }
    }
  }

  const goals = await Goal.find({ userId, status: "active" });
  const goalsCount = goals.length;
  let averageGoalProgress = 0;

  if (goalsCount > 0) {
    const totalGoalProgress = goals.reduce(
      (sum, g) => sum + (g.currentAmount / g.targetAmount) * 100,
      0
    );
    averageGoalProgress = Math.round(totalGoalProgress / goalsCount);
  }

  return computeHealthScoreBreakdown({
    totalIncome,
    totalExpense,
    nonEssentialExpenses,
    totalBudgetsCount,
    exceededBudgetsCount,
    goalsCount,
    averageGoalProgress,
  });
};

module.exports = {
  calculateHealthScore,
  computeHealthScoreBreakdown,
};
