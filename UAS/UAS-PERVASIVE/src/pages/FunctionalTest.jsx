import { useEffect, useRef, useState } from "react";
import AppLayout from "../components/AppLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import { api } from "../api.js";
import { stepToward, reached, round } from "../utils/simulate.js";
import "./FunctionalTest.css";

const PARAMS = {
  temperature: { label: "Casing / Bearing Temperature", unit: "°C", decimals: 1, min: 0, max: 120, defaultStep: 0.5 },
  vibration_rms: { label: "Vibration RMS Velocity", unit: "mm/s", decimals: 2, min: 0, max: 10, defaultStep: 0.05 },
  discharge_pressure: { label: "Discharge Pressure", unit: "bar", decimals: 2, min: 0, max: 5, defaultStep: 0.05 },
  motor_current: { label: "Motor Current", unit: "A", decimals: 2, min: 0, max: 8, defaultStep: 0.05 },
};
const TICK_MS = 1000;

export default function FunctionalTest() {
  const { user } = useAuth();
  const { refresh } = useData();
  const pump = useDataPump();
  const [key, setKey] = useState("temperature");
  const [target, setTarget] = useState(72);
  const [step, setStep] = useState(PARAMS.temperature.defaultStep);
  const [current, setCurrent] = useState(null);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");
  const currentRef = useRef(null);
  const [durations, setDurations] = useState(null);

  const spec = PARAMS[key];

  // Duration counters come from the server (the engine owns the timing), polled while visible.
  useEffect(() => {
    let alive = true;
    const read = () => {
      if (document.hidden) return;
      api.functionalTestState().then((s) => { if (alive) setDurations(s.durations); }).catch(() => {});
    };
    read();
    const timer = setInterval(read, 1000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  // Start from the stored reading only when the chosen parameter changes. Depending on
  // `pump` here would reset the run after every step, because each step refreshes data.
  const pumpRef = useRef(pump);
  pumpRef.current = pump;
  useEffect(() => {
    setRunning(false);
    setStep(PARAMS[key].defaultStep);
  }, [key]);

  // Show the stored reading as the starting value. Re-read when the pump data arrives,
  // because the page can render before the data has loaded. Stop reading once a run starts,
  // so that a refresh during a run does not overwrite the running value.
  useEffect(() => {
    if (running || !pump) return;
    const stored = pump.detail?.metrics?.find((m) => m.key === key);
    const v = stored ? Number(stored.value) : null;
    currentRef.current = v;
    setCurrent(v);
  }, [key, pump, running]);

  // One tick = one step, written to the server. Stops on target or on error.
  // Latest refresh/user/spec, read inside the timer. Keeping them out of the dependency
  // list stops the interval from being recreated on every render (which would change the tempo).
  const latest = useRef({});
  latest.current = { refresh, user, spec, key };

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(async () => {
      const { refresh: doRefresh, user: who, spec: sp, key: k } = latest.current;
      const cur = currentRef.current;
      if (cur === null || !Number.isFinite(target)) return;
      const next = round(stepToward(cur, target, step), sp.decimals);
      try {
        await api.functionalTestStep(k, next);
        currentRef.current = next;
        setCurrent(next);
        setLog((l) => [`${new Date().toLocaleTimeString("en-GB")}  ${k} → ${next} ${sp.unit}`, ...l].slice(0, 200));
        await doRefresh();
        if (reached(next, target)) {
          setRunning(false);
          setLog((l) => [`${new Date().toLocaleTimeString("en-GB")}  reached target ${target} ${sp.unit}`, ...l]);
        }
      } catch (err) {
        setRunning(false);
        setError(err.message);
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [running, target, step]);

  async function handleReset() {
    setRunning(false);
    setError("");
    try {
      await api.functionalTestReset();
      setLog((l) => [`${new Date().toLocaleTimeString("en-GB")}  reset to demo data`, ...l]);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  const valid = Number.isFinite(target) && target >= spec.min && target <= spec.max && Number.isFinite(step) && step > 0 && step <= spec.max;

  return (
    <AppLayout>
      <header className="page-header">
        <div>
          <h1>Functional Test</h1>
          <p>Raise a pump reading gradually toward a target and watch the alarms respond.</p>
        </div>
      </header>

      <section className="ft-card">
        <div className="ft-grid">
          <label>
            Parameter
            <select value={key} onChange={(e) => setKey(e.target.value)} disabled={running}>
              {Object.entries(PARAMS).map(([k, p]) => (
                <option key={k} value={k}>{p.label}</option>
              ))}
            </select>
          </label>
          <label>
            Target ({spec.unit})
            <input type="number" step={spec.decimals === 1 ? 0.1 : 0.01} min={spec.min} max={spec.max}
              value={target} onChange={(e) => setTarget(Number(e.target.value))} disabled={running} />
          </label>
          <label>
            Step per second ({spec.unit})
            <input type="number" step={spec.decimals === 1 ? 0.1 : 0.01} min={0.01} max={spec.max}
              value={step} onChange={(e) => setStep(Number(e.target.value))} disabled={running} />
          </label>
        </div>

        <div className="ft-readout">
          <div>
            <span className="ft-label">Current</span>
            <strong>{current === null ? "—" : current}</strong> <small>{spec.unit}</small>
          </div>
          <div>
            <span className="ft-label">Target</span>
            <strong>{Number.isFinite(target) ? target : "—"}</strong> <small>{spec.unit}</small>
          </div>
          <div>
            <span className="ft-label">Pump status</span>
            <strong>{pump?.status ?? "—"}</strong>
          </div>
        </div>

        {durations && key === "temperature" && (
          <div className="ft-durations" aria-label="Duration counters">
            {[["R-01", "Warning > 55 °C"], ["R-02", "Critical > 70 °C"]].map(([rule, label]) => {
              const d = durations[rule];
              const pct = Math.min(100, (d.elapsedS / d.requiredS) * 100);
              return (
                <div key={rule} className="ft-duration">
                  <span className="ft-label">{rule} · {label}</span>
                  <div className="ft-bar" role="progressbar" aria-valuemin={0} aria-valuemax={d.requiredS} aria-valuenow={Math.min(d.elapsedS, d.requiredS)}>
                    <div style={{ width: `${pct}%` }} />
                  </div>
                  <small>
                    {d.active ? "counts toward status" : `${d.elapsedS.toFixed(1)} s of ${d.requiredS} s`}
                  </small>
                </div>
              );
            })}
          </div>
        )}

        <div className="ft-actions">
          <button type="button" onClick={() => setRunning(true)} disabled={running || !valid || current === null}>
            Start
          </button>
          <button type="button" className="secondary" onClick={() => setRunning(false)} disabled={!running}>
            Stop
          </button>
          <button type="button" className="danger" onClick={handleReset} disabled={running}>
            Reset to demo data
          </button>
        </div>

        {!valid && <p className="ft-error">Target must be within {spec.min}–{spec.max} {spec.unit}, and the step must be above 0.</p>}
        {error && <p className="ft-error">{error}</p>}

        <details className="ft-howto">
          <summary>Cara kerja</summary>
          <ol>
            <li>Start menaikkan nilai dari nilai tersimpan menuju target, satu langkah per detik, dan setiap langkah dikirim ke server.</li>
            <li>Server menilai setiap pembacaan dengan aturan yang sama dengan sensor sungguhan (R-01..R-05).</li>
            <li>R-01 (suhu &gt; 55 °C) harus bertahan minimal 3 detik sebelum dihitung; R-02 (suhu &gt; 70 °C) minimal 2 detik.</li>
            <li>Pembacaan yang kembali normal mengulang penghitung dari nol.</li>
            <li>Alarm dibuat sekali per aturan; bila alarm belum diakui, tidak dibuat lagi (anti-banjir).</li>
          </ol>
        </details>

        <div className="ft-log" aria-label="Test log">
          {log.length === 0 ? <p>No steps yet.</p> : log.map((line, i) => <div key={i}>{line}</div>)}
        </div>
      </section>
    </AppLayout>
  );
}

// The pump record from the derived equipment list (status is already computed from readings).
function useDataPump() {
  const { equipment } = useData();
  return equipment.find((e) => e.id === "P-101");
}
