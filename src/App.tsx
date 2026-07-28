import { useState, useRef, useEffect } from "react";

type Metric = "roc_auc" | "accuracy" | "f1" | "precision" | "recall";
interface ModelResult { name: string; score: number; fit_time: string; params: Record<string, string | number>; }
interface ChatMessage { id: string; role: "user" | "assistant"; content: React.ReactNode; ts: Date; }

const MODELS = [
  { id: "logistic_regression", label: "Logistic Regression", short: "LR" },
  { id: "random_forest", label: "Random Forest", short: "RF" },
  { id: "gradient_boosting", label: "Gradient Boosting", short: "GB" },
  { id: "xgboost", label: "XGBoost", short: "XGB" },
  { id: "svm", label: "Support Vector Machine", short: "SVM" },
  { id: "knn", label: "K-Nearest Neighbors", short: "KNN" },
];

const METRICS: { id: Metric; label: string }[] = [
  { id: "roc_auc", label: "ROC-AUC" },
  { id: "accuracy", label: "Accuracy" },
  { id: "f1", label: "F1 Score" },
  { id: "precision", label: "Precision" },
  { id: "recall", label: "Recall" },
];
const API_BASE = "https://automl-framework.onrender.com";
const MOCK_RESULTS: ModelResult[] = [
  { name: "gradient_boosting", score: 0.8934, fit_time: "12.4s", params: { n_estimators: 180, max_depth: 5, lr: 0.08 } },
  { name: "random_forest", score: 0.8721, fit_time: "8.1s", params: { n_estimators: 200, max_depth: 8 } },
  { name: "logistic_regression", score: 0.8245, fit_time: "2.3s", params: { C: 0.8, solver: "lbfgs" } },
];

// ── icons ──────────────────────────────────────────────────────────────────
const IC = {
  paperclip: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>,
  send: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" /></svg>,
  chevron: (flip?: boolean) => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ transform: flip ? "rotate(180deg)" : undefined, transition: "transform 0.2s" }}><polyline points="6 9 12 15 18 9" /></svg>,
  check: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>,
  x: <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>,
  sliders: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>,
  trophy: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16M8 22v-4M16 22v-4" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2z" /></svg>,
  spin: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ animation: "spin 0.8s linear infinite" }}><path d="M21 12a9 9 0 1 1-9-9" /></svg>,
  bot: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /><circle cx="12" cy="5" r="1" fill="currentColor" /><line x1="8" y1="16" x2="8" y2="16" strokeWidth="3" /><line x1="12" y1="16" x2="12" y2="16" strokeWidth="3" /><line x1="16" y1="16" x2="16" y2="16" strokeWidth="3" /></svg>,
};

// ── results card rendered inside chat ──────────────────────────────────────
function ResultsCard({ results, metric }: { results: ModelResult[]; metric: string }) {
  const best = Math.max(...results.map(r => r.score));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <p style={{ fontSize: "13.5px", color: "#525252", marginBottom: "4px" }}>
        Search complete — here are the results ranked by <strong style={{ color: "#171717" }}>{metric.replace("_", "-").toUpperCase()}</strong>:
      </p>
      {results.map((r, i) => (
        <div key={r.name} style={{
          background: i === 0 ? "#fff7ed" : "#fafafa",
          border: `1px solid ${i === 0 ? "#fed7aa" : "#e5e5e5"}`,
          borderRadius: "10px", padding: "12px 14px",
          display: "flex", alignItems: "center", gap: "12px",
        }}>
          <div style={{
            width: "28px", height: "28px", borderRadius: "7px", flexShrink: 0,
            background: i === 0 ? "linear-gradient(135deg,#f97316,#ea580c)" : "#e5e5e5",
            color: i === 0 ? "#fff" : "#a3a3a3",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "11px", fontWeight: 700,
          }}>
            {i === 0 ? IC.trophy : `#${i + 1}`}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
              <span style={{ fontWeight: 700, fontSize: "13px", color: "#171717" }}>{r.name}</span>
              {i === 0 && <span style={{ padding: "1px 7px", borderRadius: "20px", fontSize: "10.5px", fontWeight: 600, background: "#f97316", color: "#fff" }}>Best</span>}
              <span style={{ marginLeft: "auto", fontWeight: 800, fontSize: "14px", color: i === 0 ? "#ea580c" : "#525252" }}>{r.score.toFixed(4)}</span>
            </div>
            <div style={{ height: "4px", background: "#e5e5e5", borderRadius: "2px", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${(r.score / best) * 100}%`, background: i === 0 ? "linear-gradient(90deg,#f97316,#ea580c)" : "#d4d4d4", borderRadius: "2px" }} />
            </div>
            <div style={{ display: "flex", gap: "5px", marginTop: "6px", flexWrap: "wrap" }}>
              {Object.entries(r.params).map(([k, v]) => (
                <span key={k} style={{ padding: "1px 7px", background: "#fff", border: "1px solid #e5e5e5", borderRadius: "4px", fontSize: "11px", color: "#737373" }}>
                  {k}={v}
                </span>
              ))}
              <span style={{ padding: "1px 7px", background: "#fff", border: "1px solid #e5e5e5", borderRadius: "4px", fontSize: "11px", color: "#737373" }}>
                ⏱ {r.fit_time}
              </span>
            </div>
          </div>
        </div>
      ))}
      <p style={{ fontSize: "12px", color: "#a3a3a3", marginTop: "2px" }}>
        Upload a new CSV or adjust settings below to run another search.
      </p>
    </div>
  );
}
function FinalMetricsCard({ metrics }: { metrics: Record<string, number> }) {
  const labels: Record<string, string> = {
    accuracy: "Accuracy", precision: "Precision", recall: "Recall",
    f1: "F1 Score", roc_auc: "ROC-AUC",
  };
  return (
    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "12px" }}>
      {Object.entries(metrics).map(([key, value]) => (
        <div key={key} style={{
          background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "10px",
          padding: "10px 14px", minWidth: "90px", textAlign: "center" as const,
        }}>
          <div style={{ fontSize: "11px", color: "#a3a3a3", textTransform: "uppercase" as const, fontWeight: 600 }}>
            {labels[key] ?? key}
          </div>
          <div style={{ fontFamily: "monospace", fontSize: "18px", fontWeight: 700, color: "#171717" }}>
            {value.toFixed(3)}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── main ───────────────────────────────────────────────────────────────────
export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [targetCol, setTargetCol] = useState("Churn");
  const [selectedModels, setSelectedModels] = useState(["logistic_regression", "random_forest"]);
  const [trials, setTrials] = useState(8);
  const [folds, setFolds] = useState(3);
  const [metric, setMetric] = useState<Metric>("roc_auc");
  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");

  // popovers
  const [modelPopup, setModelPopup] = useState(false);
  const [tuningPopup, setTuningPopup] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, running]);

  const MOCK_COLS = ["CustomerID", "Tenure", "MonthlyCharges", "TotalCharges", "Churn", "Contract"];

  const handleFile = (f: File | null) => {
    if (!f) return;
    setFile(f);
    setMessages(prev => [...prev, {
      id: Date.now().toString(), role: "user", ts: new Date(),
      content: (
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "20px" }}>📄</span>
          <div>
            <p style={{ fontWeight: 600, fontSize: "13.5px" }}>{f.name}</p>
            <p style={{ fontSize: "12px", color: "#737373" }}>{(f.size / 1024).toFixed(0)} KB · CSV</p>
          </div>
        </div>
      ),
    }, {
      id: (Date.now() + 1).toString(), role: "assistant", ts: new Date(),
      content: (
        <p style={{ fontSize: "13.5px", lineHeight: 1.65 }}>
          Got it — <strong>{f.name}</strong> is loaded. I detected columns including <em>CustomerID, Tenure, MonthlyCharges, Churn</em> and more.
          Select your <strong>target column</strong> and hit <strong style={{ color: "#f97316" }}>Run AutoML</strong> whenever you're ready.
        </p>
      ),
    }]);
  };

  const toggleModel = (id: string) => {
    setSelectedModels(prev => {
      if (prev.includes(id)) return prev.filter(m => m !== id);
      if (prev.length >= 2) return prev; // demo instance caps at 2 models per run
      return [...prev, id];
    });
  };

  const runAutoML = async () => {
    if (!file || selectedModels.length === 0) return;

    const configSummary = `Running AutoML on **${file.name}** — target: \`${targetCol}\`, models: ${selectedModels.join(", ")}, metric: ${metric}, ${trials} trials, ${folds}-fold CV.`;
    setMessages(prev => [...prev, {
      id: Date.now().toString(), role: "user", ts: new Date(),
      content: <p style={{ fontSize: "13.5px", lineHeight: 1.65 }}>{configSummary.split("**").map((t, i) => i % 2 === 1 ? <strong key={i}>{t}</strong> : t.split("`").map((u, j) => j % 2 === 1 ? <code key={j} style={{ background: "#f5f5f5", border: "1px solid #e5e5e5", borderRadius: "3px", padding: "0 4px", fontSize: "12px", fontFamily: "monospace" }}>{u}</code> : u))}</p>,
    }]);

    setRunning(true);
    setProgressPct(10);
    setProgressLabel("Uploading dataset...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("target_column", targetCol);
      formData.append("models", selectedModels.join(","));
      formData.append("n_trials", String(trials));
      formData.append("cv_folds", String(folds));
      formData.append("metric", metric);

      const createRes = await fetch(`${API_BASE}/jobs`, { method: "POST", body: formData });
      if (!createRes.ok) throw new Error(`Failed to start job (${createRes.status})`);
      const { job_id } = await createRes.json();

      let result: any = null;
      while (true) {
        await new Promise(r => setTimeout(r, 2000));
        const pollRes = await fetch(`${API_BASE}/jobs/${job_id}`);
        const jobState = await pollRes.json();

        setProgressLabel(jobState.progress ?? "Working...");
        setProgressPct(prev => Math.min(prev + 8, 92));

        if (jobState.status === "done") {
          result = jobState.result;
          break;
        }
        if (jobState.status === "error") {
          throw new Error(jobState.error ?? "Unknown error during search");
        }
      }

      setProgressPct(100);
      setRunning(false);

      const shaped: ModelResult[] = result.results.map((r: any) => ({
      name: r.name,
      score: r.score,
      fit_time: r.fit_time,
      params: r.params,
    }));

      setMessages(prev => [...prev, {
        id: Date.now().toString(), role: "assistant", ts: new Date(),
        content: (
          <div>
            <ResultsCard results={shaped} metric={metric} />
            <FinalMetricsCard metrics={result.final_metrics} />
          </div>
        ),
      }]);
    } catch (err: any) {
      setRunning(false);
      setMessages(prev => [...prev, {
        id: Date.now().toString(), role: "assistant", ts: new Date(),
        content: <p style={{ fontSize: "13.5px", color: "#dc2626" }}>Something went wrong: {err.message}</p>,
      }]);
    }
  };

  const canRun = !!file && selectedModels.length > 0 && !running;
  const currentModel = MODELS.find(m => m.id === selectedModels[0]);

  return (
    <div style={{ minHeight: "100vh", background: "#fff", display: "flex", flexDirection: "column", fontFamily: "'Inter', system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #fff; -webkit-font-smoothing: antialiased; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fade-up { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes logo-pulse { 0%,100% { opacity:0.6; transform:scale(1); } 50% { opacity:1; transform:scale(1.18); } }
        @keyframes node-glow { 0%,100% { opacity:0.18; } 50% { opacity:0.38; } }
        @keyframes pulse-a { 0%,100%{opacity:0.10;} 40%{opacity:0.28;} }
        @keyframes pulse-b { 0%,100%{opacity:0.08;} 55%{opacity:0.22;} }
        @keyframes pulse-c { 0%,100%{opacity:0.12;} 30%{opacity:0.30;} }
        @keyframes travel { 0%{stroke-dashoffset:200;opacity:0;} 20%{opacity:0.7;} 80%{opacity:0.7;} 100%{stroke-dashoffset:0;opacity:0;} }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #e5e5e5; border-radius: 2px; }
      `}</style>

      {/* ── header ── */}
      <header style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 50,
        height: "52px", background: "rgba(255,255,255,0.92)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid #f0f0f0",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* glowing neural-net logo */}
          <div style={{ position: "relative", width: "34px", height: "34px", flexShrink: 0 }}>
            {/* outer glow ring */}
            <div style={{
              position: "absolute", inset: "-4px",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(249,115,22,0.22) 0%, transparent 70%)",
              animation: "logo-pulse 2.4s ease-in-out infinite",
            }} />
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <radialGradient id="bg-grad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fff3e8" />
                  <stop offset="100%" stopColor="#ffe4c4" />
                </radialGradient>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="1.2" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
              </defs>
              {/* circle bg */}
              <circle cx="17" cy="17" r="16" fill="url(#bg-grad)" stroke="#fed7aa" strokeWidth="1" />
              {/* neural net nodes — 3 layers: 2 input, 2 hidden, 1 output */}
              {/* connections first (behind nodes) */}
              <g stroke="#f97316" strokeWidth="0.7" opacity="0.35">
                {/* input→hidden */}
                <line x1="8" y1="11" x2="17" y2="11" /><line x1="8" y1="11" x2="17" y2="23" />
                <line x1="8" y1="23" x2="17" y2="11" /><line x1="8" y1="23" x2="17" y2="23" />
                {/* hidden→output */}
                <line x1="17" y1="11" x2="26" y2="17" /><line x1="17" y1="23" x2="26" y2="17" />
              </g>
              {/* glowing connections */}
              <g stroke="#f97316" strokeWidth="0.9" opacity="0.7" filter="url(#glow)">
                <line x1="8" y1="11" x2="17" y2="11" /><line x1="8" y1="23" x2="17" y2="23" />
                <line x1="17" y1="11" x2="26" y2="17" /><line x1="17" y1="23" x2="26" y2="17" />
              </g>
              {/* input nodes */}
              <circle cx="8" cy="11" r="2.5" fill="#f97316" filter="url(#glow)" />
              <circle cx="8" cy="23" r="2.5" fill="#f97316" filter="url(#glow)" />
              {/* hidden nodes */}
              <circle cx="17" cy="11" r="2.5" fill="#ea580c" filter="url(#glow)" />
              <circle cx="17" cy="23" r="2.5" fill="#ea580c" filter="url(#glow)" />
              {/* output node — brightest */}
              <circle cx="26" cy="17" r="3" fill="#f97316" filter="url(#glow)" />
              <circle cx="26" cy="17" r="1.4" fill="#fff" opacity="0.9" />
            </svg>
          </div>
          <span style={{ fontWeight: 700, fontSize: "14.5px", color: "#171717", letterSpacing: "-0.02em" }}>AutoML</span>
        </div>
        {file && (
          <div style={{
            display: "flex", alignItems: "center", gap: "6px",
            padding: "4px 10px", borderRadius: "20px",
            background: "#fff7ed", border: "1px solid #fed7aa",
            fontSize: "12px", fontWeight: 500, color: "#ea580c",
          }}>
            📄 {file.name}
          </div>
        )}
      </header>

      {/* ── chat messages ── */}
      <div style={{ flex: 1, paddingTop: "52px", paddingBottom: "180px", overflowY: "auto", position: "relative" }}>

        {/* ── background neural network ── */}
        <div style={{
          position: "fixed", inset: 0, zIndex: 0,
          pointerEvents: "none", overflow: "hidden",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="780" height="520" viewBox="0 0 780 520" fill="none" xmlns="http://www.w3.org/2000/svg"
            style={{ opacity: 1 }}>
            <defs>
              <filter id="nn-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <filter id="nn-glow-soft" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="10" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              {/* travelling signal dash */}
              <style>{`
                .sig-a { stroke-dasharray: 12 188; animation: travel 3.2s linear infinite; }
                .sig-b { stroke-dasharray: 12 188; animation: travel 3.2s linear 1.1s infinite; }
                .sig-c { stroke-dasharray: 12 188; animation: travel 3.2s linear 2.0s infinite; }
                .sig-d { stroke-dasharray: 12 188; animation: travel 3.2s linear 0.5s infinite; }
                .sig-e { stroke-dasharray: 12 188; animation: travel 3.2s linear 1.7s infinite; }
                .sig-f { stroke-dasharray: 12 188; animation: travel 3.2s linear 2.6s infinite; }
              `}</style>
            </defs>

            {/* ── layer positions
                Input  (x=120): y = 130, 200, 270, 340
                Hidden1(x=280): y = 155, 220, 285, 350
                Hidden2(x=460): y = 170, 245, 320
                Output (x=640): y = 210, 295
            ── */}

            {/* base connections — faint static */}
            <g stroke="#f97316" strokeWidth="0.8" opacity="0.09">
              {/* input → h1 */}
              {[130,200,270,340].map(iy => [155,220,285,350].map(hy =>
                <line key={`${iy}-${hy}`} x1="120" y1={iy} x2="280" y2={hy} />
              ))}
              {/* h1 → h2 */}
              {[155,220,285,350].map(hy => [170,245,320].map(h2y =>
                <line key={`h1${hy}-h2${h2y}`} x1="280" y1={hy} x2="460" y2={h2y} />
              ))}
              {/* h2 → output */}
              {[170,245,320].map(h2y => [210,295].map(oy =>
                <line key={`h2${h2y}-o${oy}`} x1="460" y1={h2y} x2="640" y2={oy} />
              ))}
            </g>

            {/* highlighted active connections — slightly brighter */}
            <g stroke="#f97316" strokeWidth="1.2" opacity="0.18" filter="url(#nn-glow)">
              <line x1="120" y1="200" x2="280" y2="220" />
              <line x1="120" y1="270" x2="280" y2="285" />
              <line x1="280" y1="220" x2="460" y2="245" />
              <line x1="280" y1="285" x2="460" y2="245" />
              <line x1="460" y1="245" x2="640" y2="210" />
              <line x1="460" y1="245" x2="640" y2="295" />
            </g>

            {/* ── travelling signal pulses on active paths ── */}
            <g stroke="#f97316" strokeWidth="2" strokeLinecap="round" filter="url(#nn-glow)">
              <line className="sig-a" x1="120" y1="200" x2="280" y2="220" />
              <line className="sig-b" x1="120" y1="270" x2="280" y2="285" />
              <line className="sig-c" x1="280" y1="220" x2="460" y2="245" />
              <line className="sig-d" x1="280" y1="285" x2="460" y2="245" />
              <line className="sig-e" x1="460" y1="245" x2="640" y2="210" />
              <line className="sig-f" x1="460" y1="245" x2="640" y2="295" />
            </g>

            {/* ── nodes ── */}
            {/* input layer */}
            {[130,200,270,340].map((y, i) => (
              <g key={`in${i}`} filter="url(#nn-glow-soft)">
                <circle cx="120" cy={y} r="14" fill="#f97316" opacity="0.07" style={{ animation: `pulse-a ${2.2 + i*0.3}s ease-in-out ${i*0.4}s infinite` }} />
                <circle cx="120" cy={y} r="7" fill="#fff" stroke="#f97316" strokeWidth="1.2" opacity="0.22" />
                <circle cx="120" cy={y} r="3.5" fill="#f97316" opacity="0.35" style={{ animation: `node-glow ${2.8 + i*0.25}s ease-in-out ${i*0.3}s infinite` }} />
              </g>
            ))}

            {/* hidden layer 1 */}
            {[155,220,285,350].map((y, i) => (
              <g key={`h1${i}`} filter="url(#nn-glow-soft)">
                <circle cx="280" cy={y} r="16" fill="#f97316" opacity="0.07" style={{ animation: `pulse-b ${2.4 + i*0.3}s ease-in-out ${i*0.5}s infinite` }} />
                <circle cx="280" cy={y} r="8" fill="#fff" stroke="#f97316" strokeWidth="1.4" opacity="0.22" />
                <circle cx="280" cy={y} r="4" fill="#f97316" opacity="0.38" style={{ animation: `node-glow ${3.0 + i*0.2}s ease-in-out ${i*0.35}s infinite` }} />
              </g>
            ))}

            {/* hidden layer 2 */}
            {[170,245,320].map((y, i) => (
              <g key={`h2${i}`} filter="url(#nn-glow-soft)">
                <circle cx="460" cy={y} r="16" fill="#f97316" opacity="0.08" style={{ animation: `pulse-c ${2.6 + i*0.3}s ease-in-out ${i*0.6}s infinite` }} />
                <circle cx="460" cy={y} r="8" fill="#fff" stroke="#f97316" strokeWidth="1.4" opacity="0.24" />
                <circle cx="460" cy={y} r="4" fill="#f97316" opacity="0.40" style={{ animation: `node-glow ${2.6 + i*0.3}s ease-in-out ${i*0.4}s infinite` }} />
              </g>
            ))}

            {/* output layer — brightest */}
            {[210,295].map((y, i) => (
              <g key={`out${i}`} filter="url(#nn-glow-soft)">
                <circle cx="640" cy={y} r="20" fill="#f97316" opacity="0.10" style={{ animation: `pulse-a ${3.0 + i*0.4}s ease-in-out ${i*0.5}s infinite` }} />
                <circle cx="640" cy={y} r="10" fill="#fff" stroke="#f97316" strokeWidth="1.6" opacity="0.28" />
                <circle cx="640" cy={y} r="5" fill="#f97316" opacity="0.45" style={{ animation: `node-glow ${2.4 + i*0.4}s ease-in-out ${i*0.5}s infinite` }} />
                <circle cx="640" cy={y} r="2.5" fill="#fff" opacity="0.7" />
              </g>
            ))}

            {/* layer labels */}
            <g fill="#f97316" opacity="0.13" fontSize="10" fontFamily="monospace" textAnchor="middle">
              <text x="120" y="380">input</text>
              <text x="280" y="385">hidden 1</text>
              <text x="460" y="352">hidden 2</text>
              <text x="640" y="330">output</text>
            </g>
          </svg>
        </div>
        {messages.length === 0 ? null : (
          <div style={{ maxWidth: "680px", margin: "0 auto", padding: "28px 24px 0", display: "flex", flexDirection: "column", gap: "20px", position: "relative", zIndex: 1 }}>
            {messages.map(msg => (
              <div key={msg.id} style={{ display: "flex", gap: "12px", animation: "fade-up 0.2s ease", flexDirection: msg.role === "user" ? "row-reverse" : "row" }}>
                {/* avatar */}
                <div style={{
                  width: "30px", height: "30px", borderRadius: "50%", flexShrink: 0,
                  background: msg.role === "user" ? "#171717" : "linear-gradient(135deg,#fff7ed,#ffedd5)",
                  border: msg.role === "assistant" ? "1px solid #fed7aa" : "none",
                  color: msg.role === "user" ? "#fff" : "#ea580c",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "11px", fontWeight: 700, marginTop: "2px",
                }}>
                  {msg.role === "user" ? "U" : IC.bot}
                </div>
                {/* bubble */}
                <div style={{
                  maxWidth: "82%",
                  background: msg.role === "user" ? "#f5f5f5" : "#fff",
                  border: `1px solid ${msg.role === "user" ? "#e5e5e5" : "#f0f0f0"}`,
                  borderRadius: msg.role === "user" ? "14px 4px 14px 14px" : "4px 14px 14px 14px",
                  padding: "11px 14px",
                }}>
                  {msg.content}
                </div>
              </div>
            ))}

            {/* running indicator */}
            {running && (
              <div style={{ display: "flex", gap: "12px", animation: "fade-up 0.2s ease" }}>
                <div style={{
                  width: "30px", height: "30px", borderRadius: "50%", flexShrink: 0,
                  background: "linear-gradient(135deg,#fff7ed,#ffedd5)", border: "1px solid #fed7aa",
                  color: "#ea580c", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "2px",
                }}>
                  {IC.bot}
                </div>
                <div style={{
                  flex: 1, maxWidth: "460px",
                  background: "#fff", border: "1px solid #f0f0f0",
                  borderRadius: "4px 14px 14px 14px", padding: "14px 16px",
                  display: "flex", flexDirection: "column", gap: "10px",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    {IC.spin}
                    <span style={{ fontSize: "13px", color: "#525252" }}>{progressLabel}</span>
                  </div>
                  <div style={{ height: "5px", background: "#f5f5f5", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{
                      height: "100%", width: `${progressPct}%`,
                      background: "linear-gradient(90deg,#f97316,#ea580c)",
                      borderRadius: "3px", transition: "width 0.5s ease",
                    }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "11px", color: "#a3a3a3" }}>Optuna search running…</span>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#f97316" }}>{progressPct}%</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* ── input dock ── */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 40,
        background: "rgba(255,255,255,0.95)", backdropFilter: "blur(16px)",
        borderTop: "1px solid #f0f0f0",
        padding: "12px 0 20px",
      }}>
        <div style={{ maxWidth: "680px", margin: "0 auto", padding: "0 16px" }}>

          {/* ── tuning popover ── */}
          {tuningPopup && (
            <div style={{
              background: "#fff", border: "1px solid #e5e5e5",
              borderRadius: "14px", padding: "18px 20px",
              marginBottom: "8px",
              boxShadow: "0 -4px 24px rgba(0,0,0,0.06)",
              animation: "fade-up 0.18s ease",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <span style={{ fontWeight: 600, fontSize: "13px", color: "#171717" }}>Search settings</span>
                <button onClick={() => setTuningPopup(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#a3a3a3", display: "flex" }}>{IC.x}</button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>

                {/* target col */}
                <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", alignItems: "center", gap: "12px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: 500, color: "#525252" }}>Target column</label>
                  <select value={targetCol} onChange={e => setTargetCol(e.target.value)} style={{
                    padding: "6px 10px", borderRadius: "7px",
                    border: "1px solid #e5e5e5", background: "#fff",
                    fontSize: "12.5px", color: "#171717", cursor: "pointer",
                    outline: "none",
                  }}>
                    {MOCK_COLS.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>

                {/* trials */}
                <div style={{ display: "grid", gridTemplateColumns: "120px 1fr auto", alignItems: "center", gap: "12px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: 500, color: "#525252" }}>Trials / model</label>
                  <div style={{ position: "relative", height: "20px", display: "flex", alignItems: "center" }}>
                    <div style={{ position: "absolute", inset: 0, height: "3px", top: "50%", transform: "translateY(-50%)", background: "#f0f0f0", borderRadius: "2px" }} />
                    <div style={{ position: "absolute", left: 0, width: `${((trials - 5) / 7) * 100}%`, height: "3px", top: "50%", transform: "translateY(-50%)", background: "#f97316", borderRadius: "2px", transition: "width 0.05s" }} />
                    <input type="range" min={5} max={12} value={trials} onChange={e => setTrials(+e.target.value)}
                      style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }} />
                    <div style={{ position: "absolute", left: `calc(${((trials - 5) / 7) * 100}% - 8px)`, width: "16px", height: "16px", borderRadius: "50%", background: "#f97316", border: "2px solid #fff", boxShadow: "0 1px 4px rgba(249,115,22,0.4)", pointerEvents: "none", transition: "left 0.05s" }} />
                  </div>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#ea580c", minWidth: "24px", textAlign: "right" }}>{trials}</span>
                </div>

                {/* folds */}
                <div style={{ display: "grid", gridTemplateColumns: "120px 1fr auto", alignItems: "center", gap: "12px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: 500, color: "#525252" }}>CV folds</label>
                  <div style={{ position: "relative", height: "20px", display: "flex", alignItems: "center" }}>
                    <div style={{ position: "absolute", inset: 0, height: "3px", top: "50%", transform: "translateY(-50%)", background: "#f0f0f0", borderRadius: "2px" }} />
                    <div style={{ position: "absolute", left: 0, width: `${((folds - 2) / 1) * 100}%`, height: "3px", top: "50%", transform: "translateY(-50%)", background: "#f97316", borderRadius: "2px", transition: "width 0.05s" }} />
                    <input type="range" min={2} max={3} value={folds} onChange={e => setFolds(+e.target.value)}
                      style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }} />
                    <div style={{ position: "absolute", left: `calc(${((folds - 2) / 1) * 100}% - 8px)`, width: "16px", height: "16px", borderRadius: "50%", background: "#f97316", border: "2px solid #fff", boxShadow: "0 1px 4px rgba(249,115,22,0.4)", pointerEvents: "none", transition: "left 0.05s" }} />
                  </div>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#ea580c", minWidth: "24px", textAlign: "right" }}>{folds}</span>
                </div>

                {/* metric */}
                <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", alignItems: "center", gap: "12px" }}>
                  <label style={{ fontSize: "12.5px", fontWeight: 500, color: "#525252" }}>Metric</label>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {METRICS.map(m => (
                      <button key={m.id} onClick={() => setMetric(m.id)} style={{
                        padding: "4px 10px", borderRadius: "20px", cursor: "pointer",
                        fontSize: "11.5px", fontWeight: 500,
                        background: metric === m.id ? "#f97316" : "#fafafa",
                        border: `1px solid ${metric === m.id ? "#f97316" : "#e5e5e5"}`,
                        color: metric === m.id ? "#fff" : "#525252",
                        transition: "all 0.15s",
                      }}>{m.label}</button>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ── model switcher popover ── */}
          {modelPopup && (
            <div style={{
              background: "#fff", border: "1px solid #e5e5e5",
              borderRadius: "14px", padding: "10px 8px",
              marginBottom: "8px",
              boxShadow: "0 -4px 24px rgba(0,0,0,0.06)",
              animation: "fade-up 0.18s ease",
            }}>
              <p style={{ fontSize: "11px", fontWeight: 600, color: "#a3a3a3", textTransform: "uppercase", letterSpacing: "0.06em", padding: "4px 10px 8px" }}>Models</p>
              {MODELS.map(m => {
                const active = selectedModels.includes(m.id);
                return (
                  <button key={m.id} onClick={() => toggleModel(m.id)} style={{
                    width: "100%", display: "flex", alignItems: "center", gap: "10px",
                    padding: "8px 10px", borderRadius: "8px",
                    background: "none", border: "none", cursor: "pointer",
                    transition: "background 0.1s",
                    color: "#171717",
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = "#fafafa"}
                    onMouseLeave={e => e.currentTarget.style.background = "none"}
                  >
                    <span style={{
                      width: "16px", height: "16px", borderRadius: "4px", flexShrink: 0,
                      border: `1.5px solid ${active ? "#f97316" : "#d4d4d4"}`,
                      background: active ? "#f97316" : "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      transition: "all 0.15s",
                    }}>
                      {active && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>}
                    </span>
                    <span style={{ fontSize: "13.5px", fontWeight: active ? 500 : 400 }}>{m.label}</span>
                    <span style={{ marginLeft: "auto", fontSize: "11px", color: "#a3a3a3", fontFamily: "monospace" }}>{m.short}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ── input bar ── */}
          <div style={{
            display: "flex", alignItems: "center", gap: "6px",
            background: "#fff", border: "1.5px solid #e5e5e5",
            borderRadius: "14px", padding: "7px 8px",
            boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
            transition: "border-color 0.2s",
          }}
            onFocusCapture={e => (e.currentTarget.style.borderColor = "#f97316")}
            onBlurCapture={e => (e.currentTarget.style.borderColor = "#e5e5e5")}
          >
            {/* attachment */}
            <button onClick={() => fileRef.current?.click()} title="Upload CSV" style={{
              width: "34px", height: "34px", borderRadius: "9px", flexShrink: 0,
              background: file ? "#fff7ed" : "#f5f5f5",
              border: `1px solid ${file ? "#fed7aa" : "transparent"}`,
              color: file ? "#ea580c" : "#737373",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "all 0.15s",
            }}
              onMouseEnter={e => { e.currentTarget.style.background = "#fff7ed"; e.currentTarget.style.color = "#ea580c"; }}
              onMouseLeave={e => { if (!file) { e.currentTarget.style.background = "#f5f5f5"; e.currentTarget.style.color = "#737373"; } }}
            >
              {IC.paperclip}
            </button>
            <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={e => handleFile(e.target.files?.[0] ?? null)} />

            {/* model switcher button */}
            <button onClick={() => { setModelPopup(o => !o); setTuningPopup(false); }} style={{
              display: "flex", alignItems: "center", gap: "5px",
              padding: "5px 10px", borderRadius: "9px",
              background: modelPopup ? "#fff7ed" : "#f5f5f5",
              border: `1px solid ${modelPopup ? "#fed7aa" : "transparent"}`,
              color: modelPopup ? "#ea580c" : "#525252",
              cursor: "pointer", fontSize: "12px", fontWeight: 500,
              transition: "all 0.15s", flexShrink: 0,
              whiteSpace: "nowrap",
            }}>
              <span>{selectedModels.length > 1 ? `${selectedModels.length} models` : (currentModel?.label || "Select model")}</span>
              {IC.chevron(modelPopup)}
            </button>

            {/* divider */}
            <div style={{ width: "1px", height: "18px", background: "#f0f0f0", flexShrink: 0 }} />

            {/* spacer / input label */}
            <span style={{ flex: 1, fontSize: "13px", color: "#a3a3a3", userSelect: "none", paddingLeft: "2px" }}>
              {!file ? "Upload a CSV to get started…" : running ? "Running AutoML search…" : `Ready · target: ${targetCol} · ${metric.replace("_","-")}`}
            </span>

            {/* tuning button */}
            <button onClick={() => { setTuningPopup(o => !o); setModelPopup(false); }} title="Search settings" style={{
              width: "34px", height: "34px", borderRadius: "9px", flexShrink: 0,
              background: tuningPopup ? "#fff7ed" : "#f5f5f5",
              border: `1px solid ${tuningPopup ? "#fed7aa" : "transparent"}`,
              color: tuningPopup ? "#ea580c" : "#737373",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "all 0.15s",
            }}>
              {IC.sliders}
            </button>

            {/* run button */}
            <button onClick={runAutoML} disabled={!canRun} style={{
              display: "flex", alignItems: "center", gap: "6px",
              padding: "7px 14px", borderRadius: "10px", flexShrink: 0,
              background: canRun ? "linear-gradient(135deg,#f97316,#ea580c)" : "#f0f0f0",
              border: "none", cursor: canRun ? "pointer" : "not-allowed",
              color: canRun ? "#fff" : "#a3a3a3",
              fontSize: "12.5px", fontWeight: 700,
              boxShadow: canRun ? "0 2px 8px rgba(249,115,22,0.3)" : "none",
              transition: "all 0.2s",
            }}
              onMouseEnter={e => { if (canRun) e.currentTarget.style.transform = "scale(1.03)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; }}
            >
              {running ? IC.spin : IC.send}
              {running ? "Running…" : "Run AutoML"}
            </button>
          </div>

          {/* tags row */}
          {selectedModels.length > 0 && (
            <div style={{ display: "flex", gap: "5px", marginTop: "7px", flexWrap: "wrap", paddingLeft: "2px" }}>
              {selectedModels.map(id => {
                const m = MODELS.find(mo => mo.id === id)!;
                return (
                  <span key={id} style={{
                    display: "inline-flex", alignItems: "center", gap: "4px",
                    padding: "2px 8px 2px 9px", borderRadius: "20px",
                    background: "#fff7ed", border: "1px solid #fed7aa",
                    fontSize: "11.5px", fontWeight: 500, color: "#ea580c",
                  }}>
                    {m.label}
                    <button onClick={() => toggleModel(id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ea580c", display: "flex", padding: 0, opacity: 0.6 }}
                      onMouseEnter={e => e.currentTarget.style.opacity = "1"}
                      onMouseLeave={e => e.currentTarget.style.opacity = "0.6"}
                    >{IC.x}</button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
