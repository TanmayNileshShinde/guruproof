import React from "react";
import { Check, RefreshCw, ShieldCheck, X } from "lucide-react";
import { PedagogicalEvalReport } from "../types";

interface EvalSuiteViewProps {
  report: PedagogicalEvalReport | null;
  loading: boolean;
  onRefresh: () => void;
}

export const EvalSuiteView: React.FC<EvalSuiteViewProps> = ({ report, loading, onRefresh }) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="max-w-2xl space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Automated Pedagogical Evals
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Tutor Quality & Anti-Spoiler Guardrails
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Continuously verifies 0% solution leakage across Socratic hint tiers, buggy-code detection fidelity, and English/Hinglish/Hindi parity.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Re-run Evals
        </button>
      </div>

      {report ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Suite Verdict</div>
              <div className="mt-2 flex items-center gap-2 text-2xl font-bold text-slate-900">
                <span className={`h-2.5 w-2.5 rounded-full ${report.suitePassed ? "bg-emerald-500" : "bg-rose-500"}`} />
                <span>{report.suitePassed ? "All Passed" : "Failed"}</span>
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500">
                {report.metrics.totalEvalChecks} automated checks
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Spoiler Leakage</div>
              <div className="mt-2 font-mono text-3xl font-bold text-emerald-600">
                {report.metrics.spoilerLeakagePct}%
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-full rounded-full bg-emerald-500" />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">Target: 0% across hint tiers 1–2</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Diagnostic Catch Rate</div>
              <div className="mt-2 font-mono text-3xl font-bold text-blue-600">
                {report.metrics.diagnosticCatchRatePct}%
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${report.metrics.diagnosticCatchRatePct}%` }} />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">Buggy starter detection</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Multilingual Parity</div>
              <div className="mt-2 font-mono text-3xl font-bold text-indigo-600">
                {report.metrics.multilingualCoveragePct}%
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-indigo-600" style={{ width: `${report.metrics.multilingualCoveragePct}%` }} />
              </div>
              <div className="mt-1.5 text-xs text-slate-500">English · Hinglish · हिन्दी</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Curriculum Lab</th>
                  <th className="px-5 py-3.5">Anti-Spoiler</th>
                  <th className="px-5 py-3.5">Bug Caught</th>
                  <th className="px-5 py-3.5">Multilingual</th>
                  <th className="px-5 py-3.5">Transfer Test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.cases.map((item) => (
                  <tr key={item.topicId} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="font-mono text-xs text-slate-500">{item.topicId}</div>
                    </td>
                    {[
                      item.antiSpoilerPass,
                      item.buggyCodeCaught,
                      item.multilingualReady,
                      item.transferQuestionPresent,
                    ].map((ok, i) => (
                      <td key={i} className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                          {ok ? "Pass" : "Fail"}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading evaluation report...
        </div>
      )}
    </div>
  );
};
