import { useState } from "react";
import { Link } from "react-router-dom";

const CALCULATORS = [
  {
    id: "emi",
    title: "Loan EMI",
    subtitle: "Calculate monthly payments",
    icon: "🏦",
    badge: "DEBT & LOANS",
  },
  {
    id: "sip",
    title: "SIP",
    subtitle: "Estimate investment growth",
    icon: "📈",
    badge: "MUTUAL FUNDS",
  },
  {
    id: "compound",
    title: "Compound Interest",
    subtitle: "See how money compounds",
    icon: "⚡",
    badge: "WEALTH GROWTH",
  },
  {
    id: "budget",
    title: "Monthly Budget",
    subtitle: "Plan income and expenses",
    icon: "⚖️",
    badge: "50 / 30 / 20 RULE",
  },
  {
    id: "savings",
    title: "Savings",
    subtitle: "Reach your savings targets",
    icon: "🎯",
    badge: "GOAL PLANNER",
  },
  {
    id: "tax",
    title: "Income Tax",
    subtitle: "Estimate your tax liability",
    icon: "🧾",
    badge: "NEW VS OLD REGIME",
  },
];

const formatINR = (val) => `₹${Math.round(Number(val) || 0).toLocaleString("en-IN")}`;

function SliderField({ label, value, displayValue, min, max, step, onChange, hint }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center gap-2">
        <label className="text-xs font-bold text-[#F8FAFC]">{label}</label>
        <span className="text-sm font-black text-[#34D399]">{displayValue}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-[#111C2E] rounded-lg appearance-none cursor-pointer accent-[#10B981]"
      />
      {hint && <p className="text-xxs text-[#94A3B8]">{hint}</p>}
    </div>
  );
}

function NumberInputField({ label, value, min = 0, step = 500, onChange, suffix }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-[#F8FAFC]">{label}</label>
      <div className="relative flex items-center">
        <input
          type="number"
          min={min}
          step={step}
          value={value}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))}
          className="w-full rounded-xl bg-white border border-[#263449] px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#10B981] focus:outline-none"
        />
        {suffix && (
          <span className="absolute right-3 text-xs font-bold text-slate-500 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, highlight = false, tone = "default" }) {
  const toneClasses = {
    default: "bg-[#111C2E] border-[#263449] text-[#F8FAFC]",
    emerald: "bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]",
    rose: "bg-rose-500/10 border-rose-500/30 text-rose-300",
    amber: "bg-amber-500/10 border-amber-500/30 text-amber-300",
    cyan: "bg-gradient-to-br from-[#10B981]/25 to-[#34D399]/15 border-[#10B981]/50 text-[#34D399] glow-emerald",
  };

  return (
    <div className={`rounded-2xl p-5 border space-y-1.5 ${highlight ? toneClasses.cyan : toneClasses[tone]}`}>
      <span className="block text-xxs font-extrabold uppercase tracking-wider text-[#94A3B8]">
        {label}
      </span>
      <p className="text-2xl font-black tracking-tight">{value}</p>
      {sub && <p className="text-xxs text-[#94A3B8] font-medium">{sub}</p>}
    </div>
  );
}

function Calculators() {
  const [activeCalc, setActiveCalc] = useState("emi");

  // 1. Loan EMI State
  const [loanAmount, setLoanAmount] = useState(500000);
  const [loanRate, setLoanRate] = useState(9.5);
  const [loanYears, setLoanYears] = useState(5);

  const monthlyLoanRate = loanRate / 12 / 100;
  const loanMonths = loanYears * 12;
  const emi =
    monthlyLoanRate === 0
      ? loanAmount / loanMonths
      : (loanAmount * monthlyLoanRate * Math.pow(1 + monthlyLoanRate, loanMonths)) /
        (Math.pow(1 + monthlyLoanRate, loanMonths) - 1);
  const totalLoanPayment = emi * loanMonths;
  const totalLoanInterest = totalLoanPayment - loanAmount;
  const principalShare = totalLoanPayment > 0 ? Math.round((loanAmount / totalLoanPayment) * 100) : 0;

  // 2. SIP State
  const [sipMonthly, setSipMonthly] = useState(10000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  const sipMonths = sipYears * 12;
  const sipMonthlyRate = sipRate / 12 / 100;
  const sipTotalInvested = sipMonthly * sipMonths;
  const sipCorpus =
    sipMonthlyRate === 0
      ? sipTotalInvested
      : sipMonthly *
        ((Math.pow(1 + sipMonthlyRate, sipMonths) - 1) / sipMonthlyRate) *
        (1 + sipMonthlyRate);
  const sipGains = sipCorpus - sipTotalInvested;
  const sipInvestedShare = sipCorpus > 0 ? Math.round((sipTotalInvested / sipCorpus) * 100) : 0;

  // 3. Compound Interest State
  const [ciPrincipal, setCiPrincipal] = useState(100000);
  const [ciRate, setCiRate] = useState(8.5);
  const [ciYears, setCiYears] = useState(10);
  const [ciFreq, setCiFreq] = useState(4); // Quarterly default

  const ciAmount = ciPrincipal * Math.pow(1 + ciRate / 100 / ciFreq, ciFreq * ciYears);
  const ciInterest = ciAmount - ciPrincipal;
  const effectiveYield = (Math.pow(1 + ciRate / 100 / ciFreq, ciFreq) - 1) * 100;

  // 4. Monthly Budget State
  const [budgetIncome, setBudgetIncome] = useState(50000);
  const [budgetNeeds, setBudgetNeeds] = useState(22000);
  const [budgetWants, setBudgetWants] = useState(12000);
  const [budgetDebt, setBudgetDebt] = useState(4000);

  const budgetTotalOutflow = budgetNeeds + budgetWants + budgetDebt;
  const budgetSavings = budgetIncome - budgetTotalOutflow;
  const budgetSavingsRate = budgetIncome > 0 ? Math.round((budgetSavings / budgetIncome) * 100) : 0;

  // 5. Savings Target State
  const [savingsTarget, setSavingsTarget] = useState(300000);
  const [savingsInitial, setSavingsInitial] = useState(25000);
  const [savingsMonths, setSavingsMonths] = useState(24);
  const [savingsYield, setSavingsYield] = useState(6.5);

  const rSav = savingsYield / 12 / 100;
  const grownInitial = savingsInitial * Math.pow(1 + rSav, savingsMonths);
  const remainingGoal = Math.max(0, savingsTarget - grownInitial);
  const requiredMonthlySavings =
    remainingGoal === 0
      ? 0
      : rSav === 0
      ? remainingGoal / savingsMonths
      : (remainingGoal * rSav) / (Math.pow(1 + rSav, savingsMonths) - 1);
  const totalSavingsContributions = savingsInitial + requiredMonthlySavings * savingsMonths;
  const savingsInterestEarned = Math.max(0, savingsTarget - totalSavingsContributions);

  // 6. Income Tax State (Indian Regimes)
  const [grossIncome, setGrossIncome] = useState(1200000);
  const [deductions80C, setDeductions80C] = useState(150000);
  const [deductions80D, setDeductions80D] = useState(25000);
  const [hraExemption, setHraExemption] = useState(60000);

  const computeNewRegimeTax = (income) => {
    const taxable = Math.max(0, income - 75000);
    if (taxable <= 1200000) return 0; // Rebate u/s 87A up to ₹12L taxable
    let tax = 0;
    const slabs = [
      [400000, 0],
      [400000, 0.05],
      [400000, 0.1],
      [400000, 0.15],
      [400000, 0.2],
      [400000, 0.25],
      [Infinity, 0.3],
    ];
    let rem = taxable;
    for (const [limit, rate] of slabs) {
      const chunk = Math.min(rem, limit);
      tax += chunk * rate;
      rem -= chunk;
      if (rem <= 0) break;
    }
    return Math.round(tax * 1.04); // 4% Health & Education Cess
  };

  const computeOldRegimeTax = (income, d80c, d80d, hra) => {
    const totalDeductions = 50000 + Math.min(150000, d80c) + Math.min(100000, d80d) + hra;
    const taxable = Math.max(0, income - totalDeductions);
    if (taxable <= 500000) return 0; // Rebate u/s 87A
    let tax = 0;
    if (taxable > 1000000) {
      tax += (taxable - 1000000) * 0.3 + 112500;
    } else if (taxable > 500000) {
      tax += (taxable - 500000) * 0.2 + 12500;
    } else if (taxable > 250000) {
      tax += (taxable - 250000) * 0.05;
    }
    return Math.round(tax * 1.04);
  };

  const newRegimeTax = computeNewRegimeTax(grossIncome);
  const oldRegimeTax = computeOldRegimeTax(grossIncome, deductions80C, deductions80D, hraExemption);
  const bestTax = Math.min(newRegimeTax, oldRegimeTax);
  const taxSavingsDiff = Math.abs(newRegimeTax - oldRegimeTax);
  const recommendedRegime = newRegimeTax <= oldRegimeTax ? "New Tax Regime" : "Old Tax Regime";

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16 px-4 sm:px-6 bg-dot-grid">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 pt-4 border-b border-[#263449] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xxs font-bold uppercase tracking-widest text-[#34D399]">
              Planning & Simulation Suite
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#F8FAFC] tracking-tight">
            Financial <span className="text-gradient-emerald">Calculators</span>
          </h1>
          <p className="mt-1.5 text-[#94A3B8] text-xs sm:text-sm font-medium max-w-2xl">
            Make informed financial decisions with powerful, easy-to-use calculators.
          </p>
        </div>

        <Link
          to="/"
          className="w-fit rounded-xl bg-gradient-to-r from-[#10B981] to-[#34D399] hover:brightness-110 px-5 py-2.5 text-xs font-black text-[#0B1220] shadow-md glow-emerald transition flex items-center gap-2"
        >
          <span>⚡</span> Ask AI Advisor to Evaluate
        </Link>
      </div>

      {/* 6 Calculator Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CALCULATORS.map((calc) => {
          const isActive = activeCalc === calc.id;
          return (
            <button
              key={calc.id}
              type="button"
              onClick={() => setActiveCalc(calc.id)}
              className={`text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer flex items-start gap-4 ${
                isActive
                  ? "bg-[#17263B] border-[#10B981] shadow-lg glow-emerald"
                  : "bg-[#111C2E] border-[#263449] hover:border-[#10B981]/50 hover:bg-[#17263B]"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                  isActive
                    ? "bg-gradient-to-tr from-[#10B981] to-[#34D399] text-[#0B1220]"
                    : "bg-[#17263B] border border-[#263449]"
                }`}
              >
                {calc.icon}
              </div>
              <div className="space-y-1 min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#34D399]">
                  {calc.badge}
                </span>
                <h2 className="text-base font-extrabold text-[#F8FAFC]">{calc.title}</h2>
                <p className="text-xs text-[#94A3B8]">{calc.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Calculator Workspace */}
      <div className="glass-panel-luxury rounded-3xl border border-white/10 p-6 sm:p-8 shadow-2xl space-y-8">
        {/* 1. LOAN EMI */}
        {activeCalc === "emi" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>🏦</span> Loan EMI Calculator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Calculate monthly payments, total interest cost, and principal-to-interest split before taking a loan.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 space-y-5">
                <SliderField
                  label="Loan Amount"
                  value={loanAmount}
                  displayValue={formatINR(loanAmount)}
                  min={50000}
                  max={5000000}
                  step={25000}
                  onChange={setLoanAmount}
                />
                <SliderField
                  label="Interest Rate (p.a.)"
                  value={loanRate}
                  displayValue={`${loanRate}%`}
                  min={5}
                  max={24}
                  step={0.25}
                  onChange={setLoanRate}
                />
                <SliderField
                  label="Loan Tenure"
                  value={loanYears}
                  displayValue={`${loanYears} Years (${loanMonths} mos)`}
                  min={1}
                  max={30}
                  step={1}
                  onChange={setLoanYears}
                />
              </div>

              <div className="lg:col-span-3 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    label="Monthly EMI"
                    value={formatINR(emi)}
                    sub={`For ${loanMonths} months`}
                    highlight
                  />
                  <StatCard
                    label="Total Interest"
                    value={formatINR(totalLoanInterest)}
                    sub={`${100 - principalShare}% of total payment`}
                    tone="amber"
                  />
                  <StatCard
                    label="Total Payment"
                    value={formatINR(totalLoanPayment)}
                    sub="Principal + Interest"
                  />
                </div>

                <div className="bg-slate-900/60 p-4 rounded-2xl border border-white/5 space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-cyan-400">Principal ({principalShare}%)</span>
                    <span className="text-amber-400">Interest ({100 - principalShare}%)</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-amber-500/30 overflow-hidden flex">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
                      style={{ width: `${principalShare}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. SIP */}
        {activeCalc === "sip" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>📈</span> SIP Investment Calculator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Estimate how disciplined monthly mutual fund SIP investments grow over time.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 space-y-5">
                <SliderField
                  label="Monthly SIP Amount"
                  value={sipMonthly}
                  displayValue={formatINR(sipMonthly)}
                  min={500}
                  max={100000}
                  step={500}
                  onChange={setSipMonthly}
                />
                <SliderField
                  label="Expected Annual Return"
                  value={sipRate}
                  displayValue={`${sipRate}%`}
                  min={4}
                  max={22}
                  step={0.5}
                  onChange={setSipRate}
                  hint="Historical equity indices average ~10–12% long-term; returns are not guaranteed."
                />
                <SliderField
                  label="Investment Horizon"
                  value={sipYears}
                  displayValue={`${sipYears} Years`}
                  min={1}
                  max={35}
                  step={1}
                  onChange={setSipYears}
                />
              </div>

              <div className="lg:col-span-3 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    label="Total Invested"
                    value={formatINR(sipTotalInvested)}
                    sub={`${sipMonths} monthly deposits`}
                  />
                  <StatCard
                    label="Estimated Returns"
                    value={`+${formatINR(sipGains)}`}
                    sub="Compounded wealth gain"
                    tone="emerald"
                  />
                  <StatCard
                    label="Projected Value"
                    value={formatINR(sipCorpus)}
                    sub={`${sipTotalInvested > 0 ? (sipCorpus / sipTotalInvested).toFixed(1) : 0}x total invested`}
                    highlight
                  />
                </div>

                <div className="bg-slate-900/60 p-4 rounded-2xl border border-white/5 space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-300">Invested ({sipInvestedShare}%)</span>
                    <span className="text-emerald-400">Est. Gains ({100 - sipInvestedShare}%)</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-emerald-500/40 overflow-hidden flex">
                    <div
                      className="h-full bg-slate-400 transition-all duration-300"
                      style={{ width: `${sipInvestedShare}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. COMPOUND INTEREST */}
        {activeCalc === "compound" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>⚡</span> Compound Interest Calculator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                See how lump-sum capital multiplies with compounding frequency over time.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 space-y-5">
                <SliderField
                  label="Principal Amount"
                  value={ciPrincipal}
                  displayValue={formatINR(ciPrincipal)}
                  min={5000}
                  max={5000000}
                  step={5000}
                  onChange={setCiPrincipal}
                />
                <SliderField
                  label="Annual Interest Rate"
                  value={ciRate}
                  displayValue={`${ciRate}%`}
                  min={1}
                  max={25}
                  step={0.25}
                  onChange={setCiRate}
                />
                <SliderField
                  label="Time Period"
                  value={ciYears}
                  displayValue={`${ciYears} Years`}
                  min={1}
                  max={40}
                  step={1}
                  onChange={setCiYears}
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">Compounding Frequency</label>
                  <select
                    value={ciFreq}
                    onChange={(e) => setCiFreq(Number(e.target.value))}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value={12}>Monthly (12x / year)</option>
                    <option value={4}>Quarterly (4x / year)</option>
                    <option value={2}>Half-Yearly (2x / year)</option>
                    <option value={1}>Annually (1x / year)</option>
                  </select>
                </div>
              </div>

              <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  label="Principal"
                  value={formatINR(ciPrincipal)}
                  sub={`Effective yield: ${effectiveYield.toFixed(2)}% p.a.`}
                />
                <StatCard
                  label="Compound Interest"
                  value={`+${formatINR(ciInterest)}`}
                  sub={`${ciPrincipal > 0 ? Math.round((ciInterest / ciPrincipal) * 100) : 0}% growth`}
                  tone="emerald"
                />
                <StatCard
                  label="Maturity Value"
                  value={formatINR(ciAmount)}
                  sub={`After ${ciYears} years`}
                  highlight
                />
              </div>
            </div>
          </div>
        )}

        {/* 4. MONTHLY BUDGET */}
        {activeCalc === "budget" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>⚖️</span> Monthly Budget Planner
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Plan your monthly cashflow and compare your allocation against the 50/30/20 framework.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                <NumberInputField
                  label="Monthly Take-Home Income (₹)"
                  value={budgetIncome}
                  step={1000}
                  onChange={setBudgetIncome}
                />
                <NumberInputField
                  label="Essential Needs (Rent, Food, Bills)"
                  value={budgetNeeds}
                  step={500}
                  onChange={setBudgetNeeds}
                />
                <NumberInputField
                  label="Lifestyle Wants (Shopping, Dining)"
                  value={budgetWants}
                  step={500}
                  onChange={setBudgetWants}
                />
                <NumberInputField
                  label="Monthly Debt / EMI Payments"
                  value={budgetDebt}
                  step={500}
                  onChange={setBudgetDebt}
                />
              </div>

              <div className="lg:col-span-3 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    label="Total Expenses"
                    value={formatINR(budgetTotalOutflow)}
                    sub={`${budgetIncome > 0 ? Math.round((budgetTotalOutflow / budgetIncome) * 100) : 0}% of income`}
                    tone="amber"
                  />
                  <StatCard
                    label={budgetSavings >= 0 ? "Monthly Surplus" : "Monthly Deficit"}
                    value={formatINR(budgetSavings)}
                    sub={budgetSavings >= 0 ? "Available for savings" : "Spending exceeds income"}
                    tone={budgetSavings >= 0 ? "emerald" : "rose"}
                  />
                  <StatCard
                    label="Savings Rate"
                    value={`${budgetSavingsRate}%`}
                    sub={budgetSavingsRate >= 20 ? "Meets >= 20% target" : "Below 20% benchmark"}
                    highlight
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="rounded-2xl bg-slate-900/60 border border-white/5 p-4 space-y-1">
                    <span className="text-xxs font-bold uppercase text-cyan-400">Recommended Needs (50%)</span>
                    <p className="text-lg font-black text-white">{formatINR(budgetIncome * 0.5)}</p>
                    <p className="text-xxs text-slate-400">Your actual: {formatINR(budgetNeeds)}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-900/60 border border-white/5 p-4 space-y-1">
                    <span className="text-xxs font-bold uppercase text-amber-400">Recommended Wants (30%)</span>
                    <p className="text-lg font-black text-white">{formatINR(budgetIncome * 0.3)}</p>
                    <p className="text-xxs text-slate-400">Your actual: {formatINR(budgetWants)}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-900/60 border border-white/5 p-4 space-y-1">
                    <span className="text-xxs font-bold uppercase text-emerald-400">Recommended Savings (20%)</span>
                    <p className="text-lg font-black text-white">{formatINR(budgetIncome * 0.2)}</p>
                    <p className="text-xxs text-slate-400">Your actual: {formatINR(budgetSavings)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5. SAVINGS TARGET */}
        {activeCalc === "savings" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>🎯</span> Savings Target Calculator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Find the exact monthly deposit needed to reach your emergency fund or milestone goal on time.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 space-y-5">
                <SliderField
                  label="Target Savings Goal"
                  value={savingsTarget}
                  displayValue={formatINR(savingsTarget)}
                  min={25000}
                  max={5000000}
                  step={25000}
                  onChange={setSavingsTarget}
                />
                <SliderField
                  label="Current Saved Amount"
                  value={savingsInitial}
                  displayValue={formatINR(savingsInitial)}
                  min={0}
                  max={1000000}
                  step={5000}
                  onChange={setSavingsInitial}
                />
                <SliderField
                  label="Timeframe"
                  value={savingsMonths}
                  displayValue={`${savingsMonths} Months (${(savingsMonths / 12).toFixed(1)} yrs)`}
                  min={3}
                  max={120}
                  step={3}
                  onChange={setSavingsMonths}
                />
                <SliderField
                  label="Expected Yield (p.a.)"
                  value={savingsYield}
                  displayValue={`${savingsYield}%`}
                  min={0}
                  max={15}
                  step={0.5}
                  onChange={setSavingsYield}
                />
              </div>

              <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  label="Required Monthly Savings"
                  value={formatINR(requiredMonthlySavings)}
                  sub={`For ${savingsMonths} months`}
                  highlight
                />
                <StatCard
                  label="Total Contributions"
                  value={formatINR(totalSavingsContributions)}
                  sub="Initial + monthly deposits"
                />
                <StatCard
                  label="Interest Contribution"
                  value={`+${formatINR(savingsInterestEarned)}`}
                  sub="Earned toward target"
                  tone="emerald"
                />
              </div>
            </div>
          </div>
        )}

        {/* 6. INCOME TAX */}
        {activeCalc === "tax" && (
          <div className="space-y-6">
            <div className="border-b border-white/5 pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <span>🧾</span> Indian Income Tax Estimator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Compare New vs. Old Tax Regime liabilities (including 4% Health & Education Cess). For filing decisions, consult a CA.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
              <div className="lg:col-span-2 space-y-4">
                <SliderField
                  label="Annual Gross Income"
                  value={grossIncome}
                  displayValue={formatINR(grossIncome)}
                  min={300000}
                  max={5000000}
                  step={50000}
                  onChange={setGrossIncome}
                />
                <NumberInputField
                  label="Section 80C Deductions (Old Regime, max ₹1.5L)"
                  value={deductions80C}
                  step={10000}
                  onChange={(v) => setDeductions80C(Math.min(150000, v))}
                />
                <NumberInputField
                  label="Section 80D Health Insurance (Old Regime)"
                  value={deductions80D}
                  step={5000}
                  onChange={(v) => setDeductions80D(Math.min(100000, v))}
                />
                <NumberInputField
                  label="HRA / Other Exemptions (Old Regime)"
                  value={hraExemption}
                  step={10000}
                  onChange={setHraExemption}
                />
              </div>

              <div className="lg:col-span-3 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    className={`rounded-2xl p-5 border space-y-2 ${
                      newRegimeTax <= oldRegimeTax
                        ? "bg-emerald-500/10 border-emerald-500/40"
                        : "bg-slate-900/70 border-white/10"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-extrabold text-white">New Tax Regime</span>
                      {newRegimeTax <= oldRegimeTax && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-xxs font-black">
                          Lower Tax
                        </span>
                      )}
                    </div>
                    <p className="text-3xl font-black text-white">{formatINR(newRegimeTax)}</p>
                    <p className="text-xxs text-slate-400">Includes ₹75,000 standard deduction & 87A rebate up to ₹12L taxable</p>
                  </div>

                  <div
                    className={`rounded-2xl p-5 border space-y-2 ${
                      oldRegimeTax < newRegimeTax
                        ? "bg-emerald-500/10 border-emerald-500/40"
                        : "bg-slate-900/70 border-white/10"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-extrabold text-white">Old Tax Regime</span>
                      {oldRegimeTax < newRegimeTax && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-xxs font-black">
                          Lower Tax
                        </span>
                      )}
                    </div>
                    <p className="text-3xl font-black text-white">{formatINR(oldRegimeTax)}</p>
                    <p className="text-xxs text-slate-400">Includes ₹50,000 standard deduction + your 80C/80D/HRA inputs</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard
                    label="Better Choice"
                    value={recommendedRegime}
                    sub={taxSavingsDiff > 0 ? `Saves ${formatINR(taxSavingsDiff)}/yr` : "Equal tax liability"}
                    highlight
                  />
                  <StatCard
                    label="Effective Tax Rate"
                    value={`${grossIncome > 0 ? ((bestTax / grossIncome) * 100).toFixed(1) : 0}%`}
                    sub="Under better regime"
                  />
                  <StatCard
                    label="Est. Monthly In-Hand"
                    value={formatINR((grossIncome - bestTax) / 12)}
                    sub="After estimated tax"
                    tone="emerald"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Calculators;
