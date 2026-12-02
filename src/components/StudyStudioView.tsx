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

  useEffect(() => {
    if (selectedTopicId && !topicId) {
      setTopicId(selectedTopicId);
    }
  }, [selectedTopicId, topicId]);

  const handleGenerate = async (overrideTopicId?: string) => {
    setLoading(true);
    setError(null);
    setFlippedIds({});
    setAnswers({});
    setCheckedQuiz(false);
    try {
      const targetTopic = overrideTopicId || topicId || topics[0]?.id;
      const data = await tutorApi.generateStudyPack({
        topicId: sourceMode === "topic" ? targetTopic : undefined,
        notes: sourceMode === "notes" ? notes : undefined,
        language,
      });
      setPack(data);
    } catch (err: any) {
      setError(err.message || "Failed to generate study pack");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (topics.length > 0 && !pack && sourceMode === "topic") {
      handleGenerate(selectedTopicId || topics[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topics.length, language]);

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const correctCount = pack
    ? pack.checkpoints.filter((cp, i) => answers[i] === cp.correctIndex).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Studio Source Controls */}
      <section className="rounded-[14px] border border-[#eef0f5]/[0.08] bg-[#11141c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-[16px] font-medium text-[#eef0f5]">
              <BookOpen className="h-4 w-4 text-[#38bdf8]" strokeWidth={1.5} />
              <span>Study Studio — Active-Recall Flashcards & Quick Check</span>
            </h2>
            <p className="mt-1 text-[13px] text-[#7a8296]">
              Generate grounded flashcards and checkpoints from any DSA lab or your own lecture notes
            </p>
          </div>

          <div className="inline-flex rounded-[8px] border border-[#eef0f5]/[0.08] bg-[#07080d] p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setSourceMode("topic")}
              className={`rounded-[6px] px-3 py-1.5 font-medium transition-colors ${
                sourceMode === "topic" ? "bg-[#1a1e28] text-[#38bdf8]" : "text-[#7a8296] hover:text-[#eef0f5]"
              }`}
            >
              Curriculum Lab
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("notes")}
              className={`rounded-[6px] px-3 py-1.5 font-medium transition-colors ${
                sourceMode === "notes" ? "bg-[#1a1e28] text-[#38bdf8]" : "text-[#7a8296] hover:text-[#eef0f5]"
              }`}
            >
              Paste Study Notes
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3">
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
                  className={`rounded-[8px] border px-3 py-2 text-[13px] transition-colors ${
                    (topicId || topics[0]?.id) === t.id
                      ? "border-[#38bdf8]/50 bg-[#1a1e28] font-medium text-[#eef0f5]"
                      : "border-[#eef0f5]/[0.08] bg-[#07080d]/60 text-[#a3a9b8] hover:text-[#eef0f5]"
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
                className="w-full rounded-[8px] border border-[#eef0f5]/[0.08] bg-[#07080d] p-3 text-[13px] leading-relaxed text-[#eef0f5] placeholder-[#7a8296] focus:border-[#38bdf8]/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={loading || notes.trim().length < 30}
                className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[#eef0f5] px-4 text-[13px] font-medium text-[#07080d] transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4 text-[#07080d]" strokeWidth={1.5} />
                <span>{loading ? "Generating..." : "Generate flashcards & checkpoint"}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-[8px] border border-[#e5484d]/30 bg-[#07080d] px-3 py-2 text-[12px] text-[#e5484d]">
              {error}
            </div>
          )}
        </div>
      </section>

      {pack && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Flashcards Grid */}
          <section className="space-y-4 rounded-[14px] border border-[#eef0f5]/[0.08] bg-[#11141c] p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[15px] font-medium text-[#eef0f5]">
                <Layers className="h-4 w-4 text-[#38bdf8]" strokeWidth={1.5} />
                <span>Active-Recall Flashcards ({pack.flashcards.length})</span>
              </h3>
              <span className="font-mono text-[12px] text-[#7a8296]">Click card to flip</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pack.flashcards.map((card) => {
                const flipped = Boolean(flippedIds[card.id]);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => toggleFlip(card.id)}
                    className={`flex min-h-[140px] flex-col justify-between rounded-[10px] border p-4 text-left transition-colors ${
                      flipped
                        ? "border-[#4cc38a]/40 bg-[#07080d]"
                        : "border-[#eef0f5]/[0.08] bg-[#1a1e28]/70 hover:border-[#38bdf8]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-[4px] border border-[#eef0f5]/[0.08] bg-[#11141c] px-2 py-0.5 font-mono text-[11px] text-[#38bdf8]">
                        {card.tag}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#7a8296]">
                        <RotateCw className="h-3 w-3" strokeWidth={1.5} />
                        {flipped ? "Answer" : "Prompt"}
                      </span>
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-[#eef0f5]">
                      {flipped ? card.back : card.front}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Checkpoints */}
          <section className="space-y-4 rounded-[14px] border border-[#eef0f5]/[0.08] bg-[#11141c] p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-medium text-[#eef0f5]">Quick Recall Check</h3>
              {checkedQuiz && (
                <span className="font-mono text-[12px] text-[#4cc38a]">
                  {correctCount}/{pack.checkpoints.length} correct
                </span>
              )}
            </div>

            <div className="space-y-5">
              {pack.checkpoints.map((cp, qIdx) => (
                <div key={qIdx} className="space-y-2 rounded-[10px] border border-[#eef0f5]/[0.06] bg-[#07080d]/70 p-4">
                  <p className="text-[13px] font-medium leading-relaxed text-[#eef0f5]">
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
                          className={`flex w-full items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-left text-[12px] transition-colors ${
                            isRight
                              ? "border-[#4cc38a]/50 bg-[#4cc38a]/10 text-[#eef0f5]"
                              : isWrongPicked
                              ? "border-[#e5484d]/50 bg-[#e5484d]/10 text-[#eef0f5]"
                              : picked
                              ? "border-[#38bdf8]/50 bg-[#1a1e28] text-[#eef0f5]"
                              : "border-[#eef0f5]/[0.08] bg-[#11141c] text-[#a3a9b8] hover:text-[#eef0f5]"
                          }`}
                        >
                          <span>{opt}</span>
                          {isRight && <Check className="h-3.5 w-3.5 shrink-0 text-[#4cc38a]" />}
                          {isWrongPicked && <X className="h-3.5 w-3.5 shrink-0 text-[#e5484d]" />}
                        </button>
                      );
                    })}
                  </div>
                  {checkedQuiz && (
                    <p className="pt-1 text-[12px] leading-relaxed text-[#a3a9b8]">
                      {cp.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCheckedQuiz(true)}
              disabled={Object.keys(answers).length < pack.checkpoints.length}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#38bdf8] px-4 text-[13px] font-medium text-[#07080d] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Check className="h-4 w-4 text-[#07080d]" strokeWidth={1.5} />
              <span>Check recall answers</span>
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
