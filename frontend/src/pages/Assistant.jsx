import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../api/config";
import { useAppData } from "../context/AppDataContext";

function Assistant() {
  const {
    chatMessages: messages,
    setChatMessages: setMessages,
    resetChatMessages,
    chatContext: contextData,
    fetchChatContext,
  } = useAppData();

  const [inputMessage, setInputMessage] = useState("");
  const [useContext, setUseContext] = useState(true);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesContainerRef = useRef(null);
  const hasMountedRef = useRef(false);

  const getAuthConfig = () => {
    const token = localStorage.getItem("token");
    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  useEffect(() => {
    fetchChatContext();
  }, [fetchChatContext]);

  // Auto scroll only inside the chat messages container (never jump the outer page)
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      container.scrollTop = container.scrollHeight;
      return;
    }
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || inputMessage;
    if (!text.trim()) return;

    setError("");
    if (!textToSend) setInputMessage("");

    // Add user message to state
    const newUserMessage = {
      sender: "user",
      text: text,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newUserMessage]);
    setIsLoading(true);

    try {
      const historyPayload = messages.map((m) => ({
        role: m.sender,
        content: m.text,
      }));

      const response = await axios.post(
        `${API_BASE_URL}/api/ai/chat`,
        {
          message: text,
          history: historyPayload,
          useContext: useContext,
        },
        getAuthConfig()
      );

      if (response.data.success) {
        setMessages((prev) => [
          ...prev,
          {
            sender: "assistant",
            text: response.data.text,
            timestamp: new Date(),
          },
        ]);
      }
    } catch (err) {
      console.error("Chat error:", err);
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
          "Failed to get response from AI service. Please make sure the backend server is running."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Suggestion list
  const suggestionChips = [
    "Evaluate my current monthly spending and savings rate.",
    "Can I afford a new ₹5,000 monthly EMI right now?",
    "Identify my biggest financial risks based on my expenses.",
    "Is my current emergency fund adequate for my expenses?",
  ];

  // Helper to parse and render basic markdown text safely
  const formatMarkdown = (text) => {
    if (!text) return "";

    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Fenced code blocks (```json ... ```)
    html = html.replace(
      /```(?:json)?\n([\s\S]*?)```/g,
      '<pre class="my-2 p-3 rounded-xl bg-[#0B1220] border border-[#263449] text-xs text-[#34D399] overflow-x-auto font-mono">$1</pre>'
    );

    // Inline code (`...`)
    html = html.replace(
      /`([^`]+)`/g,
      '<code class="px-1.5 py-0.5 rounded bg-[#111C2E] text-[#34D399] border border-[#263449] text-xs font-mono">$1</code>'
    );

    // Headings
    html = html.replace(
      /^### (.*?)$/gm,
      '<h4 class="text-sm font-bold text-[#34D399] mt-4 mb-1.5 border-b border-[#263449] pb-1">$1</h4>'
    );
    html = html.replace(
      /^## (.*?)$/gm,
      '<h3 class="text-base font-bold text-[#F8FAFC] mt-5 mb-2">$1</h3>'
    );
    html = html.replace(
      /^# (.*?)$/gm,
      '<h2 class="text-lg font-black text-[#F8FAFC] mt-6 mb-3">$1</h2>'
    );

    // Bold text (**text**)
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-[#34D399]">$1</strong>');

    // Bullet points & numbered lists
    const lines = html.split("\n");
    let listType = null;
    const processedLines = lines.map((line) => {
      const trimmed = line.trim();
      const isUnordered = trimmed.startsWith("- ") || trimmed.startsWith("* ");
      const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);

      if (isUnordered) {
        const content = trimmed.substring(2);
        let prefix = "";
        if (listType !== "ul") {
          if (listType) prefix += `</${listType}>`;
          listType = "ul";
          prefix += '<ul class="list-disc pl-5 my-2 space-y-1 text-slate-300">';
        }
        return `${prefix}<li>${content}</li>`;
      } else if (orderedMatch) {
        const content = orderedMatch[2];
        let prefix = "";
        if (listType !== "ol") {
          if (listType) prefix += `</${listType}>`;
          listType = "ol";
          prefix += '<ol class="list-decimal pl-5 my-2 space-y-1 text-slate-300">';
        }
        return `${prefix}<li>${content}</li>`;
      } else {
        let prefix = "";
        if (listType) {
          prefix = `</${listType}>`;
          listType = null;
        }
        return prefix + line;
      }
    });

    if (listType) {
      processedLines.push(`</${listType}>`);
    }

    html = processedLines.join("\n");
    html = html.replace(/\n\n/g, '</p><p class="mt-3">');
    html = html.replace(/\n/g, "<br />");

    return `<div class="leading-relaxed text-slate-200 text-sm space-y-2">${html}</div>`;
  };

  const clearChatHistory = () => {
    if (window.confirm("Are you sure you want to reset your conversation history?")) {
      resetChatMessages();
      setError("");
    }
  };

  const formatCurrency = (val) => `₹${val.toLocaleString("en-IN")}`;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16 px-4 sm:px-6 bg-dot-grid">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 pt-4 border-b border-[#263449] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]"></span>
            </span>
            <span className="text-xxs font-bold uppercase tracking-widest text-[#34D399]">Core Intelligent Interface</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#F8FAFC] tracking-tight">
            FinNova <span className="text-gradient-emerald">AI Advisor</span>
          </h1>
          <p className="mt-1 text-[#94A3B8] text-xs sm:text-sm font-medium max-w-2xl">
            Conversational personal finance intelligence. Ask questions, plan investments, optimize budgets, and audit transactions with AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-xl bg-[#17263B] hover:bg-[#111C2E] px-4 py-2.5 text-xs font-bold text-[#F8FAFC] border border-[#263449] hover:border-[#10B981]/50 transition shadow flex items-center gap-1.5"
          >
            <span>📊</span> Full Dashboard
          </Link>
          <button
            onClick={clearChatHistory}
            className="rounded-xl bg-[#17263B] hover:bg-rose-500/20 text-[#94A3B8] hover:text-rose-300 border border-[#263449] hover:border-rose-500/40 px-4 py-2.5 text-xs font-bold transition shadow cursor-pointer flex items-center gap-1.5"
          >
            <span>🧹</span> Reset Chat
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 p-4 text-rose-300 text-xs font-semibold flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError("")} className="text-rose-400 hover:text-white text-xs underline ml-4 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Chat Section */}
        <div className="lg:col-span-3 flex flex-col h-[75vh] bg-[#111C2E] rounded-3xl border border-[#263449] shadow-2xl overflow-hidden">
          
          {/* Messages Feed */}
          <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.map((msg, index) => {
              const isAssistant = msg.sender === "assistant";
              return (
                <div
                  key={index}
                  className={`flex gap-3.5 max-w-[88%] sm:max-w-[80%] ${
                    isAssistant ? "mr-auto" : "ml-auto flex-row-reverse"
                  }`}
                >
                  {/* Avatar Icon */}
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                      isAssistant
                        ? "bg-gradient-to-tr from-[#10B981] to-[#34D399] text-[#0B1220] font-black text-sm glow-emerald"
                        : "bg-[#17263B] text-[#34D399] border border-[#10B981]/35 text-xs font-bold"
                    }`}
                  >
                    {isAssistant ? "⚡" : "👤"}
                  </div>

                  {/* Bubble content */}
                  <div className="space-y-1">
                    <div
                      className={`rounded-2xl px-5 py-4 text-sm leading-relaxed shadow-lg ${
                        isAssistant
                          ? "bg-[#17263B] border border-[#263449] text-[#F8FAFC]"
                          : "bg-gradient-to-r from-[#10B981] to-[#34D399] text-[#0B1220] font-semibold shadow-md glow-emerald"
                      }`}
                    >
                      {isAssistant ? (
                        <div
                          dangerouslySetInnerHTML={{
                            __html: formatMarkdown(msg.text),
                          }}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      )}
                    </div>

                    {/* Timestamp */}
                    <p
                      className={`text-xxs font-medium text-[#94A3B8] px-1 ${
                        isAssistant ? "text-left" : "text-right"
                      }`}
                    >
                      {msg.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Loading / Typing indicator */}
            {isLoading && (
              <div className="flex gap-3.5 mr-auto items-center">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-tr from-[#10B981] to-[#34D399] text-[#0B1220] font-black text-sm glow-emerald">
                  ⚡
                </div>
                <div className="bg-[#17263B] border border-[#263449] rounded-2xl px-5 py-3.5 shadow-md flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#34D399] animate-bounce" style={{ animationDelay: "0ms" }}></span>
                  <span className="w-2 h-2 rounded-full bg-[#34D399] animate-bounce" style={{ animationDelay: "150ms" }}></span>
                  <span className="w-2 h-2 rounded-full bg-[#34D399] animate-bounce" style={{ animationDelay: "300ms" }}></span>
                  <span className="text-xs font-semibold text-[#94A3B8] ml-1">FinNova is thinking...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Suggestion Chips */}
          <div className="px-6 py-3 border-t border-[#263449] bg-[#0B1220]/70 flex gap-2 overflow-x-auto whitespace-nowrap scrollbar-none">
            {suggestionChips.map((chip, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(chip)}
                disabled={isLoading}
                className="px-3.5 py-1.5 rounded-full bg-[#17263B] border border-[#263449] text-xs font-semibold text-[#F8FAFC] hover:text-[#34D399] hover:border-[#10B981]/50 hover:bg-[#10B981]/10 transition duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                💡 {chip}
              </button>
            ))}
          </div>

          {/* Input Panel */}
          <div className="p-4 border-t border-[#263449] bg-[#0B1220]">
            <div className="flex gap-3 items-center">
              <textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about SIPs, Section 80C deductions, emergency funds, or your budget..."
                disabled={isLoading}
                rows={1}
                className="flex-1 rounded-2xl border border-[#263449] bg-[#17263B] px-4 py-3 text-sm text-[#F8FAFC] caret-[#34D399] font-medium placeholder:text-[#94A3B8] focus:border-[#10B981] focus:outline-none resize-none disabled:opacity-50 disabled:cursor-not-allowed max-h-24 scrollbar-thin transition"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={isLoading || !inputMessage.trim()}
                className="rounded-2xl bg-gradient-to-r from-[#10B981] to-[#34D399] hover:brightness-110 p-3.5 text-[#0B1220] font-bold transition shadow-md glow-emerald cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none shrink-0"
                title="Send Message"
              >
                <svg
                  className="w-5 h-5 transform rotate-90"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
              </button>
            </div>
            <p className="mt-2 text-xxs text-slate-500 px-1">
              Press <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">Enter</kbd> to send, <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">Shift + Enter</kbd> for a new line.
            </p>
          </div>
        </div>

        {/* Live Context Dashboard Sidebar */}
        <div className="space-y-6">
          
          {/* AI Settings / Context Toggle Card */}
          <div className="rounded-3xl bg-[#17263B] border border-[#263449] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[#F8FAFC] text-base flex items-center gap-2">
                <span>⚙️</span> Telemetry Sync
              </h3>
              <span className="text-xxs px-2 py-0.5 rounded bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30 font-bold">
                ACTIVE
              </span>
            </div>
            
            <div className="flex items-start gap-3 bg-[#111C2E] p-3 rounded-2xl border border-[#263449]">
              <input
                id="contextToggle"
                type="checkbox"
                checked={useContext}
                onChange={(e) => setUseContext(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-[#10B981] cursor-pointer"
              />
              <label htmlFor="contextToggle" className="text-xs font-semibold text-[#F8FAFC] select-none leading-snug cursor-pointer">
                Share Live Financial Context
                <span className="block font-medium text-[#94A3B8] text-xxs mt-0.5">
                  Allows AI to reference your live account balance, monthly expenses, and active budgets.
                </span>
              </label>
            </div>
          </div>

          {/* Context Snapshot Card */}
          {useContext && (
            <div className="rounded-3xl bg-[#17263B] border border-[#263449] p-6 shadow-xl space-y-5">
              <div className="flex justify-between items-center border-b border-[#263449] pb-3">
                <h4 className="font-bold text-[#F8FAFC] text-xs uppercase tracking-wider flex items-center gap-2">
                  <span>📡</span> Live Snapshot
                </h4>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]"></span>
                </span>
              </div>

              {contextData.loading ? (
                <p className="text-xs font-medium text-[#94A3B8] text-center py-4">
                  Fetching active snapshot...
                </p>
              ) : (
                <div className="space-y-4">
                  {/* Balance */}
                  <div className="bg-[#111C2E] p-3 rounded-2xl border border-[#263449]">
                    <span className="block text-xxs font-bold uppercase tracking-wider text-[#94A3B8]">Current Balance</span>
                    <span className={`text-lg font-black tracking-tight ${contextData.balance >= 0 ? "text-[#34D399]" : "text-rose-400"}`}>
                      {formatCurrency(contextData.balance)}
                    </span>
                  </div>

                  {/* Health Score */}
                  <div className="flex justify-between items-center text-xs bg-[#111C2E] p-3 rounded-2xl border border-[#263449]">
                    <span className="font-semibold text-[#94A3B8]">Health Score</span>
                    <span className="font-black px-2 py-0.5 rounded-lg bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/35">
                      {contextData.healthScore !== null ? `${contextData.healthScore}/100` : "N/A"}
                    </span>
                  </div>

                  {/* Monthly totals */}
                  <div className="space-y-1.5 bg-[#111C2E] p-3 rounded-2xl border border-[#263449] text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">Total Income</span>
                      <span className="font-bold text-[#34D399]">{formatCurrency(contextData.totalIncome)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">Total Expenses</span>
                      <span className="font-bold text-rose-400">{formatCurrency(contextData.totalExpenses)}</span>
                    </div>
                  </div>

                  {/* Budgets */}
                  <div className="space-y-2 pt-2 border-t border-[#263449]">
                    <div className="flex justify-between items-center">
                      <span className="block font-bold text-[#94A3B8] text-xxs uppercase tracking-wider">Active Budgets</span>
                      <Link to="/budget" className="text-xxs font-bold text-[#34D399] hover:text-[#10B981]">
                        Manage &rarr;
                      </Link>
                    </div>
                    {contextData.budgets.length === 0 ? (
                      <span className="text-xxs font-medium text-[#94A3B8] block">No monthly category limits set</span>
                    ) : (
                      <div className="max-h-28 overflow-y-auto space-y-1.5 divide-y divide-[#263449] pr-1">
                        {contextData.budgets.map((b, index) => (
                          <div key={index} className="flex justify-between text-xs py-1">
                            <span className="font-medium text-[#94A3B8] capitalize">{b.category}</span>
                            <span className="font-bold text-[#F8FAFC]">{formatCurrency(b.limit)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* JSON Financial Context Preview */}
                  {contextData.financialProfile && (
                    <div className="space-y-2 pt-2 border-t border-[#263449]">
                      <button
                        type="button"
                        onClick={() => setShowJsonPreview((prev) => !prev)}
                        className="w-full flex justify-between items-center text-xxs font-bold uppercase tracking-wider text-[#34D399] hover:text-[#10B981] cursor-pointer"
                      >
                        <span>Advisor JSON Payload</span>
                        <span>{showJsonPreview ? "Hide ▲" : "View ▼"}</span>
                      </button>
                      {showJsonPreview && (
                        <pre className="p-3 rounded-xl bg-[#0B1220] border border-[#263449] text-[11px] text-[#34D399] overflow-x-auto font-mono leading-relaxed">
                          {JSON.stringify(contextData.financialProfile, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}

                  {/* Quick Shortcut to Dashboard */}
                  <div className="pt-2">
                    <Link
                      to="/dashboard"
                      className="block w-full text-center rounded-xl bg-[#111C2E] hover:bg-[#10B981]/15 text-[#34D399] hover:text-[#F8FAFC] border border-[#263449] hover:border-[#10B981]/40 py-2.5 text-xs font-bold transition"
                    >
                      Open Full Analytics &rarr;
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Assistant;
