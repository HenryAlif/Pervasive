import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout.jsx";
import { api } from "../api.js";
import "./DeviceLink.css";

// Device Link: connects the COM port and the MQTT broker to the same engine as Functional Test.
// Readings from either transport are evaluated on the server; this page only configures the
// connection and shows what arrived. The engine switch stops readings from being applied while
// keeping the log, so a live device can be observed without changing the pump.

const POLL_MS = 2000;

export default function DeviceLink() {
  const [state, setState] = useState(null);
  const [ports, setPorts] = useState({ ok: true, ports: [], error: null });
  const [portPath, setPortPath] = useState("");
  const [baudRate, setBaudRate] = useState(115200);
  const [mqttUrl, setMqttUrl] = useState("");
  const [log, setLog] = useState({ serial: [], mqtt: [] });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const s = await api.deviceLinkState();
      setState(s);
      const [serialLog, mqttLog] = await Promise.all([api.deviceLinkLog("serial"), api.deviceLinkLog("mqtt")]);
      setLog({ serial: serialLog, mqtt: mqttLog });
    } catch (err) {
      setMessage(err.message);
    }
  }

  useEffect(() => {
    refresh();
    api.deviceLinkPorts().then(setPorts).catch((err) => setPorts({ ok: false, ports: [], error: err.message }));
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  // Keep the form in step with the saved configuration, once it is known.
  useEffect(() => {
    if (!state) return;
    if (state.serial.path) setPortPath(state.serial.path);
    if (state.serial.baudRate) setBaudRate(state.serial.baudRate);
    if (state.mqtt.url) setMqttUrl(state.mqtt.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.serial.path, state?.mqtt.url]);

  async function run(action) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      await refresh();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const serialConnected = state?.serial.status === "connected";
  const mqttOn = state?.mqtt.enabled;

  return (
    <AppLayout>
      <div className="device-link">
        <header className="device-link__header">
          <h1>Device Link</h1>
          <p className="device-link__lead">
            Hubungkan perangkat (ESP32 atau mikrokontroler lain) lewat COM port atau MQTT. Pembacaan
            dievaluasi oleh mesin aturan yang sama dengan Functional Test.
          </p>
        </header>

        {message && <div className="device-link__alert" role="alert">{message}</div>}

        <div className="device-link__switch">
          <label>
            <input
              type="checkbox"
              checked={Boolean(state?.ingestEnabled)}
              disabled={busy || !state}
              onChange={(e) => run(() => api.setIngest(e.target.checked))}
            />
            <span>Terapkan pembacaan ke pompa</span>
          </label>
          <small>Bila dimatikan, pembacaan tetap dicatat di log tetapi tidak mengubah status atau alarm.</small>
        </div>

        <div className="device-link__grid">
          <section className="device-link__card" aria-labelledby="serial-title">
            <h2 id="serial-title">COM port (serial)</h2>
            <p className="device-link__status">
              Status: <strong data-status={state?.serial.status}>{state?.serial.status ?? "—"}</strong>
              {state?.serial.path && <> · {state.serial.path} @ {state.serial.baudRate} baud</>}
            </p>
            {!ports.ok && <p className="device-link__note">{ports.error}</p>}
            {ports.ok && ports.ports.length === 0 && (
              <p className="device-link__note">Tidak ada COM port terdeteksi pada komputer ini.</p>
            )}
            <div className="device-link__row">
              <label>
                Port
                <select value={portPath} onChange={(e) => setPortPath(e.target.value)} disabled={busy}>
                  <option value="">— pilih —</option>
                  {ports.ports.map((p) => (
                    <option key={p.path} value={p.path}>{p.path}{p.manufacturer ? ` (${p.manufacturer})` : ""}</option>
                  ))}
                </select>
              </label>
              <label>
                Baud
                <input type="number" min="300" max="921600" value={baudRate} onChange={(e) => setBaudRate(Number(e.target.value))} disabled={busy} />
              </label>
            </div>
            <div className="device-link__actions">
              <button type="button" className="btn" disabled={busy || !portPath} onClick={() => run(() => api.serialConnect(portPath, baudRate))}>
                Hubungkan
              </button>
              <button type="button" className="btn btn--ghost" disabled={busy || !serialConnected} onClick={() => run(() => api.serialDisconnect())}>
                Putuskan
              </button>
            </div>
          </section>

          <section className="device-link__card" aria-labelledby="mqtt-title">
            <h2 id="mqtt-title">MQTT</h2>
            <p className="device-link__status">
              Status: <strong data-status={state?.mqtt.status}>{state?.mqtt.status ?? "—"}</strong>
              {state?.mqtt.embeddedBroker && <> · broker tertanam (port 1883)</>}
            </p>
            <p className="device-link__note">
              Topik: {(state?.topics ?? []).map((t) => <code key={t}>{t} </code>)}
            </p>
            <label className="device-link__field">
              URL broker (kosong = broker tertanam di port 1883)
              <input
                type="text"
                placeholder="mqtt://127.0.0.1:1883"
                value={mqttUrl}
                onChange={(e) => setMqttUrl(e.target.value)}
                disabled={busy}
              />
            </label>
            <div className="device-link__actions">
              <button type="button" className="btn" disabled={busy || mqttOn} onClick={() => run(() => api.setMqtt(true, mqttUrl))}>
                Aktifkan
              </button>
              <button type="button" className="btn btn--ghost" disabled={busy || !mqttOn} onClick={() => run(() => api.setMqtt(false, null))}>
                Nonaktifkan
              </button>
            </div>
            <p className="device-link__note">
              Pesan terakhir: {state?.mqtt.lastMessageAt ? new Date(state.mqtt.lastMessageAt).toLocaleTimeString() : "belum ada"} ·
              jumlah pesan: {state?.mqtt.messages ?? 0}
            </p>
          </section>
        </div>

        <section className="device-link__card" aria-labelledby="log-title">
          <h2 id="log-title">Log terakhir</h2>
          <div className="device-link__logs">
            {["serial", "mqtt"].map((channel) => (
              <div key={channel}>
                <h3>{channel === "serial" ? "COM port" : "MQTT"}</h3>
                <ul className="device-link__log">
                  {log[channel].slice(0, 30).map((entry, i) => (
                    <li key={i} data-level={entry.level}>
                      <time>{new Date(entry.at).toLocaleTimeString()}</time> <span>{entry.level}</span> {entry.text}
                    </li>
                  ))}
                  {log[channel].length === 0 && <li className="device-link__empty">Belum ada pesan.</li>}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
