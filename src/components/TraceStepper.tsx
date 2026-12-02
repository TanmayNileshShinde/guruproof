import React, { useEffect, useState } from "react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { VisualTraceStep } from "../types";
import { MemoryTrace3D } from "./MemoryTrace3D";

interface TraceStepperProps {
  topicId: string;
  buggyTrace: VisualTraceStep[];
  fixedTrace: VisualTraceStep[];
  showFixedTrace: boolean;
}

export const TraceStepper: React.FC<TraceStepperProps> = ({
  topicId,
  buggyTrace,
  fixedTrace,
  showFixedTrace,
}) => {
  const [viewMode, setViewMode] = useState<"buggy" | "fixed">(showFixedTrace ? "fixed" : "buggy");
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    setViewMode(showFixedTrace ? "fixed" : "buggy");
    setActiveIndex(0);
    setAutoPlay(false);
  }, [showFixedTrace, buggyTrace]);

  const steps = viewMode === "fixed" ? fixedTrace : buggyTrace;
  const current = steps[activeIndex] || steps[0];

  useEffect(() => {
    if (!autoPlay || steps.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % steps.length);
    }, 1600);
    return () => window.clearInterval(id);
  }, [autoPlay, steps.length]);

  if (!steps.length || !current) return null;

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          setAutoPlay(false);
          setActiveIndex((i) => Math.max(0, i - 1));
        } else if (e.key === "ArrowRight") {
          setAutoPlay(false);
          setActiveIndex((i) => Math.min(steps.length - 1, i + 1));
        }
      }}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-900">Execution Memory Trace</span>

        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setViewMode("buggy");
              setActiveIndex(0);
            }}
            className={`rounded-md px-2.5 py-1 transition ${
              viewMode === "buggy"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Buggy State
          </button>
          <button
            type="button"
            disabled={!showFixedTrace}
            onClick={() => {
              setViewMode("fixed");
              setActiveIndex(0);
            }}
            title={showFixedTrace ? "Inspect verified execution trace" : "Verify your fix to unlock"}
            className={`rounded-md px-2.5 py-1 transition ${
              viewMode === "fixed"
                ? "bg-white text-emerald-700 shadow-sm"
                : showFixedTrace
                  ? "text-slate-600 hover:text-slate-900"
                  : "cursor-not-allowed text-slate-400"
            }`}
          >
            Verified State
          </button>
        </div>
      </div>

      {/* 3D Data Structure Stage */}
      <MemoryTrace3D
        topicId={topicId}
        stepIndex={activeIndex}
        stepLabel={current.label}
        stepState={current.state}
        isError={Boolean(current.isError)}
        isFixedMode={viewMode === "fixed"}
      />

      {/* Stepper frame tabs */}
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((step, idx) => {
          const selected = idx === activeIndex;
          return (
            <button
              key={`${viewMode}-${step.step}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`flex h-8 items-center justify-between rounded-lg border px-2.5 font-mono text-xs font-medium transition ${
                selected
                  ? step.isError
                    ? "border-rose-300 bg-rose-50 text-rose-800"
                    : "border-blue-400 bg-blue-50 text-blue-800"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>Step {step.step}</span>
              {step.isError && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
            </button>
          );
        })}
      </div>

      {/* Active trace state panel */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            {current.isError ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <Check className={`h-4 w-4 shrink-0 ${viewMode === "fixed" ? "text-emerald-600" : "text-blue-600"}`} />
            )}
            <span className={current.isError ? "text-rose-700" : "text-slate-900"}>
              {current.label}
            </span>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {activeIndex + 1} / {steps.length}
          </span>
        </div>

        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">
          {current.state}
        </pre>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
              autoPlay
                ? "border-blue-300 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {autoPlay ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause 3D</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Auto-step 3D</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => {
                setAutoPlay(false);
                setActiveIndex((i) => Math.max(0, i - 1));
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              type="button"
              disabled={activeIndex >= steps.length - 1}
              onClick={() => {
                setAutoPlay(false);
                setActiveIndex((i) => Math.min(steps.length - 1, i + 1));
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
