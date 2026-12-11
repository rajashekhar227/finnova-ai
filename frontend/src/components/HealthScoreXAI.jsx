import { useState, useMemo } from "react";

const formatINR = (val) => {
  const num = Math.round(Number(val) || 0);
  return num < 0 ? `-₹${Math.abs(num).toLocaleString("en-IN")}` : `₹${num.toLocaleString("en-IN")}`;
};

function simulateHealthScore({
  totalIncome,
  totalExpense,
  nonEssentialExpenses,
  totalBudgetsCount,
  exceededBudgetsCount,
  goalsCount,
  averageGoalProgress,
}) {
  const safeIncome = Math.max(0, totalIncome);
  const safeExpense = Math.max(0, totalExpense);
  const balance = safeIncome - safeExpense;
  const savingsRate = safeIncome > 0 ? (balance / safeIncome) * 100 : 0;
  const nonEssentialRatio = safeExpense > 0 ? (Math.max(0, nonEssentialExpenses) / safeExpense) * 100 : 0;

  let savingsRateScore = 0;
  if (safeIncome > 0) {
    if (savingsRate >= 30) savingsRateScore = 30;
    else if (savingsRate >= 20) savingsRateScore = 20;
    else if (savingsRate >= 10) savingsRateScore = 10;
    else if (savingsRate >= 0) savingsRateScore = 5;
  }

  let budgetScore = 20;
  if (totalBudgetsCount > 0) {
    const exceededRatio = exceededBudgetsCount / totalBudgetsCount;
    if (exceededRatio === 0) budgetScore = 30;
    else if (exceededRatio <= 0.2) budgetScore = 20;
    else if (exceededRatio <= 0.5) budgetScore = 10;
    else budgetScore = 0;
  }

  let essentialScore = 20;
  if (safeExpense > 0) {
    if (nonEssentialRatio <= 30) essentialScore = 20;
    else if (nonEssentialRatio <= 50) essentialScore = 15;
    else if (nonEssentialRatio <= 70) essentialScore = 8;
    else essentialScore = 2;
  }

  let goalScore = 10;
  if (goalsCount > 0) {
    if (averageGoalProgress >= 80) goalScore = 20;
    else if (averageGoalProgress >= 50) goalScore = 15;
    else if (averageGoalProgress >= 20) goalScore = 10;
    else goalScore = 5;
  }

  const score = savingsRateScore + budgetScore + essentialScore + goalScore;
  let grade = "High Risk";
  if (score >= 80) grade = "Excellent";
  else if (score >= 60) grade = "Good";
  else if (score >= 40) grade = "Fair";

  return {
    score,
    grade,
    balance,
    savingsRate: Math.round(savingsRate),
    breakdown: {
      savingsRateScore,
      budgetScore,
      essentialScore,
      goalScore,
    },
  };
}

const FRIENDLY_LABELS = {
  savingsRate: "How Much You Save",
  budgetAdherence: "Staying Within Budget",
  discretionaryControl: "Needs vs. Wants Balance",
  goalProgress: "Savings Goals Progress",
};

function HealthScoreXAI({ healthData }) {
  const baseline = healthData?.xai?.baseline || {
    totalIncome: 0,
    totalExpense: 0,
    nonEssentialExpenses: 0,
    totalBudgetsCount: 0,
    exceededBudgetsCount: 0,
    goalsCount: 0,
    averageGoalProgress: 0,
  };

  const factors = healthData?.xai?.factors || [];

  // Bidirectional deltas so user can test both improvements AND stress scenarios (e.g. new EMI, income drop)
  const [incomeDelta, setIncomeDelta] = useState(0);
  const [expenseDelta, setExpenseDelta] = useState(0);
  const [simulatedGoalProgress, setSimulatedGoalProgress] = useState(
    baseline.goalsCount > 0 ? baseline.averageGoalProgress : 0
  );
  const [simulateBudgetActive, setSimulateBudgetActive] = useState(false);

  const minIncomeDelta = -Math.min(baseline.totalIncome, 30000);
  const minExpenseDelta = -baseline.totalExpense;
  const maxExpenseDelta = Math.max(40000, baseline.totalIncome);

  const simulated = useMemo(() => {
    const newIncome = Math.max(0, baseline.totalIncome + incomeDelta);
    const newExpense = Math.max(0, baseline.totalExpense + expenseDelta);
    // Any added discretionary/EMI expense increases non-essential share unless cut
    const newNonEssential = Math.max(0, baseline.nonEssentialExpenses + expenseDelta);
    const newGoalsCount = simulatedGoalProgress > 0 ? Math.max(1, baseline.goalsCount) : baseline.goalsCount;
    const newBudgetsCount = simulateBudgetActive
      ? Math.max(1, baseline.totalBudgetsCount)
      : baseline.totalBudgetsCount;
    const newExceededCount = simulateBudgetActive ? 0 : baseline.exceededBudgetsCount;

    return simulateHealthScore({
      totalIncome: newIncome,
      totalExpense: newExpense,
      nonEssentialExpenses: newNonEssential,
      totalBudgetsCount: newBudgetsCount,
      exceededBudgetsCount: newExceededCount,
      goalsCount: newGoalsCount,
      averageGoalProgress: simulatedGoalProgress,
    });
  }, [baseline, incomeDelta, expenseDelta, simulatedGoalProgress, simulateBudgetActive]);

  const currentScore = healthData?.score ?? 0;
  const currentBalance = baseline.totalIncome - baseline.totalExpense;
  const delta = simulated.score - currentScore;

  const handleReset = () => {
    setIncomeDelta(0);
    setExpenseDelta(0);
    setSimulatedGoalProgress(baseline.goalsCount > 0 ? baseline.averageGoalProgress : 0);
    setSimulateBudgetActive(false);
  };

  const applyPreset = (preset) => {
    handleReset();
    if (preset === "emergency") {
      setSimulatedGoalProgress(90);
      setSimulateBudgetActive(true);
    } else if (preset === "emi") {
      setExpenseDelta(Math.max(10000, Math.round(baseline.totalIncome * 0.45 / 500) * 500));
    } else if (preset === "incomeDrop") {
      setIncomeDelta(-Math.round((baseline.totalIncome * 0.35) / 500) * 500);
    } else if (preset === "overspend") {
      setExpenseDelta(Math.max(15000, Math.round(baseline.totalIncome * 0.7 / 500) * 500));
    }
  };

  if (!healthData) return null;

  const statusBadge = {
    optimal: { text: "Great", cls: "bg-[#10B981]/15 text-[#34D399] border-[#10B981]/35" },
    moderate: { text: "Can Improve", cls: "bg-amber-500/15 text-amber-300 border-amber-500/35" },
    risk: { text: "Needs Attention", cls: "bg-rose-500/15 text-rose-300 border-rose-500/35" },
  };

  const barFill = {
    optimal: "bg-[#10B981]",
    moderate: "bg-amber-400",
    risk: "bg-rose-400",
  };

  return (
    <div className="rounded-3xl bg-[#17263B] border border-[#263449] p-6 sm:p-8 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#263449] pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#F8FAFC] flex items-center gap-2">
            <span>🔍</span> Why Your Health Score Is {currentScore}/100
          </h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            See what makes up your score and test real-life decisions (like taking a new EMI, an income drop, or funding a goal).
          </p>
        </div>

        <span className="w-fit text-xs font-bold px-3 py-1 rounded-full bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30">
          Grade: {healthData.grade}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Score Breakdown */}
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#94A3B8]">
            Your Score Breakdown
          </h4>

          {factors.map((f) => {
            const pct = f.maxPoints > 0 ? Math.round((f.points / f.maxPoints) * 100) : 0;
            const badge = statusBadge[f.status] || statusBadge.moderate;
            return (
              <div
                key={f.key}
                className="rounded-2xl bg-[#111C2E] border border-[#263449] p-4 space-y-2"
              >
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#F8FAFC]">
                      {FRIENDLY_LABELS[f.key] || f.label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                      {badge.text}
                    </span>
                  </div>
                  <span className="text-sm font-black text-[#34D399]">
                    {f.points} / {f.maxPoints}
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#0B1220] border border-[#263449] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barFill[f.status]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {f.potentialGain > 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    <strong className="text-[#34D399]">Gain +{f.potentialGain} pts:</strong>{" "}
                    {f.counterfactual}
                  </p>
                ) : (
                  <p className="text-xs text-[#34D399]">
                    Full points earned here!
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Bidirectional What-If Simulator */}
        <div className="rounded-2xl bg-[#111C2E] border border-[#263449] p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-sm font-extrabold text-[#F8FAFC]">
                ✨ What-If Decision Simulator
              </h4>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-bold text-[#34D399] hover:text-[#10B981] cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Live Before -> After Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[#0B1220] border border-[#263449] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#94A3B8]">Current</span>
                <span className="text-xl font-black text-[#F8FAFC]">{currentScore}</span>
                <span className="block text-[10px] text-[#94A3B8]">{healthData.grade}</span>
              </div>

              <div
                className={`rounded-xl p-3 border ${
                  delta > 0
                    ? "bg-[#10B981]/15 border-[#10B981]/50"
                    : delta < 0
                    ? "bg-rose-500/15 border-rose-500/50"
                    : "bg-[#0B1220] border-[#263449]"
                }`}
              >
                <span className="block text-[10px] font-bold uppercase text-[#94A3B8]">Simulated</span>
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-xl font-black ${
                      delta > 0 ? "text-[#34D399]" : delta < 0 ? "text-rose-400" : "text-[#F8FAFC]"
                    }`}
                  >
                    {simulated.score}
                  </span>
                  {delta !== 0 && (
                    <span className={`text-[11px] font-black ${delta > 0 ? "text-[#34D399]" : "text-rose-400"}`}>
                      ({delta > 0 ? `+${delta}` : delta})
                    </span>
                  )}
                </div>
                <span className="block text-[10px] text-[#94A3B8]">{simulated.grade}</span>
              </div>

              <div className="rounded-xl bg-[#0B1220] border border-[#263449] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#94A3B8]">Monthly Savings</span>
                <span className={`text-sm font-black ${simulated.balance >= 0 ? "text-[#34D399]" : "text-rose-400"}`}>
                  {formatINR(simulated.balance)}
                </span>
                <span className="block text-[10px] text-[#94A3B8]">
                  Was {formatINR(currentBalance)}
                </span>
              </div>

              <div className="rounded-xl bg-[#0B1220] border border-[#263449] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#94A3B8]">Savings Rate</span>
                <span className={`text-xl font-black ${simulated.savingsRate >= 20 ? "text-[#34D399]" : "text-amber-400"}`}>
                  {simulated.savingsRate}%
                </span>
                <span className="block text-[10px] text-[#94A3B8]">Target &ge; 30%</span>
              </div>
            </div>

            {/* 1-Click Quick Scenarios */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-[#94A3B8]">Test a Real-Life Scenario:</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset("emergency")}
                  className="px-3 py-2 rounded-xl bg-[#17263B] hover:bg-[#10B981]/15 border border-[#263449] hover:border-[#10B981]/40 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer text-left"
                >
                  🛡️ Max Out Goals &amp; Budgets
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("emi")}
                  className="px-3 py-2 rounded-xl bg-[#17263B] hover:bg-amber-500/15 border border-[#263449] hover:border-amber-500/40 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer text-left"
                >
                  💳 Add New Monthly EMI
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("incomeDrop")}
                  className="px-3 py-2 rounded-xl bg-[#17263B] hover:bg-rose-500/15 border border-[#263449] hover:border-rose-500/40 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer text-left"
                >
                  📉 35% Income Drop Test
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("overspend")}
                  className="px-3 py-2 rounded-xl bg-[#17263B] hover:bg-rose-500/15 border border-[#263449] hover:border-rose-500/40 text-xs font-semibold text-[#F8FAFC] transition cursor-pointer text-left"
                >
                  🛍️ Heavy Lifestyle Spend
                </button>
              </div>
            </div>

            {/* Bidirectional Sliders */}
            <div className="space-y-4 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#F8FAFC]">Change Monthly Income</span>
                  <span className={incomeDelta >= 0 ? "text-[#34D399]" : "text-rose-400"}>
                    {incomeDelta >= 0 ? `+${formatINR(incomeDelta)}` : formatINR(incomeDelta)}
                  </span>
                </div>
                <input
                  type="range"
                  min={minIncomeDelta}
                  max={50000}
                  step={1000}
                  value={incomeDelta}
                  onChange={(e) => setIncomeDelta(Number(e.target.value))}
                  className="w-full h-2 bg-[#0B1220] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#F8FAFC]">Change Monthly Spending / New EMI</span>
                  <span className={expenseDelta <= 0 ? "text-[#34D399]" : "text-rose-400"}>
                    {expenseDelta > 0 ? `+${formatINR(expenseDelta)}` : formatINR(expenseDelta)}
                  </span>
                </div>
                <input
                  type="range"
                  min={minExpenseDelta}
                  max={maxExpenseDelta}
                  step={500}
                  value={expenseDelta}
                  onChange={(e) => setExpenseDelta(Number(e.target.value))}
                  className="w-full h-2 bg-[#0B1220] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-[#F8FAFC]">Savings Goal Progress</span>
                  <span className="text-[#34D399]">{simulatedGoalProgress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={simulatedGoalProgress}
                  onChange={(e) => setSimulatedGoalProgress(Number(e.target.value))}
                  className="w-full h-2 bg-[#0B1220] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
                />
              </div>

              <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0B1220] border border-[#263449] cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateBudgetActive}
                  onChange={(e) => setSimulateBudgetActive(e.target.checked)}
                  className="w-4 h-4 accent-[#10B981] rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#F8FAFC]">
                  Set &amp; stay within all monthly category budgets (+10 pts if none set)
                </span>
              </label>
            </div>
          </div>

          <p className="text-xs text-[#94A3B8] pt-3 border-t border-[#263449]">
            {delta > 0
              ? `Great move: your score improves by +${delta} pts to ${simulated.score}/100 (${simulated.grade}).`
              : delta < 0
              ? `Risk alert: this scenario drops your score by ${delta} pts to ${simulated.score}/100 (${simulated.grade}).`
              : "Click any scenario above or drag the sliders left/right to see how your score and monthly savings react."}
          </p>
        </div>
      </div>
    </div>
  );
}

export default HealthScoreXAI;
