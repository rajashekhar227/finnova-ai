const { checkAiServiceHealth, classifyDescription, detectAnomalies, getForecast } = require("../services/aiService");
const transactionService = require("../services/transactionService");
const { generateChatResponse, generateInsights } = require("../services/geminiService");
const { classifyTransactionText } = require("../services/classifierService");
const { detectHybridAnomalies } = require("../services/anomalyService");
const budgetService = require("../services/budgetService");
const goalService = require("../services/goalService");
const healthService = require("../services/healthService");

const testAiServiceConnection = async (req, res) => {
  const result = await checkAiServiceHealth();
  if (result.status === "healthy") {
    return res.json({
      success: true,
      message: "Connection to Python FastAPI microservice successful!",
      data: result,
    });
  } else {
    return res.status(503).json({
      success: false,
      message: "Could not connect to Python FastAPI microservice.",
      error: result.error || "Unknown error",
    });
  }
};

const classifyTransaction = async (req, res) => {
  const { description, type } = req.body;
  if (!description) {
    return res.status(400).json({
      success: false,
      message: "Description is required",
    });
  }

  try {
    const result = await classifyDescription(description);
    return res.json(result);
  } catch (error) {
    const mlResult = classifyTransactionText(description, type || "expense");
    if (mlResult.matched) {
      return res.json({
        success: true,
        category: mlResult.category,
        confidence: mlResult.confidence,
        algorithm: mlResult.algorithm,
      });
    }
    return res.json({
      success: false,
      category: null,
      confidence: 0,
      message: "No confident category match found",
    });
  }
};

const getTransactionAnomalies = async (req, res) => {
  try {
    const transactions = await transactionService.getAllTransactions(req.user.id);
    
    const formattedTransactions = (transactions || []).map((t) => ({
      id: t._id ? t._id.toString() : "",
      amount: t.amount || 0,
      category: t.category || "Uncategorized",
      type: t.type || "expense",
      date: t.date ? new Date(t.date).toISOString() : new Date().toISOString(),
      description: t.description || "",
    }));

    try {
      const result = await detectAnomalies(formattedTransactions);
      return res.json(result);
    } catch (aiErr) {
      const hybridAnomalies = detectHybridAnomalies(formattedTransactions);
      return res.json({
        success: true,
        anomalies: hybridAnomalies,
        count: hybridAnomalies.length,
        source: "hybrid-isolation-forest",
        message:
          hybridAnomalies.length > 0
            ? `Detected ${hybridAnomalies.length} anomalous transaction(s).`
            : "No transaction anomalies detected.",
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to detect transaction anomalies",
      error: error.message,
    });
  }
};

const getTransactionForecast = async (req, res) => {
  try {
    const transactions = await transactionService.getAllTransactions(req.user.id);
    
    const formattedTransactions = (transactions || []).map((t) => ({
      id: t._id ? t._id.toString() : "",
      amount: t.amount || 0,
      category: t.category || "Uncategorized",
      type: t.type || "expense",
      date: t.date ? new Date(t.date).toISOString() : new Date().toISOString(),
      description: t.description || "",
    }));

    try {
      const result = await getForecast(formattedTransactions);
      return res.json(result);
    } catch (aiErr) {
      console.warn("AI Microservice unreachable for forecast. Returning default fallback:", aiErr.message);
      return res.json({
        success: true,
        forecast: {
          predicted_expense: 0,
          confidence: "low",
          message: "AI microservice offline."
        }
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to get transaction forecast",
      error: error.message,
    });
  }
};

const DEBT_REGEX = /\b(emi|loan|debt|credit\s*card|repayment|mortgage)\b/i;

const buildFinancialSnapshot = (transactions = [], budgets = [], goals = [], healthResult = null) => {
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const totalExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const totalSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;

  const emergencyGoals = goals.filter((g) => /emergency/i.test(g.name || ""));
  const emergencyFund =
    emergencyGoals.length > 0
      ? emergencyGoals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0)
      : null;

  const monthlyDebtPayments = transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        (DEBT_REGEX.test(t.category || "") || DEBT_REGEX.test(t.description || ""))
    )
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const categoryTotals = {};
  transactions
    .filter((t) => t.type === "expense")
    .forEach((t) => {
      const key = (t.category || "others").toLowerCase().trim();
      categoryTotals[key] = (categoryTotals[key] || 0) + (Number(t.amount) || 0);
    });

  const topExpenseCategories = Object.fromEntries(
    Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
  );

  const monthlyMap = {};
  transactions.forEach((t) => {
    const d = new Date(t.date);
    if (isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!monthlyMap[key]) {
      monthlyMap[key] = { month: key, income: 0, expenses: 0 };
    }
    if (t.type === "income") monthlyMap[key].income += Number(t.amount) || 0;
    else monthlyMap[key].expenses += Number(t.amount) || 0;
  });

  const monthlyBreakdown = Object.values(monthlyMap).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  return {
    financialProfile: {
      monthly_income: totalIncome,
      monthly_expenses: totalExpenses,
      monthly_savings: totalSavings,
      savings_rate: savingsRate,
      emergency_fund: emergencyFund,
      monthly_debt_payments: monthlyDebtPayments,
      top_expense_categories: topExpenseCategories,
    },
    monthlyBreakdown,
    budgets: budgets.map((b) => ({ category: b.category, limit: b.limit })),
    goals: goals.map((g) => ({
      name: g.name,
      currentAmount: g.currentAmount,
      targetAmount: g.targetAmount,
      status: g.status,
    })),
    healthScore: healthResult ? healthResult.score : null,
    healthGrade: healthResult ? healthResult.grade : null,
  };
};

const chatWithAssistant = async (req, res) => {
  const { message, history, useContext } = req.body;
  if (!message) {
    return res.status(400).json({
      success: false,
      message: "Message is required",
    });
  }

  try {
    let userContext = null;
    if (useContext) {
      try {
        const current = new Date();
        const currentMonth = current.getMonth() + 1;
        const currentYear = current.getFullYear();

        const [transactions, budgets, goals, healthResult] = await Promise.all([
          transactionService.getAllTransactions(req.user.id),
          budgetService.getBudgets(req.user.id, currentMonth, currentYear),
          goalService.getAllGoals(req.user.id),
          healthService.calculateHealthScore(req.user.id),
        ]);

        userContext = buildFinancialSnapshot(
          transactions || [],
          budgets || [],
          goals || [],
          healthResult
        );
      } catch (contextError) {
        console.error("Failed to gather user context for Gemini prompt:", contextError.message);
      }
    }

    const response = await generateChatResponse(message, history, userContext);
    return res.json({
      success: true,
      ...response
    });
  } catch (error) {
    console.error("Chat error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate chat response",
      error: error.message,
    });
  }
};

const getAiInsights = async (req, res) => {
  try {
    const current = new Date();
    const currentMonth = current.getMonth() + 1;
    const currentYear = current.getFullYear();

    const [transactions, budgets, goals, healthResult] = await Promise.all([
      transactionService.getAllTransactions(req.user.id),
      budgetService.getBudgets(req.user.id, currentMonth, currentYear),
      goalService.getAllGoals(req.user.id),
      healthService.calculateHealthScore(req.user.id),
    ]);

    const snapshot = buildFinancialSnapshot(
      transactions || [],
      budgets || [],
      goals || [],
      healthResult
    );
    const totalIncome = snapshot.financialProfile.monthly_income;
    const totalExpenses = snapshot.financialProfile.monthly_expenses;
    const balance = snapshot.financialProfile.monthly_savings;

    // Fetch anomalies & forecast (gracefully fallback if microservice is offline)
    let anomalies = [];
    let forecast = null;
    
    const formattedTransactions = transactions.map((t) => ({
      id: t._id.toString(),
      amount: t.amount,
      category: t.category,
      type: t.type,
      date: t.date.toISOString(),
      description: t.description || "",
    }));

    try {
      const anomalyRes = await detectAnomalies(formattedTransactions);
      if (anomalyRes.success) {
        anomalies = anomalyRes.anomalies || [];
      }
    } catch (err) {
      anomalies = detectHybridAnomalies(formattedTransactions);
    }

    try {
      const forecastRes = await getForecast(formattedTransactions);
      if (forecastRes.success) {
        forecast = forecastRes.forecast || null;
      }
    } catch (err) {
      console.warn("FastAPI forecast service unreachable for insights. Skipping forecast context.");
    }

    const userContext = {
      balance,
      totalIncome,
      totalExpenses,
      healthScore: healthResult ? healthResult.score : null,
      healthGrade: healthResult ? healthResult.grade : null,
      budgets: budgets.map(b => ({ category: b.category, limit: b.limit })),
      anomalies: anomalies.slice(0, 3).map(a => ({ amount: a.amount, category: a.category, reason: a.reason })),
      forecast
    };

    const response = await generateInsights(userContext);
    return res.json({
      success: true,
      ...response
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate financial insights",
      error: error.message,
    });
  }
};

module.exports = {
  testAiServiceConnection,
  classifyTransaction,
  getTransactionAnomalies,
  getTransactionForecast,
  chatWithAssistant,
  getAiInsights,
};

