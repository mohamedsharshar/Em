import { useState, useEffect } from "react";

export function CoreSpinLoader() {
  const [loadingText, setLoadingText] = useState("Initializing");

  useEffect(() => {
    const states = ["Loading...", "Fetching Data..", "Syncing...", "Processing..", "Optimizing..."];
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % states.length;
      setLoadingText(states[i]);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[200px] gap-8">
      <div className="relative w-20 h-20 flex items-center justify-center">

        {/* Base Glow */}
        <div className="absolute inset-0 rounded-full blur-xl animate-pulse"
          style={{ background: "rgba(255,126,95,0.15)" }}
        />

        {/* Outer Dashed Ring */}
        <div className="absolute inset-0 rounded-full border border-dashed animate-[spin_10s_linear_infinite]"
          style={{ borderColor: "rgba(255,126,95,0.4)" }}
        />

        {/* Main Arc */}
        <div className="absolute inset-1 rounded-full border-2 border-transparent animate-[spin_2s_linear_infinite]"
          style={{
            borderTopColor: "#ff7e5f",
            boxShadow: "0 0 6px rgba(255,126,95,0.5)"
          }}
        />

        {/* Reverse Arc */}
        <div className="absolute inset-3 rounded-full border-2 border-transparent animate-[spin_3s_linear_infinite_reverse]"
          style={{
            borderBottomColor: "#feb47b",
            boxShadow: "0 0 6px rgba(254,180,123,0.4)"
          }}
        />

        {/* Inner Fast Ring */}
        <div className="absolute inset-5 rounded-full border border-transparent animate-[spin_1s_ease-in-out_infinite]"
          style={{ borderLeftColor: "rgba(254,180,123,0.6)" }}
        />

        {/* Orbital Dot */}
        <div className="absolute inset-0 animate-[spin_4s_linear_infinite]">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
            style={{
              background: "#ff7e5f",
              boxShadow: "0 0 4px rgba(255,126,95,0.9)"
            }}
          />
        </div>

        {/* Center Core */}
        <div className="absolute w-2 h-2 rounded-full animate-pulse"
          style={{
            background: "#e63946",
            boxShadow: "0 0 6px rgba(230,57,70,0.6)"
          }}
        />
      </div>

      {/* Text */}
      <div className="flex flex-col items-center gap-1 h-8 justify-center">
        <span
          key={loadingText}
          className="text-[10px] font-medium tracking-[0.3em] uppercase animate-in fade-in slide-in-from-bottom-2 duration-500"
          style={{ color: "#ff7e5f" }}
        >
          {loadingText}
        </span>
      </div>
    </div>
  );
}
