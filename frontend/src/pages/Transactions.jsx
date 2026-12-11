import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../api/config";
import { useAppData } from "../context/AppDataContext";

function Transactions() {
  const { invalidateFinancialCaches } = useAppData();
  const [transactions, setTransactions] = useState([]);
  const [anomalyIds, setAnomalyIds] = useState({});
  const [anomalyPopup, setAnomalyPopup] = useState(null);
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [isEssential, setIsEssential] = useState(true);
  const [suggestedCategory, setSuggestedCategory] = useState("");


  // Filter States
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Categories lists
  const expenseCategories = [
    "Food",
    "Transport",
    "Rent",
    "Shopping",
    "Bills",
    "Entertainment",
    "Healthcare",
    "Education",
    "Others",
  ];

  const incomeCategories = ["Salary", "Investment", "Gift", "Refund", "Others"];

  // Helper to fetch authorization config
  const getAuthConfig = () => {
    const token = localStorage.getItem("token");
    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API_BASE_URL}/api/transactions`,
        getAuthConfig()
      );
      if (response.data.success) {
        setTransactions(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  };

  const fetchAnomalies = async (createdTx = null) => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/ai/anomalies`, getAuthConfig());
      if (res.data.success) {
        const list = res.data.anomalies || [];
        const map = {};
        list.forEach((a) => {
          if (a.id) map[a.id] = a;
        });
        setAnomalyIds(map);

        if (createdTx) {
          const matched =
            list.find((a) => a.id === createdTx._id) ||
            list.find(
              (a) =>
                Number(a.amount) === Number(createdTx.amount) &&
                a.category === createdTx.category &&
                (a.date || "").slice(0, 10) === (createdTx.date || "").slice(0, 10)
            );
          if (matched) {
            setAnomalyPopup(matched);
          }
        }
      }
    } catch (err) {
      console.error("Failed to check anomalies:", err);
    }
  };

  useEffect(() => {
    fetchTransactions();
    fetchAnomalies();
  }, []);

  // Sync category default on type switch
  useEffect(() => {
    if (type === "expense") {
      setCategory("Food");
    } else {
      setCategory("Salary");
    }
  }, [type]);

  // Debounced ML classification: directly updates category based on description
  useEffect(() => {
    if (!description.trim() || description.length < 3) {
      setSuggestedCategory("");
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/ai/classify`,
          { description, type },
          getAuthConfig()
        );
        if (response.data.success && response.data.category) {
          const suggested = response.data.category;
          const currentCategories = type === "expense" ? expenseCategories : incomeCategories;
          const matchedCat = currentCategories.find(
            (cat) => cat.toLowerCase() === suggested.toLowerCase()
          );
          if (matchedCat) {
            setCategory(matchedCat);
            setSuggestedCategory(matchedCat);
          } else {
            setSuggestedCategory("");
          }
        } else {
          setSuggestedCategory("");
        }
      } catch (err) {
        console.error("Failed to classify description:", err);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [description, type]);

  const handleApplySuggestion = () => {
    if (suggestedCategory) {
      setCategory(suggestedCategory);
      setSuggestedCategory("");
    }
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
      return setError("Please enter a valid positive amount");
    }

    try {
      const payload = {
        type,
        amount: parseFloat(amount),
        category,
        description,
        date,
        isEssential: type === "expense" ? isEssential : true, // Income is always essential contextually
      };

      const response = await axios.post(
        `${API_BASE_URL}/api/transactions`,
        payload,
        getAuthConfig()
      );

      if (response.data.success) {
        const createdTx = response.data.data;
        setSuccess(response.data.message || "Transaction added successfully!");
        setTransactions([createdTx, ...transactions]);
        invalidateFinancialCaches();
        fetchAnomalies(createdTx);
        // Reset form
        setAmount("");
        setDescription("");
        setDate(new Date().toISOString().split("T")[0]);
        setIsEssential(true);
        setSuggestedCategory("");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create transaction");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this transaction?")) return;

    setError("");
    setSuccess("");

    try {
      const response = await axios.delete(
        `${API_BASE_URL}/api/transactions/${id}`,
        getAuthConfig()
      );

      if (response.data.success) {
        setSuccess("Transaction deleted successfully!");
        setTransactions(transactions.filter((item) => item._id !== id));
        invalidateFinancialCaches();
        fetchAnomalies();
      }
    } catch (err) {
      setError("Failed to delete transaction");
    }
  };

  // Filter & Search Logic
  const filteredTransactions = transactions.filter((item) => {
    const matchesType = filterType === "all" || item.type === filterType;
    const matchesCategory = filterCategory === "all" || item.category === filterCategory;
    const matchesSearch =
      searchTerm === "" ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesCategory && matchesSearch;
  });

  // Calculate totals
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  const netSavings = totalIncome - totalExpense;

  const allCategories = Array.from(new Set([...expenseCategories, ...incomeCategories]));

  return (
    <div className="max-w-6xl mx-auto space-y-8 px-4 sm:px-6 pt-4">
      {/* Anomaly Warning Popup Modal */}
      {anomalyPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#17263B] border border-rose-500/50 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300 flex items-center justify-center text-xl shrink-0">
                ⚠️
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-400">
                  ML Anomaly Alert
                </span>
                <h3 className="text-lg font-black text-[#F8FAFC]">
                  Unusual Transaction Detected
                </h3>
              </div>
            </div>

            <div className="rounded-2xl bg-[#111C2E] border border-[#263449] p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Category</span>
                <span className="font-bold text-[#F8FAFC]">{anomalyPopup.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Amount</span>
                <span className="font-black text-rose-400">₹{Number(anomalyPopup.amount).toLocaleString("en-IN")}</span>
              </div>
              <p className="pt-2 border-t border-[#263449] text-rose-300 font-semibold leading-relaxed">
                {anomalyPopup.reason}
              </p>
            </div>

            <div className="flex gap-3 pt-1">
              <Link
                to="/dashboard"
                className="flex-1 text-center rounded-xl bg-[#10B981] hover:bg-[#34D399] py-2.5 text-xs font-black text-[#0B1220] transition"
              >
                View on Dashboard
              </Link>
              <button
                type="button"
                onClick={() => setAnomalyPopup(null)}
                className="flex-1 rounded-xl bg-[#111C2E] hover:bg-[#263449] border border-[#263449] py-2.5 text-xs font-bold text-[#F8FAFC] transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#F8FAFC] tracking-tight">Transactions Hub</h1>
        <p className="mt-2 text-[#94A3B8]">Record, filter, and track your daily financial activities.</p>
      </div>

      {/* Notifications */}
      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-rose-300 text-sm font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 p-4 text-[#34D399] text-sm font-medium">
          {success}
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-[#17263B] p-6 shadow-lg border border-[#263449]">
          <p className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider">Total Income</p>
          <p className="mt-2 text-3xl font-black text-[#10B981]">₹{totalIncome.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl bg-[#17263B] p-6 shadow-lg border border-[#263449]">
          <p className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider">Total Expenses</p>
          <p className="mt-2 text-3xl font-black text-rose-400">₹{totalExpense.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl bg-[#17263B] p-6 shadow-lg border border-[#263449]">
          <p className="text-xs font-bold text-[#94A3B8] uppercase tracking-wider">Net Savings</p>
          <p className={`mt-2 text-3xl font-black ${netSavings >= 0 ? "text-[#34D399]" : "text-amber-400"}`}>
            ₹{netSavings.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Input Form Column */}
        <div className="rounded-2xl bg-[#17263B] p-6 shadow-lg border border-[#263449] h-fit space-y-6">
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Add Transaction</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Type selection */}
            <div>
              <label className="block text-sm font-semibold text-[#F8FAFC] mb-2">Transaction Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType("expense")}
                  className={`py-2 rounded-lg font-semibold border transition cursor-pointer text-center ${
                    type === "expense"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-sm"
                      : "bg-[#111C2E] text-[#94A3B8] border-[#263449] hover:text-[#F8FAFC]"
                  }`}
                >
                  Expense 💸
                </button>
                <button
                  type="button"
                  onClick={() => setType("income")}
                  className={`py-2 rounded-lg font-semibold border transition cursor-pointer text-center ${
                    type === "income"
                      ? "bg-[#10B981]/20 text-[#34D399] border-[#10B981]/40 shadow-sm"
                      : "bg-[#111C2E] text-[#94A3B8] border-[#263449] hover:text-[#F8FAFC]"
                  }`}
                >
                  Income 💰
                </button>
              </div>
            </div>

            {/* Amount input */}
            <div>
              <label className="block text-sm font-semibold text-[#F8FAFC] mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-[#263449] bg-[#111C2E] px-4 py-2 text-[#F8FAFC] placeholder:text-[#94A3B8] font-medium focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {/* Category dropdown */}
            <div>
              <label className="block text-sm font-semibold text-[#F8FAFC] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#263449] bg-[#111C2E] px-4 py-2 text-[#F8FAFC] font-medium focus:border-[#10B981] focus:outline-none cursor-pointer"
              >
                {type === "expense"
                  ? expenseCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))
                  : incomeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-semibold text-[#F8FAFC] mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Dinner at cafe, Monthly salary"
                className="w-full rounded-lg border border-[#263449] bg-[#111C2E] px-4 py-2 text-[#F8FAFC] placeholder:text-[#94A3B8] font-medium focus:border-[#10B981] focus:outline-none"
              />
              {suggestedCategory && (
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#34D399] bg-[#10B981]/15 border border-[#10B981]/30 rounded-md px-2.5 py-1 flex items-center gap-1.5">
                    <span>✨ ML Auto-Selected Category:</span> <strong>{suggestedCategory}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Date input */}
            <div>
              <label className="block text-sm font-semibold text-[#F8FAFC] mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#263449] bg-[#111C2E] px-4 py-2 text-[#F8FAFC] [color-scheme:dark] font-medium focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {/* Essential Checkbox (Only for Expense) */}
            {type === "expense" && (
              <div className="flex items-center gap-3 py-2">
                <input
                  type="checkbox"
                  id="isEssential"
                  checked={isEssential}
                  onChange={(e) => setIsEssential(e.target.checked)}
                  className="w-4 h-4 accent-[#10B981] rounded cursor-pointer"
                />
                <label htmlFor="isEssential" className="text-sm text-[#F8FAFC] font-semibold cursor-pointer select-none">
                  Mark as Essential Spending (Need)
                </label>
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              className="w-full mt-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] px-4 py-2.5 font-bold text-[#0B1220] transition duration-200 cursor-pointer glow-emerald"
            >
              Add Transaction
            </button>
          </form>
        </div>

        {/* History Column */}
        <div className="rounded-2xl bg-[#17263B] p-6 shadow-lg border border-[#263449] lg:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <h2 className="text-2xl font-bold text-[#F8FAFC]">History</h2>

            {/* Search Input */}
            <input
              type="text"
              placeholder="Search description/category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-1.5 rounded-lg border border-[#263449] bg-[#111C2E] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] font-medium focus:border-[#10B981] focus:outline-none w-full sm:w-64"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap gap-4 text-sm font-medium border-b border-[#263449] pb-4">
            <div>
              <span className="text-[#94A3B8] mr-2">Type:</span>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="bg-[#111C2E] px-3 py-1 rounded-lg border border-[#263449] text-[#F8FAFC] font-medium outline-none cursor-pointer"
              >
                <option value="all">All</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>

            <div>
              <span className="text-[#94A3B8] mr-2">Category:</span>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="bg-[#111C2E] px-3 py-1 rounded-lg border border-[#263449] text-[#F8FAFC] font-medium outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Transaction List */}
          {loading ? (
            <p className="text-center text-[#94A3B8] py-10 font-semibold">Loading transaction records...</p>
          ) : filteredTransactions.length === 0 ? (
            <p className="text-center text-[#94A3B8] py-10">No transactions match your search/filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-[#94A3B8] font-semibold border-b border-[#263449]">
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Description</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3 text-center">Essential</th>
                    <th className="pb-3 text-right">Amount</th>
                    <th className="pb-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263449]">
                  {filteredTransactions.map((item) => (
                    <tr key={item._id} className="text-[#F8FAFC] hover:bg-[#111C2E]/70 transition">
                      <td className="py-3.5 font-medium whitespace-nowrap text-[#94A3B8]">
                        {new Date(item.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-[#F8FAFC]">{item.description || "N/A"}</p>
                          {anomalyIds[item._id] && (
                            <span
                              title={anomalyIds[item._id].reason}
                              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/35"
                            >
                              ⚠️ Anomaly
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            item.type === "income"
                              ? "bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30"
                              : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3.5 text-center">
                        {item.type === "expense" ? (
                          item.isEssential ? (
                            <span className="text-xs font-bold text-[#38BDF8] bg-[#38BDF8]/15 px-2 py-0.5 rounded-md border border-[#38BDF8]/30">Need</span>
                          ) : (
                            <span className="text-xs font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-500/30">Want</span>
                          )
                        ) : (
                          <span className="text-[#94A3B8]">-</span>
                        )}
                      </td>
                      <td
                        className={`py-3.5 text-right font-bold text-base ${
                          item.type === "income" ? "text-[#34D399]" : "text-rose-400"
                        }`}
                      >
                        {item.type === "income" ? "+" : "-"}₹{item.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 text-center">
                        <button
                          onClick={() => handleDelete(item._id)}
                          className="text-[#94A3B8] hover:text-rose-400 transition p-1 cursor-pointer"
                          title="Delete Transaction"
                        >
                          <svg
                            className="w-5 h-5 inline"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Transactions;