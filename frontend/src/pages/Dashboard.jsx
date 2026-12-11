import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import SmartRecommendations from "../components/SmartRecommendations";
import HealthScoreXAI from "../components/HealthScoreXAI";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

const COLORS = [
  "#10B981", // Emerald
  "#34D399", // Mint
  "#38BDF8", // Sky
  "#F59E0B", // Amber
  "#F43F5E", // Rose
  "#818CF8", // Indigo
  "#2DD4BF", // Teal
  "#94A3B8", // Slate
];

function Dashboard() {
  const { dashboardState, fetchDashboardData } = useAppData();
  const {
    transactions,
    healthData,
    anomalies,
    forecastData,
    insights,
    loading,
    insightsLoading,
  } = dashboardState;
  const [error] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const getMonthlyData = () => {
    const monthlyMap = {};
    (transactions || []).forEach((t) => {
      const dateObj = new Date(t.date);
      if (isNaN(dateObj.getTime())) return;
      const monthYear = dateObj.toLocaleString("en-IN", { month: "short", year: "2-digit" });
      if (!monthlyMap[monthYear]) {
        monthlyMap[monthYear] = { month: monthYear, income: 0, expense: 0, savings: 0, timestamp: dateObj.getTime() };
      }
      if (t.type === "income") monthlyMap[monthYear].income += Number(t.amount) || 0;
      else monthlyMap[monthYear].expense += Number(t.amount) || 0;
    });

    return Object.values(monthlyMap)
      .map((item) => ({ ...item, savings: item.income - item.expense }))
      .sort((a, b) => a.timestamp - b.timestamp);
  };

  const getCategoryData = () => {
    const categoryMap = {};
    transactions
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
      });

    return Object.keys(categoryMap).map((cat) => ({
      name: cat,
      value: categoryMap[cat],
    }));
  };

  const monthlyData = getMonthlyData();
  const categoryData = getCategoryData();

  const getCombinedMonthlyData = () => {
    const data = [...monthlyData];
    const predicted = forecastData?.forecast?.predicted_amount || forecastData?.forecast?.predicted_expense;
    if (predicted && predicted > 0 && forecastData?.forecast?.next_month) {
      const { next_month } = forecastData.forecast;
      if (!data.some((item) => item.month === next_month)) {
        data.push({ month: next_month, income: 0, expense: predicted, isForecast: true });
      }
    }
    return data;
  };
  const combinedMonthlyData = getCombinedMonthlyData();

  const totalIncome = transactions.filter((t) => t.type === "income").reduce((sum, i) => sum + i.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === "expense").reduce((sum, i) => sum + i.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;

  const formatCurrency = (val) => `₹${(Number(val) || 0).toLocaleString("en-IN")}`;

  if (loading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center space-y-3 flex-col">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-slate-400">Loading ZeBeyond analytics dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto mt-10 rounded-3xl bg-rose-500/10 p-6 text-rose-400 border border-rose-500/20 font-bold text-xs text-center">
        {error}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16 relative bg-dot-grid">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Financial Analytics Dashboard</h1>
          <p className="mt-1 text-slate-400 text-xs font-medium">ZeBeyond high-tech transaction telemetry, ML anomaly detection, and forecasts.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/reports"
            className="rounded-xl bg-[#17263B] hover:bg-[#111C2E] px-4 py-2 text-xs font-bold text-[#F8FAFC] border border-[#263449] hover:border-[#10B981]/40 transition shadow cursor-pointer flex items-center gap-1.5"
          >
            <span>📄</span> Statement Report
          </Link>
          <Link
            to="/transactions"
            className="rounded-xl bg-gradient-to-r from-[#10B981] to-[#34D399] hover:brightness-110 px-5 py-2 text-xs font-black text-[#0B1220] shadow-md glow-emerald transition cursor-pointer"
          >
            Manage Transactions 💸
          </Link>
        </div>
      </div>

      {/* Smart Recommendations Widget */}
      <SmartRecommendations />

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card glass-card-hover rounded-3xl p-6 border border-slate-800/80 space-y-2">
          <span className="text-xxs font-extrabold text-slate-400 uppercase tracking-widest">Total Income</span>
          <p className="text-3xl font-black text-emerald-400">{formatCurrency(totalIncome)}</p>
        </div>

        <div className="glass-card glass-card-hover rounded-3xl p-6 border border-slate-800/80 space-y-2">
          <span className="text-xxs font-extrabold text-slate-400 uppercase tracking-widest">Total Expenses</span>
          <p className="text-3xl font-black text-rose-400">{formatCurrency(totalExpense)}</p>
        </div>

        <div className="glass-card glass-card-hover rounded-3xl p-6 border border-slate-800/80 space-y-2">
          <span className="text-xxs font-extrabold text-slate-400 uppercase tracking-widest">Net Surplus</span>
          <p className={`text-3xl font-black ${balance >= 0 ? "text-gradient-cyan" : "text-amber-400"}`}>
            {formatCurrency(balance)}
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-3xl p-6 border border-slate-800/80 space-y-2">
          <span className="text-xxs font-extrabold text-slate-400 uppercase tracking-widest">Savings Rate</span>
          <div className="flex items-center gap-3">
            <p className="text-3xl font-black text-cyan-400">{savingsRate}%</p>
            <span className={`px-2.5 py-0.5 rounded-full text-xxs font-extrabold border ${
              savingsRate >= 30 ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20"
            }`}>
              {savingsRate >= 30 ? "Optimal" : "Low Savings"}
            </span>
          </div>
        </div>
      </div>

      {/* AI Health & Anomaly Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card rounded-3xl p-6 border border-cyan-500/20 flex items-center justify-between shadow-lg">
          <div className="space-y-1">
            <h4 className="font-extrabold text-white text-sm">Financial Health Score</h4>
            <p className="text-xs text-slate-400">Grade: <span className="font-extrabold text-cyan-400">{healthData ? healthData.grade : "Good"}</span></p>
          </div>
          <span className="text-4xl font-black text-gradient-cyan">
            {healthData ? `${healthData.score}/100` : "80/100"}
          </span>
        </div>

        <div className="glass-card rounded-3xl p-6 border border-amber-500/20 flex flex-col justify-between gap-3 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h4 className="font-extrabold text-white text-sm">ML Anomaly Detection</h4>
              <p className="text-xs text-slate-400">
                {anomalies.length > 0 ? `Flagged ${anomalies.length} transaction(s) deviating from behavior.` : "Zero transaction outliers flagged."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fetchDashboardData(true)}
                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#111C2E] hover:bg-[#263449] text-[#94A3B8] hover:text-[#F8FAFC] border border-[#263449] transition cursor-pointer"
                title="Re-scan transactions for anomalies"
              >
                🔄 Re-Scan
              </button>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                anomalies.length > 0 ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
              }`}>
                {anomalies.length > 0 ? `${anomalies.length} Outliers` : "Active Telemetry"}
              </span>
            </div>
          </div>

          {anomalies.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10 max-h-44 overflow-y-auto">
              {anomalies.map((a, idx) => (
                <div key={a.id || idx} className="rounded-xl bg-[#111C2E] border border-rose-500/25 px-3 py-2 text-xs flex justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-rose-300">{a.category}</span>
                      {a.date && (
                        <span className="text-[10px] text-[#94A3B8]">
                          {new Date(a.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      )}
                    </div>
                    <p className="text-xxs text-[#94A3B8] mt-0.5">{a.reason}</p>
                  </div>
                  <span className="font-black text-rose-400 shrink-0">{formatCurrency(a.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Explainable Financial Health Score (XAI) & What-If Simulator */}
      <HealthScoreXAI healthData={healthData} />

      {/* AI Insights */}
      <div className="glass-card rounded-3xl p-6 border border-slate-800/80 space-y-4">
        <div className="flex justify-between items-center border-b border-slate-800/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🧠</span>
            <h4 className="font-extrabold text-white text-sm">AI Advisor Insights</h4>
          </div>
          <span className="flex items-center gap-1.5 text-xxs font-extrabold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            AI Active
          </span>
        </div>

        {insightsLoading ? (
          <p className="text-xs text-slate-400">Querying AI Engine...</p>
        ) : insights.length === 0 ? (
          <p className="text-xs text-slate-400">Log transactions to generate personalized insights.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {insights.map((insight, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-[#0b0f17] border border-slate-800 text-xs text-slate-300 font-medium leading-relaxed">
                💡 {insight}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Charts or Empty State */}
      {transactions.length === 0 ? (
        <div className="rounded-3xl glass-card p-10 text-center border border-slate-800/80 space-y-4">
          <div className="mx-auto w-14 h-14 bg-cyan-500/10 text-cyan-400 rounded-2xl flex items-center justify-center text-2xl">
            📊
          </div>
          <h3 className="text-lg font-extrabold text-white">No Transactions Recorded Yet</h3>
          <p className="text-slate-400 text-xs max-w-md mx-auto">
            Add your income and expense transactions to unlock real-time cashflow telemetry, spending distribution, and ML forecasts.
          </p>
          <Link
            to="/transactions"
            className="inline-block rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold px-5 py-2.5 text-xs shadow-md glow-cyan transition"
          >
            + Add First Transaction
          </Link>
        </div>
      ) : (
        /* Recharts Grid */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="glass-card rounded-3xl p-6 border border-slate-800/80 lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-extrabold text-white">Monthly Cashflow Telemetry</h3>
              {forecastData?.forecast?.next_month && (
                <span className="text-xxs font-extrabold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
                  🔮 Next Est ({forecastData.forecast.next_month}): {formatCurrency(forecastData.forecast.predicted_amount || forecastData.forecast.predicted_expense || 0)}
                </span>
              )}
            </div>
            <div className="h-72">
              {combinedMonthlyData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 font-medium">
                  No monthly cashflow data to chart yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={combinedMonthlyData}>
                    <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={{ backgroundColor: "#111C2E", borderColor: "#263449", borderRadius: "12px", color: "#F8FAFC" }} />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name="Expenses" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="glass-card rounded-3xl p-6 border border-slate-800/80 space-y-4 flex flex-col justify-between">
            <h3 className="text-sm font-extrabold text-white">Category Allocation</h3>
            <div className="h-56 relative flex items-center justify-center">
              {categoryData.length === 0 ? (
                <p className="text-xs text-slate-500 font-medium">No expense categories logged yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryData} cx="50%" cy="50%" innerRadius={55} outerRadius={75} paddingAngle={4} dataKey="value">
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val)} contentStyle={{ backgroundColor: "#0b0f17", borderColor: "#334155", borderRadius: "12px", color: "#fff" }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xxs font-bold text-slate-400">
              {categoryData.map((item, idx) => (
                <div key={item.name} className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                  <span className="truncate">{item.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Dashboard;