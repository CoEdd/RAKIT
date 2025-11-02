"use client";

import { useEffect, useMemo, useState } from "react";
import { useAITeacher } from "@/hooks/useAITeacher";

const PARAMETER_LABELS = {
  bloodPressure: "Blood Pressure",
  oxygenLevel: "Oxygen Level",
  heartRate: "Heart Rate",
  height: "Height",
  weight: "Weight",
  ecgStatus: "ECG Status",
  glucoseLevel: "Glucose Level",
  age: "Age",
  gender: "Gender",
  temperature: "Temperature",
};

const PARAMETER_ORDER = [
  "bloodPressure",
  "oxygenLevel",
  "heartRate",
  "glucoseLevel",
  "temperature",
  "height",
  "weight",
  "age",
  "gender",
  "ecgStatus",
];

const FALLBACK_LABEL = "Parameter";

const formatBloodPressure = (value) => {
  if (!value || (value.systolic == null && value.diastolic == null)) {
    return "—";
  }

  const systolic = value.systolic != null ? `${value.systolic}` : null;
  const diastolic = value.diastolic != null ? `${value.diastolic}` : null;

  if (systolic && diastolic) {
    return `${systolic}/${diastolic} mmHg`;
  }

  return systolic || diastolic || "—";
};

const formatValue = (key, value) => {
  if (value == null || value === "") {
    return "—";
  }

  if (key === "bloodPressure") {
    return formatBloodPressure(value);
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 0);
    } catch (error) {
      return "—";
    }
  }

  if (key === "oxygenLevel") {
    return `${value}%`;
  }

  if (key === "heartRate") {
    return `${value} bpm`;
  }

  if (key === "temperature") {
    return `${value} °C`;
  }

  if (key === "height") {
    return `${value} cm`;
  }

  if (key === "weight") {
    return `${value} kg`;
  }

  return `${value}`;
};

const buildParameterEntries = (parameter) => {
  if (!parameter) {
    return [];
  }

  const entries = [];
  const visited = new Set();

  PARAMETER_ORDER.forEach((key) => {
    if (parameter[key] !== undefined) {
      visited.add(key);
      entries.push({
        key,
        label: PARAMETER_LABELS[key] || FALLBACK_LABEL,
        value: formatValue(key, parameter[key]),
      });
    }
  });

  Object.entries(parameter).forEach(([key, value]) => {
    if (visited.has(key)) {
      return;
    }
    if (key === "sessionId" || key === "createdAt" || key === "updatedAt") {
      return;
    }

    entries.push({
      key,
      label: PARAMETER_LABELS[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase()) || FALLBACK_LABEL,
      value: formatValue(key, value),
    });
  });

  return entries;
};

export const ParameterPanel = ({ className = "" }) => {
  const sessionId = useAITeacher((state) => state.sessionId);
  const parameters = useAITeacher((state) => state.parameters);
  const parametersLoading = useAITeacher((state) => state.parametersLoading);
  const fetchParameters = useAITeacher((state) => state.fetchParameters);
  const [isOpen, setIsOpen] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const entries = useMemo(() => buildParameterEntries(parameters), [parameters]);

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    fetchParameters({ sessionId, force: true }).catch(() => {
      // Errors are surfaced in the hook; suppress unhandled rejection.
    });
  }, [sessionId, fetchParameters]);

  useEffect(() => {
    if (!sessionId) {
      return undefined;
    }

    const interval = setInterval(() => {
      fetchParameters({ sessionId, silent: true }).catch(() => {
        // Errors already logged inside fetchParameters
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [sessionId, fetchParameters]);

  useEffect(() => {
    if (parameters?.updatedAt) {
      setLastUpdated(new Date(parameters.updatedAt));
    } else {
      setLastUpdated(null);
    }
  }, [parameters]);

  return (
    <div
      className={[
        "w-72 max-w-[80vw]",
        "bg-slate-900/60 backdrop-blur-md border border-slate-700",
        "rounded-xl shadow-xl text-slate-200",
        "transition-all duration-200",
        className,
      ].join(" ")}
    >
      <div className="p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-semibold text-slate-300 tracking-wide uppercase">
            Session Parameters
          </h3>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
          >
            {isOpen ? "Hide" : "Show"}
          </button>
        </div>

        {isOpen && (
          <div className="space-y-3">
            {parametersLoading && (
              <p className="text-xs text-slate-400">Refreshing parameters…</p>
            )}

            {!parameters && !parametersLoading && (
              <p className="text-xs text-slate-500">
                No parameters available for this session yet.
              </p>
            )}

            {entries.length > 0 && (
              <div className="max-h-[40vh] overflow-y-auto pr-1">
                <div className="space-y-2">
                  {entries.map((entry) => (
                    <div key={entry.key} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-200">{entry.label}</span>
                      <span className="text-slate-400 ml-3 text-right">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {lastUpdated && (
              <p className="text-[0.65rem] text-slate-500 italic">
                Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
