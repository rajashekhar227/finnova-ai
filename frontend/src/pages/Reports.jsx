import { useState, useEffect, useCallback } from "react";
import { useAppData } from "../context/AppDataContext";

function Reports() {
  const current = new Date();
  const [selectedMonth, setSelectedMonth] = useState(current.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(current.getFullYear());
  const { reportsCache, fetchMonthlyReport } = useAppData();

  const cacheKey = `${selectedMonth}-${selectedYear}`;
  const cachedReport = reportsCache[cacheKey] || null;
  const [report, setReport] = useState(cachedReport);
  const [isLoading, setIsLoading] = useState(!cachedReport);
  const [error, setError] = useState("");

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  const years = [current.getFullYear() - 1, current.getFullYear(), current.getFullYear() + 1];

  const fetchReport = useCallback(
    async (month, year, force = false) => {
      const key = `${month}-${year}`;
      if (!force && reportsCache[key]) {
        setReport(reportsCache[key]);
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        setError("");
        const data = await fetchMonthlyReport(month, year, force);
        setReport(data);
      } catch (err) {
        console.error("Failed to load report:", err);
        setError("Unable to generate monthly financial report.");
      } finally {
        setIsLoading(false);
      }
    },
    [reportsCache, fetchMonthlyReport]
  );

  useEffect(() => {
    fetchReport(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear, fetchReport]);

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val) => `₹${(val || 0).toLocaleString("en-IN")}`;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16 px-4 sm:px-6 pt-4">
      
      {/* Top Controls Header (Hidden on Print) */}
      <div className="print:hidden flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-[#17263B] p-6 rounded-3xl border border-[#263449] shadow-lg">
        <div>
          <h1 className="text-3xl font-black text-[#F8FAFC] tracking-tight flex items-center gap-2">
            <span>📄</span> Intelligent Monthly Reports
          </h1>
          <p className="text-[#94A3B8] text-xs mt-1">
            Compile executive statements, category audits, and AI forecasts into printable PDFs.
          </p>
        </div>

        {/* Month / Year Selector & Print Button */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedMonth}
            onChange={(e) => {
              const m = Number(e.target.value);
              setSelectedMonth(m);
              fetchReport(m, selectedYear);
            }}
            className="rounded-xl border border-[#263449] bg-[#111C2E] px-3 py-2 text-xs font-bold text-[#F8FAFC] focus:outline-none focus:border-[#10B981] shadow-xxs cursor-pointer"
          >
            {months.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => {
              const y = Number(e.target.value);
              setSelectedYear(y);
              fetchReport(selectedMonth, y);
            }}
            className="rounded-xl border border-[#263449] bg-[#111C2E] px-3 py-2 text-xs font-bold text-[#F8FAFC] focus:outline-none focus:border-[#10B981] shadow-xxs cursor-pointer"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            className="rounded-xl bg-[#10B981] hover:bg-[#34D399] px-5 py-2 text-xs font-bold text-[#0B1220] transition shadow-sm cursor-pointer flex items-center gap-1.5 glow-emerald"
          >
            <span>🖨️</span> Print / Save PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-rose-300 text-xs font-semibold text-center print:hidden">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-3xl border border-[#263449] bg-[#17263B] p-12 text-center space-y-3 shadow-lg print:hidden">
          <div className="w-10 h-10 border-4 border-[#10B981] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-bold text-[#94A3B8]">Compiling executive financial report...</p>
        </div>
      ) : report ? (
        /* Printable Executive Statement Sheet */
        <div className="rounded-3xl border border-[#263449] bg-[#17263B] p-8 sm:p-12 shadow-xl space-y-8 print:bg-white print:text-slate-900 print:shadow-none print:border-none print:p-0 print:m-0 text-[#F8FAFC]">
          
          {/* Statement Branding & Metadata Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-2 border-[#263449] print:border-slate-900 pb-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black text-[#10B981] tracking-tight">FinNova AI</span>
                <span className="text-xxs font-bold uppercase tracking-wider bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30 px-2.5 py-0.5 rounded-full">
                  Executive Statement
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] mt-1 font-medium">Monthly Financial Audit & Performance Summary</p>
            </div>

            <div className="text-left sm:text-right text-xs space-y-1 font-medium text-[#94A3B8]">
              <p><strong className="text-[#F8FAFC] print:text-slate-900">Period:</strong> {report.reportHeader.statementPeriod}</p>
              <p><strong className="text-[#F8FAFC] print:text-slate-900">Statement ID:</strong> {report.reportHeader.statementId}</p>
              <p className="text-xxs text-[#94A3B8]">Generated on: {new Date(report.reportHeader.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
          </div>

          {/* Financial Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#111C2E] border border-[#263449] space-y-1">
              <span className="text-xxs font-extrabold text-[#94A3B8] uppercase tracking-wider">Total Income</span>
              <p className="text-xl font-extrabold text-[#10B981]">{formatCurrency(report.financialSummary.totalIncome)}</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#111C2E] border border-[#263449] space-y-1">
              <span className="text-xxs font-extrabold text-[#94A3B8] uppercase tracking-wider">Total Expenses</span>
              <p className="text-xl font-extrabold text-rose-400">{formatCurrency(report.financialSummary.totalExpenses)}</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#111C2E] border border-[#263449] space-y-1">
              <span className="text-xxs font-extrabold text-[#94A3B8] uppercase tracking-wider">Net Surplus</span>
              <p className={`text-xl font-extrabold ${report.financialSummary.netSavings >= 0 ? "text-[#34D399]" : "text-amber-400"}`}>
                {formatCurrency(report.financialSummary.netSavings)}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#10B981]/10 border border-[#10B981]/30 space-y-1">
              <span className="text-xxs font-extrabold text-[#34D399] uppercase tracking-wider">Health Score</span>
              <div className="flex items-center gap-2">
                <p className="text-xl font-extrabold text-[#F8FAFC]">{report.healthAssessment.score}/100</p>
                <span className="text-xxs font-bold text-[#34D399] uppercase">({report.healthAssessment.grade})</span>
              </div>
            </div>
          </div>

          {/* Category Spending Table */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#F8FAFC] print:text-slate-900 uppercase tracking-wider border-b border-[#263449] pb-2">
              Expense Category Distribution
            </h3>

            {report.categoryBreakdown.length === 0 ? (
              <p className="text-xs text-[#94A3B8] py-4 text-center">No expenses recorded for this statement period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#263449] bg-[#111C2E] text-[#94A3B8] font-extrabold">
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Total Amount</th>
                      <th className="py-2.5 px-3">% Share of Expenses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263449] font-medium">
                    {report.categoryBreakdown.map((item, idx) => (
                      <tr key={idx} className="hover:bg-[#111C2E]/60">
                        <td className="py-2.5 px-3 font-semibold text-[#F8FAFC] print:text-slate-800">{item.category}</td>
                        <td className="py-2.5 px-3 text-[#F8FAFC] print:text-slate-900 font-bold">{formatCurrency(item.amount)}</td>
                        <td className="py-2.5 px-3 text-[#34D399] font-bold">{item.percentage}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Budget Adherence Section */}
          {report.budgetAdherence && report.budgetAdherence.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[#F8FAFC] print:text-slate-900 uppercase tracking-wider border-b border-[#263449] pb-2">
                Monthly Category Budget Audit
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {report.budgetAdherence.map((b, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl border border-[#263449] bg-[#111C2E] flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-[#F8FAFC]">{b.category}</p>
                      <p className="text-xxs text-[#94A3B8]">Limit: {formatCurrency(b.limit)} • Spent: {formatCurrency(b.spent)}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xxs font-extrabold ${
                      b.isExceeded ? "bg-rose-500/20 text-rose-300 border border-rose-500/30" : "bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/30"
                    }`}>
                      {b.isExceeded ? "Exceeded" : `${b.usagePercentage}% Used`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Advisor Guidance Box */}
          {report.advisorInsights && report.advisorInsights.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#111C2E] border border-[#263449] space-y-3">
              <h4 className="font-extrabold text-[#34D399] text-xs flex items-center gap-2">
                <span>🧠</span> AI Advisor Recommendations
              </h4>
              <ul className="space-y-2">
                {report.advisorInsights.map((insight, idx) => (
                  <li key={idx} className="text-xs text-[#F8FAFC] flex items-start gap-2 leading-relaxed">
                    <span className="text-[#10B981] font-bold">•</span>
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ML Forecast Summary */}
          {report.forecast && report.forecast.predicted_amount > 0 && (
            <div className="p-4 rounded-2xl bg-[#111C2E] border border-[#38BDF8]/30 text-xs flex justify-between items-center">
              <div>
                <span className="font-extrabold text-[#38BDF8] block">Next Month Machine Learning Forecast</span>
                <span className="text-xxs text-[#94A3B8]">Projected expenditure for {report.forecast.next_month}</span>
              </div>
              <span className="text-base font-black text-[#F8FAFC]">{formatCurrency(report.forecast.predicted_amount)}</span>
            </div>
          )}

          {/* Statement Footer Signoff */}
          <div className="pt-6 border-t border-[#263449] text-center text-xxs text-[#94A3B8] space-y-1">
            <p>FinNova AI Personal Finance Assistant • Confidential Financial Record</p>
            <p>This report is generated for personal budgeting and financial literacy tracking.</p>
          </div>

        </div>
      ) : null}

    </div>
  );
}

export default Reports;
