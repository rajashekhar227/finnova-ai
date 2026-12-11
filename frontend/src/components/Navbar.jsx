import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAppData } from "../context/AppDataContext";

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { clearAllCaches } = useAppData();
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem("token"));
  const [userName, setUserName] = useState("");

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem("token"));
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setUserName(user.name);
      } catch (e) {
        setUserName("");
      }
    } else {
      setUserName("");
    }
  }, [location]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    clearAllCaches();
    setIsLoggedIn(false);
    navigate("/");
  };

  const navLinks = [
    { path: "/", label: "AI Chatbot", icon: "🤖" },
    { path: "/dashboard", label: "Dashboard", icon: "📊" },
    { path: "/transactions", label: "Transactions", icon: "💸" },
    { path: "/budget", label: "Budget", icon: "⚖️" },
    { path: "/goals", label: "Goals", icon: "🎯" },
    { path: "/calculators", label: "Calculators", icon: "🧮" },
    { path: "/reports", label: "Reports", icon: "📄" },
  ];

  return (
    <nav className="print:hidden glass-nav sticky top-0 z-50 px-6 py-3.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#34D399] p-0.5 shadow-md glow-emerald group-hover:scale-105 transition duration-200">
            <div className="w-full h-full bg-[#0B1220] rounded-[10px] flex items-center justify-center text-sm font-bold text-[#34D399]">
              ⚡
            </div>
          </div>
          <span className="text-xl font-heading font-semibold text-[#F8FAFC] tracking-tight group-hover:text-[#34D399] transition">
            FinNova <span className="text-gradient-emerald">AI</span>
          </span>
        </Link>

        {/* Navigation Items */}
        <div className="flex items-center gap-4">
          {isLoggedIn ? (
            <>
              <div className="hidden lg:flex items-center gap-1 bg-[#111C2E] p-1.5 rounded-2xl border border-[#263449] shadow-inner">
                {navLinks.map((link) => {
                  const isActive = location.pathname === link.path;
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 ${
                        isActive
                          ? "bg-[#10B981] text-[#0B1220] shadow-md glow-emerald"
                          : "text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#17263B]"
                      }`}
                    >
                      <span className="text-xs">{link.icon}</span>
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="h-6 w-px bg-[#263449] hidden lg:block"></div>

              {/* User Pill & Logout */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-[#111C2E] px-3 py-1.5 rounded-xl border border-[#263449] text-xs font-semibold text-[#94A3B8]">
                  <div className="w-6 h-6 rounded-full bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/35 flex items-center justify-center font-bold text-xxs">
                    {userName ? userName.charAt(0).toUpperCase() : "U"}
                  </div>
                  <span className="hidden sm:inline text-[#F8FAFC]">{userName || "User"}</span>
                </div>

                <button
                  onClick={handleLogout}
                  className="rounded-xl bg-[#111C2E] hover:bg-rose-500/20 text-[#94A3B8] hover:text-rose-300 border border-[#263449] hover:border-rose-500/30 px-3.5 py-1.5 text-xs font-semibold transition duration-200 cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="px-4 py-2 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#10B981] hover:bg-[#34D399] px-5 py-2 text-xs font-semibold text-[#0B1220] shadow-md glow-emerald transition duration-200"
              >
                Get Started Free
              </Link>
            </div>
          )}
        </div>

      </div>
    </nav>
  );
}

export default Navbar;