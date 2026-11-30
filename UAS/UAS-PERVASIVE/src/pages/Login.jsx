import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./Login.css";

const assetPath = "/assets/login";

function FieldIcon({ src, className = "" }) {
  return (
    <img aria-hidden="true" className={`field-icon ${className}`} src={`${assetPath}/${src}`} />
  );
}

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const technicianId = String(form.get("technicianId") || "").trim();
    const password = String(form.get("password") || "");

    if (!technicianId || !password) {
      setMessage("Enter your Technician ID and password.");
      return;
    }

    setMessage("");
    setIsSubmitting(true);
    try {
      const account = await login(technicianId, password, rememberMe);
      setMessage(`Login successful. Welcome, ${account.role}.`);
      navigate("/dashboard");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <header className="login-header">
          <div className="brand-mark">
            <img src={`${assetPath}/866bc.svg`} alt="" />
          </div>
          <h1 id="login-title">PT Maju Teknik Industri</h1>
          <p>Industrial Equipment Monitoring Application</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <label className="form-field">
            <span>TECHNICIAN ID</span>
            <span className="input-shell">
              <FieldIcon src="87281.svg" />
              <input
                autoComplete="username"
                name="technicianId"
                placeholder="Enter ID..."
                aria-describedby="form-message"
              />
            </span>
          </label>

          <label className="form-field">
            <span>PASSWORD</span>
            <span className="input-shell">
              <FieldIcon src="257ae.svg" className="lock-icon" />
              <input
                autoComplete="current-password"
                name="password"
                placeholder="••••••••"
                type={showPassword ? "text" : "password"}
                aria-describedby="form-message"
              />
              <button
                className="visibility-button"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <img src={`${assetPath}/eea3a.svg`} alt="" />
              </button>
            </span>
          </label>

          <div className="form-options">
            <label className="remember-control">
              <span className={`checkbox ${rememberMe ? "is-checked" : ""}`}>
                <img src={`${assetPath}/b12da.svg`} alt="" />
                <span aria-hidden="true">✓</span>
              </span>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              Remember Me
            </label>
            <button
              className="forgot-button"
              type="button"
              onClick={() => setMessage("Contact your administrator to reset your password.")}
            >
              Forgot Password?
            </button>
          </div>

          <p
            className={`form-message ${message.startsWith("Login successful") ? "success" : ""}`}
            id="form-message"
            role="status"
            aria-live="polite"
          >
            {message}
          </p>

          <button className="login-button" type="submit" disabled={isSubmitting}>
            <span>{isSubmitting ? "Signing in..." : "Log In"}</span>
            <img src={`${assetPath}/d3302.svg`} alt="" />
          </button>
        </form>

        <p className="demo-hint">
          Demo accounts: <code>operator</code> / <code>engineer</code> / <code>manager</code>,
          password <code>1234</code>
        </p>
      </section>
    </main>
  );
}
