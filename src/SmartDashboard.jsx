import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from "recharts";
import { CoreSpinLoader } from "./CoreSpinLoader.jsx";
import {
  Flame, Wind, Radar, Sun, Moon, Wifi, WifiOff,
  ShieldCheck, ShieldAlert, Bell, BellOff,
  Activity, Clock, AlertTriangle,
  CheckCircle, User, Eye, Thermometer,
  Download, Maximize2, Volume2, VolumeX,
  RefreshCw, TriangleAlert, Home, Zap
} from "lucide-react";

const FB_SENSOR = "https://alert-d1d64-default-rtdb.europe-west1.firebasedatabase.app/sensorData.json";
const FB_CMD = "https://alert-d1d64-default-rtdb.europe-west1.firebasedatabase.app/commands.json";
const API_KEY = "AIzaSyASvsO4j9-PnS-7BchOCW8daLWhLZC9WKg";

const GAS_DANGER = 2500;
const TEMP_WARN = 28;
const TEMP_DANGER = 35;
const LDR_DARK = 1500;
const ULTRA_NEAR = 50;
const SILENT_DUR = 10;

const ts = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pct = (v, lo, hi) => clamp(((v - lo) / (hi - lo)) * 100, 0, 100);

const theme = {
  primary: "#ff7e5f",
  accent: "#feb47b",
  destructive: "#e63946",
  success: "#4ade80",
  warning: "#fb923c",
  info: "#60a5fa",
};

function Dot({ on, color = theme.primary }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full transition-all duration-300"
      style={{
        background: on ? color : "var(--border)",
        boxShadow: on ? `0 0 8px ${color}` : "none",
        animation: on ? "pulse-dot 1.5s infinite" : "none"
      }}
    />
  );
}

function StatusBadge({ status, darkMode }) {
  const styles = {
    FIRE: { light: { bg: "#fce4e4", text: theme.destructive }, dark: { bg: "#3d1010", text: "#fca5a5" }, label: "FIRE ALERT" },
    GAS: { light: { bg: "#fef0e4", text: theme.warning }, dark: { bg: "#3d1a10", text: "#fdba74" }, label: "GAS LEAK" },
    OK: { light: { bg: "#e4f5e4", text: "#16a34a" }, dark: { bg: "#103d10", text: "#86efac" }, label: "SYSTEM OK" },
    LOADING: { light: { bg: "#e4e4f5", text: "#6366f1" }, dark: { bg: "#1a103d", text: "#a5b4fc" }, label: "CONNECTING" },
  };
  const s = styles[status] || styles.LOADING;
  return (
    <span className="px-3 py-1 rounded-full text-xs font-bold tracking-wider border"
      style={{
        background: darkMode ? s.dark.bg : s.light.bg,
        borderColor: darkMode ? s.dark.text : s.light.text,
        color: darkMode ? s.dark.text : s.light.text
      }}>
      {s.label}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, unit, sub, color = theme.primary, pulse = false, onClick }) {
  return (
    <motion.div
      whileHover={{ y: -4, boxShadow: `0 8px 32px ${color}33` }}
      onClick={onClick}
      className="relative overflow-hidden rounded-2xl p-5 cursor-default transition-colors"
      style={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        cursor: onClick ? "pointer" : "default"
      }}
    >
      {pulse && (
        <span
          className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full"
          style={{ background: color, boxShadow: `0 0 12px ${color}`, animation: "pulse-dot 1.2s infinite" }}
        />
      )}
      <div className="flex items-center gap-2.5 mb-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${color}18`, border: `1px solid ${color}33` }}>
          <Icon size={18} style={{ color }} />
        </div>
        <span className="text-[11px] tracking-widest uppercase" style={{ color: "var(--muted-foreground)" }}>{label}</span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-bold tabular-nums" style={{ color }}>{value}</span>
        {unit && <span className="text-sm" style={{ color: "var(--muted-foreground)" }}>{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 text-xs" style={{ color: "var(--muted-foreground)" }}>{sub}</div>}
    </motion.div>
  );
}

function TempGauge({ value }) {
  const pct_val = pct(value, 0, 60);
  const color = value >= TEMP_DANGER ? theme.destructive : value >= TEMP_WARN ? theme.warning : theme.success;
  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg viewBox="0 0 160 160" width="160" height="160">
        <circle cx="80" cy="80" r="68" fill="none" stroke="var(--border)" strokeWidth="14" />
        <circle
          cx="80" cy="80" r="68" fill="none"
          stroke={color} strokeWidth="14"
          strokeDasharray={`${(pct_val / 100) * 2 * Math.PI * 68 * 0.75} ${2 * Math.PI * 68}`}
          strokeLinecap="round"
          transform="rotate(135 80 80)"
          style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: "all 0.8s" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center flex-col">
        <span className="text-2xl font-bold leading-tight" style={{ color }}>{typeof value === "number" ? value.toFixed(1) : "--"}</span>
        <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>°C</span>
      </div>
    </div>
  );
}

function GasBar({ value }) {
  const p = pct(value, 0, 4000);
  const color = value > GAS_DANGER ? theme.destructive : value > 2000 ? theme.warning : theme.success;
  return (
    <div>
      <div className="flex justify-between mb-1.5">
        <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>GAS LEVEL</span>
        <span className="text-xs font-bold" style={{ color }}>{value > GAS_DANGER ? "DANGER" : "SAFE"}</span>
      </div>
      <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
        <motion.div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${theme.success}, ${color})`,
            boxShadow: `0 0 8px ${color}`
          }}
          animate={{ width: `${p}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
      <div className="flex justify-between mt-1 text-[11px]" style={{ color: "var(--muted-foreground)" }}>
        <span>0</span>
        <span style={{ color }}>Threshold: {GAS_DANGER}</span>
        <span>4000</span>
      </div>
    </div>
  );
}

function RadarPulse({ active, distance }) {
  return (
    <div className="relative w-[140px] h-[140px] mx-auto">
      {[1, 2, 3].map(i => (
        <motion.div
          key={i}
          className="absolute rounded-full border"
          style={{
            top: "50%", left: "50%",
            width: i * 40, height: i * 40,
            marginLeft: -i * 20, marginTop: -i * 20,
            borderColor: active ? theme.primary : "var(--border)",
          }}
          animate={active ? {
            scale: [1, 1.2, 1],
            opacity: [1 - i * 0.2, 0, 1 - i * 0.2],
            boxShadow: [`0 0 ${i * 4}px ${theme.primary}44`, `0 0 ${i * 8}px ${theme.primary}22`, `0 0 ${i * 4}px ${theme.primary}44`]
          } : {}}
          transition={{ repeat: Infinity, duration: 1 + i * 0.3 }}
        />
      ))}
      <div className="absolute inset-0 flex items-center justify-center flex-col">
        <Eye size={20} className="mx-auto mb-1" style={{ color: active ? theme.primary : "var(--border)" }} />
        <span className="text-base font-bold" style={{ color: active ? theme.primary : "var(--muted-foreground)" }}>
          {typeof distance === "number" ? `${distance.toFixed(0)}cm` : "--"}
        </span>
        <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>{active ? "DETECTED" : "CLEAR"}</span>
      </div>
    </div>
  );
}

function AlertOverlay({ type, onDismiss, onSilent }) {
  if (!type) return null;
  const cfg = {
    FIRE: { border: theme.destructive, title: "FIRE ALERT", msg: "Critical temperature detected! Possible fire emergency.", color: theme.destructive, showSilent: true, icon: "🔥" },
    GAS: { border: theme.warning, title: "GAS LEAK", msg: "Dangerous gas levels detected! Evacuate the area immediately.", color: theme.warning, showSilent: false, icon: "☣️" },
    PERSON: { border: theme.info, title: "PERSON DETECTED", msg: "Someone is at the door. Is it you?", color: theme.info, showSilent: true, icon: "👤" }
  };
  const c = cfg[type];
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1000] flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.85)", backdropFilter: "blur(6px)" }}
    >
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="rounded-2xl p-10 max-w-md w-[90%] text-center"
        style={{
          background: "var(--card)",
          border: `2px solid ${c.border}`,
          boxShadow: `0 0 60px ${c.border}55, inset 0 0 40px ${c.border}11`
        }}
      >
        <motion.div
          className="text-5xl mb-4"
          animate={{ y: [0, -6, 0] }}
          transition={{ repeat: Infinity, duration: 0.6 }}
        >
          {c.icon}
        </motion.div>
        <h2 className="text-2xl font-bold mb-2 tracking-widest" style={{ color: c.color }}>{c.title}</h2>
        <p className="mb-7 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>{c.msg}</p>
        <div className="flex gap-3 justify-center flex-wrap">
          {c.showSilent && (
            <motion.button
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={onSilent}
              className="px-6 py-2.5 rounded-lg border font-bold text-sm tracking-wider cursor-pointer"
              style={{ borderColor: c.color, background: `${c.color}22`, color: c.color }}
            >
              IT'S ME — SILENCE
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={onDismiss}
            className="px-6 py-2.5 rounded-lg border text-sm cursor-pointer"
            style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--muted-foreground)" }}
          >
            DISMISS
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function LogEntry({ log }) {
  const colors = { danger: theme.destructive, warning: theme.warning, success: theme.success, info: theme.info };
  const color = colors[log.type] || "var(--muted-foreground)";
  return (
    <motion.div
      initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
      className="flex items-start gap-2.5 p-2 pl-3 mb-1.5 rounded-r-lg text-xs"
      style={{ borderLeft: `2px solid ${color}`, background: `${color}08` }}
    >
      <span className="text-[11px] shrink-0 tabular-nums" style={{ color: "var(--muted-foreground)" }}>{log.time}</span>
      <span className="flex-1" style={{ color }}>{log.message}</span>
    </motion.div>
  );
}

const chartTooltipStyle = {
  background: "var(--card)", border: "1px solid var(--border)",
  borderRadius: 8, color: "var(--foreground)", fontSize: 12
};

export default function SmartDashboard() {
  const [data, setData] = useState(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [tempHist, setTempHist] = useState([]);
  const [gasHist, setGasHist] = useState([]);
  const [distHist, setDistHist] = useState([]);
  const [logs, setLogs] = useState([]);
  const [alert, setAlert] = useState(null);
  const [silentCd, setSilentCd] = useState(0);
  const [sending, setSending] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("sentinel-dark-mode");
    if (saved !== null) return saved === "true";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("sentinel-dark-mode", darkMode);
  }, [darkMode]);

  const addToast = useCallback((message, type = "info") => {
    const id = ++toastIdRef.current;
    setToasts(p => [...p, { id, message, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000);
  }, []);

  const playAlert = useCallback((type) => {
    if (!soundEnabled) return;
    try {
      if (!audioRef.current) {
        audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = type === "FIRE" ? 800 : type === "GAS" ? 600 : 440;
      osc.type = type === "FIRE" ? "sawtooth" : "square";
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch { }
  }, [soundEnabled]);

  const addLog = useCallback((message, type = "info") => {
    setLogs(p => [{ id: Date.now(), message, type, time: ts() }, ...p.slice(0, 49)]);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`${FB_SENSOR}?auth=${API_KEY}`);
      if (!res.ok) throw new Error();
      const d = await res.json();
      setConnected(true);
      setLoading(false);
      setLastUpdate(new Date());
      setData(d);

      const t = ts();
      setTempHist(p => [...p.slice(-24), { t, v: d.temperature ?? 0 }]);
      setGasHist(p => [...p.slice(-24), { t, v: d.gas ?? 0 }]);
      setDistHist(p => [...p.slice(-24), { t, v: Math.min(d.ultrasonic?.distance_cm ?? 200, 200) }]);

      const prev = prevStatusRef.current;
      if (d.status === "FIRE" && prev !== "FIRE") {
        setAlert("FIRE");
        addLog("FIRE ALERT! Temperature is critical", "danger");
        addToast("FIRE ALERT! Temperature critical!", "danger");
        playAlert("FIRE");
      } else if (d.status === "GAS" && prev !== "GAS") {
        setAlert("GAS");
        addLog("GAS LEAK detected above threshold", "warning");
        addToast("GAS LEAK detected!", "warning");
        playAlert("GAS");
      } else if (d.status === "OK" && (prev === "FIRE" || prev === "GAS")) {
        addLog("System returned to NORMAL state", "success");
      }

      if (d.ultrasonic?.personDetected && !prevPersonRef.current) {
        if (d.status === "OK") setAlert("PERSON");
        addLog(`Person detected — ${d.ultrasonic.distance_cm.toFixed(0)} cm away`, "info");
        addToast("Person detected at door!", "info");
        playAlert("PERSON");
      }
      prevStatusRef.current = d.status;
      prevPersonRef.current = d.ultrasonic?.personDetected ?? false;
    } catch {
      setConnected(false);
      setLoading(false);
    }
  }, [addLog, addToast, playAlert]);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 3000);
    return () => clearInterval(iv);
  }, [fetchData]);

  const sendCmd = async (cmd) => {
    setSending(true);
    try {
      await fetch(`${FB_CMD}?auth=${API_KEY}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cmd)
      });
      if (cmd.silentMode) {
        addLog("Silent Mode (It's Me) activated for 10 s", "info");
        addToast("Silent mode activated for 10s", "success");
        setAlert(null);
        setSilentCd(SILENT_DUR);
        if (cdRef.current) clearInterval(cdRef.current);
        cdRef.current = setInterval(() => {
          setSilentCd(p => { if (p <= 1) { clearInterval(cdRef.current); return 0; } return p - 1; });
        }, 1000);
      }
    } catch {
      addLog("Failed to send command", "danger");
      addToast("Failed to send command!", "danger");
    }
    setSending(false);
  };

  const exportLogs = () => {
    const text = logs.map(l => `[${l.time}] ${l.message}`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `security_log_${Date.now()}.txt`;
    a.click();
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setFullscreen(true);
    } else {
      document.exitFullscreen();
      setFullscreen(false);
    }
  };

  const temp = data?.temperature ?? "--";
  const gas = data?.gas ?? "--";
  const ldr = data?.ldr ?? "--";
  const isDark = data?.isDark ?? false;
  const status = data?.status ?? "LOADING";
  const dist = data?.ultrasonic?.distance_cm ?? "--";
  const person = data?.ultrasonic?.personDetected ?? false;

  const tempColor = typeof temp === "number"
    ? (temp >= TEMP_DANGER ? theme.destructive : temp >= TEMP_WARN ? theme.warning : theme.success)
    : "var(--muted-foreground)";
  const gasColor = typeof gas === "number"
    ? (gas > GAS_DANGER ? theme.destructive : theme.success)
    : "var(--muted-foreground)";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;900&family=Ubuntu+Mono:wght@400;700&family=Merriweather:wght@400;700&display=swap');
        body { margin: 0; background: var(--background); }
        * { box-sizing: border-box; }
        #root { width: 100%; max-width: 100%; text-align: left; border: none; min-height: 100vh; display: block; }
        @keyframes pulse-dot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.6;transform:scale(1.3)} }

        .scroll-thin::-webkit-scrollbar{width:4px}
        .scroll-thin::-webkit-scrollbar-track{background:var(--border)}
        .scroll-thin::-webkit-scrollbar-thumb{background:var(--muted-foreground);border-radius:2px}
      `}</style>

      {loading && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ background: "var(--background)" }}>
          <CoreSpinLoader />
        </div>
      )}

      <AnimatePresence>
        {alert && (
          <AlertOverlay
            type={alert}
            onDismiss={() => setAlert(null)}
            onSilent={() => sendCmd({ silentMode: true })}
          />
        )}
      </AnimatePresence>

      {/* Toasts */}
      <div className="fixed top-4 right-4 z-[999] flex flex-col gap-2 max-w-sm">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ x: 100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 100, opacity: 0 }}
              className="px-4 py-3 rounded-xl text-sm font-medium shadow-lg border"
              style={{
                background: t.type === "danger" ? "#fce4e4" : t.type === "warning" ? "#fef0e4" : t.type === "success" ? "#e4f5e4" : "#e4e4f5",
                borderColor: t.type === "danger" ? theme.destructive : t.type === "warning" ? theme.warning : t.type === "success" ? theme.success : theme.info,
                color: t.type === "danger" ? theme.destructive : t.type === "warning" ? theme.warning : t.type === "success" ? "#16a34a" : theme.info
              }}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="min-h-screen" style={{
        fontFamily: "var(--font-sans)",
        color: "var(--foreground)",
        background: "var(--background)"
      }}>
        {/* Header */}
        <motion.header
          initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="sticky top-0 z-50 px-4 sm:px-8 py-4 border-b flex items-center justify-between"
          style={{
            borderColor: "var(--border)",
            background: "var(--card)",
            backdropFilter: "blur(20px)"
          }}
        >
          <div className="flex items-center gap-3.5">
            <motion.div
              whileHover={{ rotate: 10, scale: 1.05 }}
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                boxShadow: `0 0 20px ${theme.primary}55`
              }}
            >
              <ShieldCheck size={22} color="#fff" />
            </motion.div>
            <div>
              <div className="text-lg font-black tracking-[3px]" style={{ color: "var(--foreground)" }}>SENTINEL</div>
              <div className="text-[10px] tracking-[4px]" style={{ color: "var(--muted-foreground)" }}>SECURITY COMMAND</div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <StatusBadge status={status} darkMode={darkMode} />
            <motion.button
              whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="hidden sm:flex items-center gap-1 text-[11px] tracking-wider cursor-pointer bg-transparent border-0"
              style={{ color: soundEnabled ? theme.success : "var(--muted-foreground)" }}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
              onClick={() => setDarkMode(!darkMode)}
              className="flex items-center gap-1 text-[11px] tracking-wider cursor-pointer bg-transparent border-0"
              style={{ color: "var(--muted-foreground)" }}
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            </motion.button>
            <div className="flex items-center gap-2">
              {connected
                ? <Wifi size={16} style={{ color: theme.success }} />
                : <WifiOff size={16} style={{ color: theme.destructive, animation: "pulse-dot 1s infinite" }} />}
              <span className="text-[11px] tracking-wider hidden sm:inline" style={{ color: connected ? theme.success : theme.destructive }}>
                {connected ? "LIVE" : "OFFLINE"}
              </span>
            </div>
            <span className="text-[11px] hidden sm:inline" style={{ color: "var(--muted-foreground)" }}>
              {lastUpdate ? `Updated: ${lastUpdate.toLocaleTimeString()}` : "Awaiting data..."}
            </span>
            <motion.button
              whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
              onClick={toggleFullscreen}
              className="cursor-pointer bg-transparent border-0"
              style={{ color: "var(--muted-foreground)" }}
            >
              <Maximize2 size={16} />
            </motion.button>
          </div>
        </motion.header>

        <div className="p-4 sm:p-7 max-w-[1400px] mx-auto">
          {/* Stat Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6"
          >
            <StatCard icon={Thermometer} label="Temperature" value={typeof temp === "number" ? temp.toFixed(1) : "--"} unit="°C"
              color={tempColor} pulse={typeof temp === "number" && temp >= TEMP_WARN}
              sub={typeof temp === "number" ? (temp >= TEMP_DANGER ? "CRITICAL" : temp >= TEMP_WARN ? "WARNING" : "SAFE") : ""}
            />
            <StatCard icon={Wind} label="Gas Level" value={typeof gas === "number" ? gas.toLocaleString() : "--"} unit="ppm"
              color={gasColor} pulse={typeof gas === "number" && gas > GAS_DANGER}
              sub={typeof gas === "number" ? (gas > GAS_DANGER ? "DANGER" : "SAFE") : ""}
            />
            <StatCard icon={Radar} label="Distance" value={typeof dist === "number" ? dist.toFixed(0) : "--"} unit="cm"
              color={person ? theme.info : theme.primary} pulse={person}
              sub={person ? "PERSON DETECTED" : "Zone clear"}
            />
            <StatCard icon={isDark ? Moon : Sun} label="Light Level" value={typeof ldr === "number" ? ldr.toLocaleString() : "--"}
              color={isDark ? "#818cf8" : theme.accent} sub={isDark ? "Night Mode" : "Daylight"}
            />
            <StatCard icon={Activity} label="System Status" value={status || "--"} color={
              status === "FIRE" ? theme.destructive : status === "GAS" ? theme.warning : status === "OK" ? theme.success : theme.primary
            } pulse={status === "FIRE" || status === "GAS"} />
            <StatCard icon={silentCd > 0 ? BellOff : Bell} label="Silent Mode" value={silentCd > 0 ? `${silentCd}s` : "OFF"}
              color={silentCd > 0 ? theme.warning : theme.primary}
              sub={silentCd > 0 ? "Auto-resetting..." : "Alarm active"}
              onClick={() => sendCmd({ silentMode: true })}
            />
          </motion.div>

          {/* Gauges Row */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
          >
            <div className="p-6 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="text-[11px] tracking-[3px] mb-4" style={{ color: "var(--muted-foreground)" }}>TEMPERATURE MONITOR</div>
              <TempGauge value={typeof temp === "number" ? temp : 0} />
              <div className="text-center mt-3 text-xs" style={{ color: "var(--muted-foreground)" }}>
                Threshold: {TEMP_WARN}°C warning / {TEMP_DANGER}°C danger
              </div>
            </div>

            <div className="p-6 rounded-2xl flex flex-col justify-center" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="text-[11px] tracking-[3px] mb-4" style={{ color: "var(--muted-foreground)" }}>GAS SENSOR</div>
              <div className="text-center mb-5">
                <span className="text-4xl font-bold tabular-nums" style={{ color: gasColor }}>
                  {typeof gas === "number" ? gas.toLocaleString() : "--"}
                </span>
                <span className="text-sm ml-1" style={{ color: "var(--muted-foreground)" }}>ADC</span>
              </div>
              {typeof gas === "number" && <GasBar value={gas} />}
              {typeof gas === "number" && gas > GAS_DANGER && (
                <motion.div
                  animate={{ opacity: [1, 0.5, 1] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  className="mt-4 p-2 rounded-lg text-xs text-center border"
                  style={{ background: "#fce4e4", borderColor: theme.destructive, color: theme.destructive }}
                >
                  EVACUATE AREA IMMEDIATELY
                </motion.div>
              )}
            </div>

            <div className="p-6 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="text-[11px] tracking-[3px] mb-4" style={{ color: "var(--muted-foreground)" }}>PROXIMITY SENSOR</div>
              <RadarPulse active={person} distance={typeof dist === "number" ? dist : null} />
              <div className="text-center mt-4 text-xs">
                {person
                  ? <span style={{ color: theme.info }}>Human presence confirmed</span>
                  : <span style={{ color: "var(--muted-foreground)" }}>Zone clear — no presence</span>}
              </div>
            </div>
          </motion.div>

          {/* Charts */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6"
          >
            <div className="p-5 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="flex items-center gap-2 mb-4">
                <Thermometer size={14} style={{ color: theme.warning }} />
                <span className="text-[11px] tracking-[3px]" style={{ color: "var(--muted-foreground)" }}>TEMPERATURE HISTORY</span>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={tempHist}>
                  <defs>
                    <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={tempColor} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={tempColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="t" stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} interval="preserveEnd" />
                  <YAxis stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} domain={["auto", "auto"]} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={v => [`${v}°C`, "Temp"]} />
                  <Area type="monotone" dataKey="v" stroke={tempColor} fill="url(#tg)" strokeWidth={2} dot={false} animationDuration={600} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="p-5 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="flex items-center gap-2 mb-4">
                <Wind size={14} style={{ color: theme.warning }} />
                <span className="text-[11px] tracking-[3px]" style={{ color: "var(--muted-foreground)" }}>GAS LEVEL HISTORY</span>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={gasHist}>
                  <defs>
                    <linearGradient id="gg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={gasColor} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={gasColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="t" stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} interval="preserveEnd" />
                  <YAxis stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} domain={[0, 4000]} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={v => [v, "Gas ADC"]} />
                  <Area type="monotone" dataKey="v" stroke={gasColor} fill="url(#gg)" strokeWidth={2} dot={false} animationDuration={600} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Distance Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="p-5 rounded-2xl mb-6"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <div className="flex items-center gap-2 mb-4">
              <Radar size={14} style={{ color: theme.primary }} />
              <span className="text-[11px] tracking-[3px]" style={{ color: "var(--muted-foreground)" }}>PROXIMITY HISTORY (cm)</span>
              <span className="text-[10px] ml-auto" style={{ color: "var(--muted-foreground)" }}>Values {'>'}200 cm shown as max range</span>
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <AreaChart data={distHist}>
                <defs>
                  <linearGradient id="dg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={theme.primary} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={theme.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="t" stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} interval="preserveEnd" />
                <YAxis stroke="var(--border)" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} tickLine={false} domain={[0, 200]} reversed />
                <Tooltip contentStyle={chartTooltipStyle} formatter={v => [`${v} cm`, "Distance"]} />
                <Area type="monotone" dataKey="v" stroke={theme.primary} fill="url(#dg)" strokeWidth={2} dot={false} animationDuration={600} />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>

          {/* Controls + Log */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-4"
          >
            {/* Controls */}
            <div className="p-6 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="text-[11px] tracking-[3px] mb-5" style={{ color: "var(--muted-foreground)" }}>CONTROL PANEL</div>

              <div className="mb-4">
                <motion.button
                  whileHover={silentCd > 0 ? {} : { scale: 1.02 }}
                  whileTap={silentCd > 0 ? {} : { scale: 0.98 }}
                  onClick={() => sendCmd({ silentMode: true })}
                  disabled={sending || silentCd > 0}
                  className="w-full py-3.5 px-5 rounded-xl font-bold text-sm tracking-wider flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                  style={{
                    border: silentCd > 0 ? `1px solid ${theme.warning}` : `1px solid ${theme.primary}44`,
                    background: silentCd > 0 ? "#fef0e4" : `linear-gradient(135deg, ${theme.primary}22, ${theme.accent}11)`,
                    color: silentCd > 0 ? theme.warning : theme.primary,
                    cursor: silentCd > 0 ? "not-allowed" : "pointer",
                    boxShadow: silentCd > 0 ? `0 0 20px ${theme.warning}33` : "none"
                  }}
                >
                  {silentCd > 0 ? <BellOff size={18} /> : <Bell size={18} />}
                  {silentCd > 0 ? `IT'S ME — SILENCING (${silentCd}s)` : "IT'S ME — SILENCE ALARM"}
                </motion.button>
                {silentCd > 0 && (
                  <div className="mt-2">
                    <div className="h-1 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: theme.warning }}
                        animate={{ width: `${(silentCd / SILENT_DUR) * 100}%` }}
                        transition={{ duration: 1, ease: "linear" }}
                      />
                    </div>
                    <div className="text-[10px] mt-1 text-center" style={{ color: "var(--muted-foreground)" }}>
                      Alarm suppressed — auto-resetting in {silentCd}s
                    </div>
                  </div>
                )}
              </div>

              {[
                { label: "Temperature Status", value: typeof temp === "number" ? (temp >= TEMP_DANGER ? "CRITICAL" : temp >= TEMP_WARN ? "WARNING" : "NORMAL") : "—", color: tempColor },
                { label: "Gas Status", value: typeof gas === "number" ? (gas > GAS_DANGER ? "DANGER" : "SAFE") : "—", color: gasColor },
                { label: "Light Condition", value: isDark ? "NIGHT" : "DAY", color: isDark ? "#818cf8" : theme.accent },
                { label: "Person at Door", value: person ? "YES" : "NO", color: person ? theme.info : "var(--muted-foreground)" },
              ].map(item => (
                <div key={item.label} className="flex justify-between items-center p-2.5 rounded-lg mb-2 border text-xs"
                  style={{ background: "var(--background)", borderColor: "var(--border)" }}>
                  <span style={{ color: "var(--muted-foreground)" }}>{item.label}</span>
                  <span className="font-bold" style={{ color: item.color }}>{item.value}</span>
                </div>
              ))}

              <motion.button
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={exportLogs}
                className="w-full mt-3 p-2.5 rounded-lg border text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                style={{ borderColor: "var(--border)", background: "transparent", color: "var(--muted-foreground)" }}
              >
                <Download size={14} /> EXPORT ACTIVITY LOG
              </motion.button>
            </div>

            {/* Activity Log */}
            <div className="p-6 rounded-2xl" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="flex items-center justify-between mb-4">
                <div className="text-[11px] tracking-[3px]" style={{ color: "var(--muted-foreground)" }}>ACTIVITY LOG</div>
                <div className="flex items-center gap-1.5">
                  <Dot on={connected} color={theme.success} />
                  <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>{logs.length} events</span>
                </div>
              </div>
              <div className="scroll-thin overflow-y-auto" style={{ height: 320 }}>
                {logs.length === 0
                  ? <div className="text-center py-10 text-xs" style={{ color: "var(--border)" }}>Waiting for events...</div>
                  : logs.map(l => <LogEntry key={l.id} log={l} />)
                }
              </div>
            </div>
          </motion.div>
        </div>

        {/* Footer */}
        <footer className="text-center py-5 mt-3 text-[10px] tracking-widest"
          style={{ borderTop: "1px solid var(--border)", color: "var(--muted-foreground)" }}>
          SENTINEL SECURITY v1.0 · ESP32 + FIREBASE · AUTO-REFRESH 3s
        </footer>
      </div>
    </>
  );
}
