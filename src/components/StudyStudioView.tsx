import React, { useEffect, useState } from "react";
import { BookOpen, Check, Layers, RotateCw, Sparkles, X } from "lucide-react";
import { tutorApi } from "../api";
import { DiagnosticTopic, StudyPackResponse, TutorLanguage } from "../types";

interface StudyStudioViewProps {
  topics: DiagnosticTopic[];
  selectedTopicId: string;
  language: TutorLanguage;
}

export const StudyStudioView: React.FC<StudyStudioViewProps> = ({
  topics,
  selectedTopicId,
  language,
}) => {
  const [sourceMode, setSourceMode] = useState<"topic" | "notes">("topic");
  const [topicId, setTopicId] = useState<string>(selectedTopicId || topics[0]?.id || "");
  const [notes, setNotes] = useState("");
  const [pack, setPack] = useState<StudyPackResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checkedQuiz, setCheckedQuiz] = useState(false);

  const handleGenerate = async (overrideTopicId?: string) => {
    setLoading(true);
    setError(null);
    setFlippedIds({});
    setAnswers({});
    setCheckedQuiz(false);
    try {
      const targetTopic = overrideTopicId || topicId || topics[0]?.id;
      const topicObj = topics.find((t) => t.id === targetTopic);
      const data = await tutorApi.generateStudyPack({
        topicId: sourceMode === "topic" ? targetTopic : undefined,
        notes: sourceMode === "notes" ? notes : undefined,
        language,
        topicPayload: sourceMode === "topic" ? topicObj : undefined,
      });
      setPack(data);
    } catch (err: any) {
      setError(err.message || "Failed to generate study pack");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (topics.length === 0) return;
    if (!topics.some((t) => t.id === topicId)) {
      const fallbackId =
        selectedTopicId && topics.some((t) => t.id === selectedTopicId)
          ? selectedTopicId
          : topics[0].id;
      setTopicId(fallbackId);
      if (sourceMode === "topic") {
        handleGenerate(fallbackId);
      }
      return;
    }
    if (sourceMode === "topic") {
      handleGenerate(topicId || selectedTopicId || topics[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topics, language]);

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const correctCount = pack
    ? pack.checkpoints.filter((cp, i) => answers[i] === cp.correctIndex).length
    : 0;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <BookOpen className="h-3.5 w-3.5" />
              Active-Recall Studio
            </div>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900">
              Flashcards & Recall Checkpoints
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Turn any DSA lab or your own lecture notes into flip flashcards and quick recall tests
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSourceMode("topic")}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                sourceMode === "topic" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Curriculum Lab
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("notes")}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                sourceMode === "notes" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Paste Study Notes
            </button>
          </div>
        </div>

        <div className="mt-5">
          {sourceMode === "topic" ? (
            <div className="flex flex-wrap items-center gap-2">
              {topics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTopicId(t.id);
                    handleGenerate(t.id);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                    (topicId || topics[0]?.id) === t.id
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste your lecture notes, textbook paragraph, or algorithm summary (at least 30 characters)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={loading || notes.trim().length < 30}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4" />
                <span>{loading ? "Generating..." : "Generate Flashcards & Quiz"}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
        </div>
      </section>

      {pack && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Layers className="h-4 w-4 text-blue-600" />
                <span>Flashcards ({pack.flashcards.length})</span>
              </h3>
              <span className="text-xs font-medium text-slate-500">Click any card to flip</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {pack.flashcards.map((card) => {
                const flipped = Boolean(flippedIds[card.id]);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => toggleFlip(card.id)}
                    className={`flex min-h-[150px] flex-col justify-between rounded-xl border p-4 text-left transition ${
                      flipped
                        ? "border-emerald-300 bg-emerald-50/70"
                        : "border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          flipped ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {card.tag}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <RotateCw className="h-3 w-3" />
                        {flipped ? "Answer" : "Prompt"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-medium leading-relaxed text-slate-800">
                      {flipped ? card.back : card.front}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">Quick Recall Check</h3>
              {checkedQuiz && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-700">
                  {correctCount}/{pack.checkpoints.length} correct
                </span>
              )}
            </div>

            <div className="space-y-4">
              {pack.checkpoints.map((cp, qIdx) => (
                <div key={qIdx} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold leading-relaxed text-slate-900">
                    {qIdx + 1}. {cp.question}
                  </p>
                  <div className="space-y-1.5">
                    {cp.options.map((opt, oIdx) => {
                      const picked = answers[qIdx] === oIdx;
                      const isRight = checkedQuiz && oIdx === cp.correctIndex;
                      const isWrongPicked = checkedQuiz && picked && oIdx !== cp.correctIndex;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }));
                            setCheckedQuiz(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                            isRight
                              ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                              : isWrongPicked
                              ? "border-rose-400 bg-rose-50 text-rose-900"
                              : picked
                              ? "border-blue-500 bg-blue-50 text-blue-900"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span>{opt}</span>
                          {isRight && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                          {isWrongPicked && <X className="h-3.5 w-3.5 shrink-0 text-rose-600" />}
                        </button>
                      );
                    })}
                  </div>
                  {checkedQuiz && (
                    <p className="pt-1 text-xs leading-relaxed text-slate-600">{cp.explanation}</p>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCheckedQuiz(true)}
              disabled={Object.keys(answers).length < pack.checkpoints.length}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              <span>Check Recall Answers</span>
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
