import { createContext, useContext, useState, useRef, useCallback } from "react";
import axios from "axios";
import { API_BASE_URL } from "../api/config";

export const INITIAL_ADVISOR_MESSAGE =
  "I'm your FinNova AI financial advisor. I've synced your dashboard numbers—ask me about your earnings, spending habits, upcoming purchases, or savings goals and I'll give you an honest, data-backed take.";

const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

const AppDataContext = createContext(null);

const getAuthConfig = () => {
  const token = localStorage.getItem("token");
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export function AppDataProvider({ children }) {
  // Persistent Chatbot conversation
  const [chatMessages, setChatMessages] = useState([
    {
      sender: "assistant",
      text: INITIAL_ADVISOR_MESSAGE,
      timestamp: new Date(),
    },
  ]);

  // Chatbot Live Snapshot cache
  const [chatContext, setChatContext] = useState({
    balance: 0,
    totalIncome: 0,
    totalExpenses: 0,
    budgets: [],
    healthScore: null,
    financialProfile: null,
    loading: false,
    loaded: false,
  });
  const chatFetchedAtRef = useRef(0);

  // Dashboard + Recommendations cache
  const [dashboardState, setDashboardState] = useState({
    transactions: [],
    budgets: [],
    goals: [],
    healthData: null,
    anomalies: [],
    forecastData: null,
    insights: [],
    recommendations: [],
    recMetrics: null,
    loading: false,
    insightsLoading: false,
    loaded: false,
  });
  const dashboardFetchedAtRef = useRef(0);

  // Reports cache keyed by "month-year"
  const [reportsCache, setReportsCache] = useState({});
  const reportsFetchedAtRef = useRef({});

  const resetChatMessages = useCallback(() => {
    setChatMessages([
      {
        sender: "assistant",
        text: INITIAL_ADVISOR_MESSAGE,
        timestamp: new Date(),
      },
    ]);
  }, []);

  const fetchChatContext = useCallback(
    async (force = false) => {
      const now = Date.now();
      if (
        !force &&
        chatContext.loaded &&
        now - chatFetchedAtRef.current < CACHE_TTL_MS
      ) {
        return;
      }

      try {
        if (!chatContext.loaded) {
          setChatContext((prev) => ({ ...prev, loading: true }));
        }
        const config = getAuthConfig();
        const current = new Date();
        const month = current.getMonth() + 1;
        const year = current.getFullYear();

        const [txRes, budgetRes, goalRes, healthRes] = await Promise.allSettled([
          axios.get(`${API_BASE_URL}/api/transactions`, config),
          axios.get(`${API_BASE_URL}/api/budgets?month=${month}&year=${year}`, config),
          axios.get(`${API_BASE_URL}/api/goals`, config),
          axios.get(`${API_BASE_URL}/api/dashboard/health-score`, config),
        ]);

        const transactions =
          txRes.status === "fulfilled" && txRes.value.data.success
            ? txRes.value.data.data || []
            : [];
        const budgets =
          budgetRes.status === "fulfilled" && budgetRes.value.data.success
            ? budgetRes.value.data.data || []
            : [];
        const goals =
          goalRes.status === "fulfilled" && goalRes.value.data.success
            ? goalRes.value.data.data || []
            : [];
        const healthScore =
          healthRes.status === "fulfilled" && healthRes.value.data.success
            ? healthRes.value.data.data?.score ?? null
            : null;

        const totalIncome = transactions
          .filter((t) => t.type === "income")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

        const totalExpenses = transactions
          .filter((t) => t.type === "expense")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

        const balance = totalIncome - totalExpenses;
        const savingsRate =
          totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;

        const emergencyGoals = goals.filter((g) => /emergency/i.test(g.name || ""));
        const emergencyFund =
          emergencyGoals.length > 0
            ? emergencyGoals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0)
            : null;

        const debtRegex = /\b(emi|loan|debt|credit\s*card|repayment|mortgage)\b/i;
        const monthlyDebtPayments = transactions
          .filter(
            (t) =>
              t.type === "expense" &&
              (debtRegex.test(t.category || "") || debtRegex.test(t.description || ""))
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

        chatFetchedAtRef.current = Date.now();
        setChatContext({
          balance,
          totalIncome,
          totalExpenses,
          budgets: budgets.map((b) => ({ category: b.category, limit: b.limit })),
          healthScore,
          financialProfile: {
            monthly_income: totalIncome,
            monthly_expenses: totalExpenses,
            monthly_savings: balance,
            savings_rate: savingsRate,
            emergency_fund: emergencyFund,
            monthly_debt_payments: monthlyDebtPayments,
            top_expense_categories: topExpenseCategories,
          },
          loading: false,
          loaded: true,
        });
      } catch (err) {
        console.error("Failed to fetch chat context:", err);
        setChatContext((prev) => ({ ...prev, loading: false }));
      }
    },
    [chatContext.loaded]
  );

  const fetchDashboardData = useCallback(
    async (force = false) => {
      const now = Date.now();
      if (
        !force &&
        dashboardState.loaded &&
        now - dashboardFetchedAtRef.current < CACHE_TTL_MS
      ) {
        return;
      }

      const config = getAuthConfig();
      const current = new Date();
      const month = current.getMonth() + 1;
      const year = current.getFullYear();

      if (!dashboardState.loaded) {
        setDashboardState((prev) => ({
          ...prev,
          loading: true,
          insightsLoading: true,
        }));
      }

      // Fetch core metrics & recommendations in parallel, and AI endpoints concurrently
      const corePromise = Promise.allSettled([
        axios.get(`${API_BASE_URL}/api/transactions`, config),
        axios.get(`${API_BASE_URL}/api/budgets?month=${month}&year=${year}`, config),
        axios.get(`${API_BASE_URL}/api/goals`, config),
        axios.get(`${API_BASE_URL}/api/dashboard/health-score`, config),
        axios.get(`${API_BASE_URL}/api/recommendations`, config),
      ]).then(([txRes, budgetRes, goalRes, healthRes, recRes]) => {
        setDashboardState((prev) => ({
          ...prev,
          transactions:
            txRes.status === "fulfilled" && txRes.value?.data?.success
              ? txRes.value.data.data || []
              : prev.transactions,
          budgets:
            budgetRes.status === "fulfilled" && budgetRes.value?.data?.success
              ? budgetRes.value.data.data || []
              : prev.budgets,
          goals:
            goalRes.status === "fulfilled" && goalRes.value?.data?.success
              ? goalRes.value.data.data || []
              : prev.goals,
          healthData:
            healthRes.status === "fulfilled" && healthRes.value?.data?.success
              ? healthRes.value.data.data || null
              : prev.healthData,
          recommendations:
            recRes.status === "fulfilled" && recRes.value?.data?.success
              ? recRes.value.data.recommendations || []
              : prev.recommendations,
          recMetrics:
            recRes.status === "fulfilled" && recRes.value?.data?.success
              ? recRes.value.data.metricsSummary || null
              : prev.recMetrics,
          loading: false,
          loaded: true,
        }));
      });

      const aiPromise = Promise.allSettled([
        axios.get(`${API_BASE_URL}/api/ai/anomalies`, config),
        axios.get(`${API_BASE_URL}/api/ai/forecast`, config),
        axios.get(`${API_BASE_URL}/api/ai/insights`, config),
      ]).then(([anomalyRes, forecastRes, insightsRes]) => {
        setDashboardState((prev) => ({
          ...prev,
          anomalies:
            anomalyRes.status === "fulfilled" && anomalyRes.value?.data?.success
              ? anomalyRes.value.data.anomalies || []
              : [],
          forecastData:
            forecastRes.status === "fulfilled" && forecastRes.value?.data?.success
              ? forecastRes.value.data
              : null,
          insights:
            insightsRes.status === "fulfilled" && insightsRes.value?.data?.success
              ? insightsRes.value.data.insights || []
              : prev.insights,
          insightsLoading: false,
        }));
      });

      await Promise.allSettled([corePromise, aiPromise]);
      dashboardFetchedAtRef.current = Date.now();
    },
    [dashboardState.loaded]
  );

  const fetchMonthlyReport = useCallback(
    async (month, year, force = false) => {
      const key = `${month}-${year}`;
      const now = Date.now();
      const cachedAt = reportsFetchedAtRef.current[key] || 0;
      if (!force && reportsCache[key] && now - cachedAt < CACHE_TTL_MS) {
        return reportsCache[key];
      }

      const response = await axios.get(
        `${API_BASE_URL}/api/reports/monthly?month=${month}&year=${year}`,
        getAuthConfig()
      );

      if (response.data.success) {
        reportsFetchedAtRef.current[key] = Date.now();
        setReportsCache((prev) => ({ ...prev, [key]: response.data }));
        return response.data;
      }
      throw new Error("Failed to compile statement report");
    },
    [reportsCache]
  );

  const invalidateFinancialCaches = useCallback(() => {
    chatFetchedAtRef.current = 0;
    dashboardFetchedAtRef.current = 0;
    reportsFetchedAtRef.current = {};
  }, []);

  const clearAllCaches = useCallback(() => {
    invalidateFinancialCaches();
    resetChatMessages();
    setChatContext({
      balance: 0,
      totalIncome: 0,
      totalExpenses: 0,
      budgets: [],
      healthScore: null,
      financialProfile: null,
      loading: false,
      loaded: false,
    });
    setDashboardState({
      transactions: [],
      budgets: [],
      goals: [],
      healthData: null,
      anomalies: [],
      forecastData: null,
      insights: [],
      recommendations: [],
      recMetrics: null,
      loading: false,
      insightsLoading: false,
      loaded: false,
    });
    setReportsCache({});
  }, [invalidateFinancialCaches, resetChatMessages]);

  return (
    <AppDataContext.Provider
      value={{
        chatMessages,
        setChatMessages,
        resetChatMessages,
        chatContext,
        fetchChatContext,
        dashboardState,
        fetchDashboardData,
        reportsCache,
        fetchMonthlyReport,
        invalidateFinancialCaches,
        clearAllCaches,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }
  return ctx;
}
