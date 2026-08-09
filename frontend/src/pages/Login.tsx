import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Layers, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, PackageCheck, Receipt } from "lucide-react";
import { api, saveSession } from "../api";

export default function Login() {
  const [email, setEmail] = useState("admin@erp.local");
  const [password, setPassword] = useState("Admin@123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function performLogin(emailToUse: string, passwordToUse: string) {
    setError("");
    setLoading(true);
    try {
      const { token, user } = await api.login(emailToUse, passwordToUse);
      saveSession(token, user);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Failed to sign in. Please verify your credentials or seed database.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await performLogin(email, password);
  }

  function handleQuickDemo(demoEmail: string, demoPass: string) {
    setEmail(demoEmail);
    setPassword(demoPass);
    performLogin(demoEmail, demoPass);
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <Layers size={28} />
          </div>
          <h2>Mini ERP + CRM</h2>
          <p>Sign in to manage customers, inventory & sales challans</p>
        </div>

        {error && <div className="error-box">{error}</div>}

        <form onSubmit={handleSubmit}>
          <label>Email Address</label>
          <div style={{ position: "relative" }}>
            <Mail size={16} style={{ position: "absolute", left: 12, top: 14, color: "#94a3b8" }} />
            <input
              style={{ paddingLeft: 38 }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="user@erp.local"
              required
            />
          </div>

          <label>Password</label>
          <div style={{ position: "relative" }}>
            <Lock size={16} style={{ position: "absolute", left: 12, top: 14, color: "#94a3b8" }} />
            <input
              style={{ paddingLeft: 38 }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="••••••••"
              required
            />
          </div>

          <button className="btn" type="submit" disabled={loading} style={{ width: "100%", padding: "12px" }}>
            {loading ? "Signing in..." : (
              <>
                Sign in <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="demo-logins-section">
          <div className="demo-logins-title">
            <span>⚡ 1-Click Quick Demo Sign-in</span>
          </div>
          <div className="demo-grid">
            <button
              type="button"
              className="demo-chip"
              onClick={() => handleQuickDemo("admin@erp.local", "Admin@123")}
            >
              <div className="demo-chip-role">
                <span>Admin</span>
                <ShieldCheck size={14} color="#4f46e5" />
              </div>
              <div className="demo-chip-email">admin@erp.local</div>
            </button>

            <button
              type="button"
              className="demo-chip"
              onClick={() => handleQuickDemo("sales@erp.local", "Sales@123")}
            >
              <div className="demo-chip-role">
                <span>Sales</span>
                <UserCheck size={14} color="#10b981" />
              </div>
              <div className="demo-chip-email">sales@erp.local</div>
            </button>

            <button
              type="button"
              className="demo-chip"
              onClick={() => handleQuickDemo("warehouse@erp.local", "Warehouse@123")}
            >
              <div className="demo-chip-role">
                <span>Warehouse</span>
                <PackageCheck size={14} color="#f59e0b" />
              </div>
              <div className="demo-chip-email">warehouse@erp.local</div>
            </button>

            <button
              type="button"
              className="demo-chip"
              onClick={() => handleQuickDemo("accounts@erp.local", "Accounts@123")}
            >
              <div className="demo-chip-role">
                <span>Accounts</span>
                <Receipt size={14} color="#0284c7" />
              </div>
              <div className="demo-chip-email">accounts@erp.local</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
