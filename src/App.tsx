import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  Code2,
  Download,
  FileText,
  FlaskConical,
  Home,
  Lightbulb,
  Menu,
  MessageSquare,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Shield,
  Sparkles,
  Square,
  Terminal,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { tutorApi } from "./api";
import { EvalSuiteView } from "./components/EvalSuiteView";
import { StudyStudioView } from "./components/StudyStudioView";
import { TraceStepper } from "./components/TraceStepper";
import { extractSyllabusTextFromFile } from "./utils/extractFileText";
import {
  DiagnosticResponse,
  DiagnosticTopic,
  FixVerificationResult,
  HealthResponse,
  MasteryProofReport,
  MasteryTier,
  PedagogicalEvalReport,
  SocraticChatMessage,
  SubjectWorkspace,
  TopicMasteryRecord,
  TutorLanguage,
} from "./types";

type PageRoute = "home" | "lab" | "custom" | "studio" | "evals";
type LabStage = 1 | 2 | 3 | 4;

const MASTERY_STORAGE_KEY = "guruproof_mastery_v1";
const SUBJECTS_STORAGE_KEY = "guruproof_subjects_v1";
const TIER_RANK: Record<MasteryTier, number> = { new: 0, attempted: 1, familiar: 2, mastered: 3 };

const LANGUAGES: Array<{ id: TutorLanguage; label: string }> = [
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
  { id: "hi", label: "हिन्दी" },
];

const UI_COPY: Record<
  TutorLanguage,
  {
    diagnoseBtn: string;
    nextHintBtn: string;
    verifyFixBtn: string;
    resetCodeBtn: string;
    proveMasteryBtn: string;
    nextLabBtn: string;
  }
> = {
  en: {
    diagnoseBtn: "Diagnose & Continue",
    nextHintBtn: "Next Hint Tier",
    verifyFixBtn: "Run Invariant Tests",
    resetCodeBtn: "Reset Starter",
    proveMasteryBtn: "Verify Mastery",
    nextLabBtn: "Next Lab",
  },
  hinglish: {
    diagnoseBtn: "Concept Diagnose Karein",
    nextHintBtn: "Agla Hint Tier",
    verifyFixBtn: "Fix Verify Karein",
    resetCodeBtn: "Reset",
    proveMasteryBtn: "Mastery Verify Karein",
    nextLabBtn: "Next Lab",
  },
  hi: {
    diagnoseBtn: "निदान शुरू करें",
    nextHintBtn: "अगला संकेत स्तर",
    verifyFixBtn: "सुधार सत्यापित करें",
    resetCodeBtn: "रीसेट",
    proveMasteryBtn: "मास्टरी सत्यापित करें",
    nextLabBtn: "अगली लैब",
  },
};

function parseHashRoute(): { page: PageRoute; topicId?: string } {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (!hash) return { page: "home" };
  if (hash.startsWith("lab/")) return { page: "lab", topicId: hash.slice(4) };
  if (hash === "custom") return { page: "custom" };
  if (hash === "studio") return { page: "studio" };
  if (hash === "evals") return { page: "evals" };
  return { page: "home" };
}

export const SAMPLE_SYLLABI = [
  {
    label: "Operating Systems",
    name: "Operating Systems",
    text: "Unit 1: Process Scheduling & CPU Bursts (FCFS, SJF, Round Robin)\nUnit 2: Deadlocks & Banker's Safety Algorithm\nUnit 3: Virtual Memory, Paging & Page Replacement (LRU, Optimal)\nUnit 4: Synchronization, Mutexes & Semaphores",
  },
  {
    label: "DBMS & SQL",
    name: "Database Management",
    text: "Unit 1: Relational Algebra & SQL Joins\nUnit 2: Normalization (1NF, 2NF, 3NF, BCNF)\nUnit 3: ACID Transactions & Two-Phase Locking\nUnit 4: B+ Tree Indexing & Query Optimization",
  },
  {
    label: "System Design",
    name: "System Design",
    text: "Unit 1: Consistent Hashing & Load Balancing\nUnit 2: Rate Limiting (Token Bucket & Sliding Window)\nUnit 3: Distributed Caching & Write-Through Invalidation\nUnit 4: Message Queues & Idempotent Consumers",
  },
];

const SAMPLE_CUSTOM_SNIPPETS = [
  {
    label: "Binary Search Bug",
    code: `int binarySearch(int[] arr, int target) {\n  int left = 0, right = arr.length - 1;\n  while (left <= right) {\n    int mid = left + (right - left) / 2;\n    if (arr[mid] == target) return mid;\n    if (arr[mid] < target) left = mid;\n    else right = mid - 1;\n  }\n  return -1;\n}`,
  },
  {
    label: "Postfix Stack Bug",
    code: `int calculate(String expr) {\n  Stack<Integer> stack = new Stack<>();\n  for (char c : expr.toCharArray()) {\n    if (Character.isDigit(c)) stack.push(c - '0');\n    else {\n      int a = stack.pop();\n      int b = stack.pop();\n      if (c == '-') stack.push(a - b);\n    }\n  }\n  return stack.pop();\n}`,
  },
  {
    label: "Window Bounds Bug",
    code: `int maxWindowSum(int[] arr, int k) {\n  int sum = 0, best = 0;\n  for (int i = 0; i <= arr.length; i++) {\n    sum += arr[i];\n    if (i >= k) sum -= arr[i - k];\n    if (i >= k - 1) best = Math.max(best, sum);\n  }\n  return best;\n}`,
  },
];

function App() {
  const initialRoute = useMemo(() => parseHashRoute(), []);
  const [page, setPage] = useState<PageRoute>(initialRoute.page);
  const [labStage, setLabStage] = useState<LabStage>(1);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [language, setLanguage] = useState<TutorLanguage>("en");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [customSubjects, setCustomSubjects] = useState<SubjectWorkspace[]>(() => {
    try {
      const raw = localStorage.getItem(SUBJECTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [defaultTopics, setDefaultTopics] = useState<DiagnosticTopic[]>([]);
  const [activeSubjectId, setActiveSubjectId] = useState<string>("default-dsa");
  const [selectedTopicId, setSelectedTopicId] = useState<string>(initialRoute.topicId || "");
  const [evalReport, setEvalReport] = useState<PedagogicalEvalReport | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);

  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSyllabusText, setNewSyllabusText] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [extractingFile, setExtractingFile] = useState(false);
  const [generatingCurriculum, setGeneratingCurriculum] = useState(false);

  const [preAnswerIndex, setPreAnswerIndex] = useState<number | undefined>(undefined);
  const [hintLevel, setHintLevel] = useState<number>(1);
  const [editorCode, setEditorCode] = useState("");
  const [showStarterPeek, setShowStarterPeek] = useState(false);

  const [customCode, setCustomCode] = useState(
    `int binarySearch(int[] arr, int target) {\n  int left = 0, right = arr.length - 1;\n  while (left <= right) {\n    int mid = left + (right - left) / 2;\n    if (arr[mid] == target) return mid;\n    if (arr[mid] < target) left = mid;\n    else right = mid - 1;\n  }\n  return -1;\n}`
  );

  const [diagnosis, setDiagnosis] = useState<DiagnosticResponse | null>(null);
  const [fixResult, setFixResult] = useState<FixVerificationResult | null>(null);
  const [transferIndex, setTransferIndex] = useState<number | undefined>(undefined);
  const [masteryReport, setMasteryReport] = useState<MasteryProofReport | null>(null);

  const [chatMessages, setChatMessages] = useState<SocraticChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [masteryMap, setMasteryMap] = useState<Record<string, TopicMasteryRecord>>(() => {
    try {
      const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [loadingDiagnosis, setLoadingDiagnosis] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [loadingTransfer, setLoadingTransfer] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [labSearch, setLabSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | "Beginner" | "Intermediate">("all");

  const copy = UI_COPY[language];

  const subjects = useMemo<SubjectWorkspace[]>(
    () => [
      {
        id: "default-dsa",
        name: "DSA & Algorithms",
        isDefault: true,
        topics: defaultTopics,
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      ...customSubjects,
    ],
    [defaultTopics, customSubjects]
  );

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSubjectId) || subjects[0],
    [subjects, activeSubjectId]
  );

  const topics = useMemo(() => activeSubject?.topics || [], [activeSubject]);
  const filteredTopics = useMemo(() => {
    const q = labSearch.trim().toLowerCase();
    return topics.filter((t) => {
      const matchesDiff = difficultyFilter === "all" || t.difficulty === difficultyFilter;
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.expectedConcept.toLowerCase().includes(q);
      return matchesDiff && matchesQuery;
    });
  }, [topics, labSearch, difficultyFilter]);
  const allTopics = useMemo(() => subjects.flatMap((s) => s.topics), [subjects]);

  const activeTopic = useMemo(
    () => allTopics.find((t) => t.id === selectedTopicId) || topics[0] || allTopics[0] || null,
    [allTopics, topics, selectedTopicId]
  );

  const activeCode = page === "custom" ? customCode : editorCode;
  const codeLines = useMemo(() => activeCode.split(/\r?\n/), [activeCode]);
  const highlightedLine =
    page === "custom" ? (diagnosis?.brokenLine ?? 1) : (diagnosis?.brokenLine ?? activeTopic?.bugLine ?? 1);

  const navigate = (nextPage: PageRoute, topicId?: string) => {
    setPage(nextPage);
    setMobileNavOpen(false);
    setErrorBanner(null);
    if (nextPage === "lab" && topicId) {
      window.location.hash = `#/lab/${topicId}`;
    } else if (nextPage === "home") {
      window.location.hash = "#/";
    } else {
      window.location.hash = `#/${nextPage}`;
    }
  };

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setPage(parsed.page);
      if (parsed.topicId) {
        setSelectedTopicId(parsed.topicId);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAddSubjectModal(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("keydown", onKeyDown);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([tutorApi.getHealth(), tutorApi.getTopics(), tutorApi.getEvals()])
      .then(([h, topicList, evals]) => {
        if (!mounted) return;
        setHealth(h);
        setDefaultTopics(topicList);
        if (topicList.length > 0) {
          const allInitial = [...topicList, ...customSubjects.flatMap((s) => s.topics)];
          const picked =
            (initialRoute.topicId && allInitial.find((t) => t.id === initialRoute.topicId)) ||
            topicList[0];
          setSelectedTopicId(picked.id);
          setEditorCode(picked.buggyCode);
        }
        setEvalReport(evals);
      })
      .catch((err) => {
        if (mounted) setErrorBanner(err.message || "Failed to connect to GuruProof API");
      });
    return () => {
      mounted = false;
    };
  }, [initialRoute.topicId]);

  const promoteMastery = (
    topicId: string,
    nextTier: MasteryTier,
    patch: Partial<TopicMasteryRecord> = {}
  ) => {
    if (!topicId || topicId === "custom") return;
    setMasteryMap((prev) => {
      const existing = prev[topicId];
      const keepTier =
        existing && TIER_RANK[existing.tier] > TIER_RANK[nextTier] ? existing.tier : nextTier;
      const updated: Record<string, TopicMasteryRecord> = {
        ...prev,
        [topicId]: {
          topicId,
          tier: keepTier,
          preScorePct: patch.preScorePct ?? existing?.preScorePct ?? 25,
          postScorePct: patch.postScorePct ?? existing?.postScorePct,
          masteryDeltaPct: patch.masteryDeltaPct ?? existing?.masteryDeltaPct,
          hintsUsed: patch.hintsUsed ?? existing?.hintsUsed,
          updatedAt: new Date().toISOString(),
        },
      };
      try {
        localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
  };

  const openLab = (topic: DiagnosticTopic) => {
    setSelectedTopicId(topic.id);
    setEditorCode(topic.buggyCode);
    setLabStage(1);
    setPreAnswerIndex(undefined);
    setHintLevel(1);
    setDiagnosis(null);
    setFixResult(null);
    setTransferIndex(undefined);
    setMasteryReport(null);
    setChatMessages([]);
    setChatInput("");
    setShowStarterPeek(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    navigate("lab", topic.id);
  };

  const openCustomPage = () => {
    setDiagnosis(null);
    setFixResult(null);
    setChatMessages([]);
    setChatInput("");
    setHintLevel(1);
    navigate("custom");
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setExtractingFile(true);
    setErrorBanner(null);
    try {
      const text = await extractSyllabusTextFromFile(file);
      setNewSyllabusText(text);
      setUploadedFileName(file.name);
      if (!newSubjectName.trim()) {
        setNewSubjectName(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
      }
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to read uploaded file");
    } finally {
      setExtractingFile(false);
    }
  };

  const handleGenerateCurriculum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newSyllabusText.trim().length < 20) {
      setErrorBanner("Please upload a syllabus file or paste at least 20 characters of syllabus topics.");
      return;
    }
    setGeneratingCurriculum(true);
    setErrorBanner(null);
    try {
      const generated = await tutorApi.generateCurriculum({
        subjectName: newSubjectName.trim() || undefined,
        syllabusText: newSyllabusText,
        language,
      });
      const newSub: SubjectWorkspace = {
        id: `sub-${Date.now().toString(36)}`,
        name: generated.subjectName,
        provider: generated.provider,
        syllabusPreview: newSyllabusText.slice(0, 140),
        topics: generated.topics,
        createdAt: new Date().toISOString(),
      };
      const updated = [...customSubjects, newSub];
      setCustomSubjects(updated);
      try {
        localStorage.setItem(SUBJECTS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      setActiveSubjectId(newSub.id);
      if (newSub.topics[0]) {
        setSelectedTopicId(newSub.topics[0].id);
        setEditorCode(newSub.topics[0].buggyCode);
      }
      setShowAddSubjectModal(false);
      setNewSubjectName("");
      setNewSyllabusText("");
      setUploadedFileName(null);
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to generate curriculum from syllabus");
    } finally {
      setGeneratingCurriculum(false);
    }
  };

  const handleDeleteSubject = (subId: string) => {
    const updated = customSubjects.filter((s) => s.id !== subId);
    setCustomSubjects(updated);
    try {
      localStorage.setItem(SUBJECTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    if (activeSubjectId === subId) {
      setActiveSubjectId("default-dsa");
    }
  };

  const handleLanguageChange = async (nextLang: TutorLanguage) => {
    setLanguage(nextLang);
    if (diagnosis && (page === "lab" || page === "custom")) {
      setLoadingDiagnosis(true);
      try {
        const refreshed = await tutorApi.diagnose({
          topicId: page === "custom" ? "custom" : activeTopic?.id || "",
          language: nextLang,
          preAnswerIndex,
          hintLevel,
          customCode: page === "custom" ? customCode : undefined,
          topicPayload: page === "custom" ? undefined : activeTopic || undefined,
        });
        setDiagnosis(refreshed);
      } catch (err: any) {
        setErrorBanner(err.message);
      } finally {
        setLoadingDiagnosis(false);
      }
    }
  };

  const handleDiagnose = async (overrideHintLevel?: number, advanceStage = false) => {
    const isCustom = page === "custom";
    if (!isCustom && !activeTopic) return;
    const nextHint = overrideHintLevel ?? hintLevel;
    setHintLevel(nextHint);
    setLoadingDiagnosis(true);
    setErrorBanner(null);
    try {
      const res = await tutorApi.diagnose({
        topicId: isCustom ? "custom" : activeTopic!.id,
        language,
        preAnswerIndex,
        hintLevel: nextHint,
        customCode: isCustom ? customCode : undefined,
        topicPayload: isCustom ? undefined : activeTopic || undefined,
      });
      setDiagnosis(res);
      if (!isCustom && activeTopic) {
        promoteMastery(activeTopic.id, "attempted", { preScorePct: res.preScorePct });
      }
      if (advanceStage && !isCustom) {
        setLabStage(2);
      }
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setLoadingDiagnosis(false);
    }
  };

  const handleVerifyFix = async () => {
    const isCustom = page === "custom";
    if (!isCustom && !activeTopic) return;
    setLoadingVerify(true);
    setErrorBanner(null);
    try {
      const res = await tutorApi.verifyFix({
        topicId: isCustom ? "custom" : activeTopic!.id,
        fixedCode: isCustom ? customCode : editorCode,
        language,
        topicPayload: isCustom ? undefined : activeTopic || undefined,
      });
      setFixResult(res);
      if (res.passed && !isCustom && activeTopic) {
        promoteMastery(activeTopic.id, "familiar");
      }
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setLoadingVerify(false);
    }
  };

  const handleSendChat = async (overrideMsg?: string) => {
    const isCustom = page === "custom";
    if (!isCustom && !activeTopic) return;
    const text = (overrideMsg ?? chatInput).trim();
    if (!text || loadingChat) return;

    setChatMessages((prev) => [...prev, { role: "user", text }]);
    if (!overrideMsg) setChatInput("");
    setLoadingChat(true);
    try {
      const res = await tutorApi.socraticChat({
        topicId: isCustom ? "custom" : activeTopic!.id,
        language,
        message: text,
        code: isCustom ? customCode : editorCode,
        hintLevel: diagnosis?.hintLevel ?? hintLevel,
        history: chatMessages.slice(-4).map((m) => ({ role: m.role, text: m.text })),
        topicPayload: isCustom ? undefined : activeTopic || undefined,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: res.reply,
          spoilerGuardrailPassed: res.spoilerGuardrailPassed,
          provider: res.provider,
        },
      ]);
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to get Socratic follow-up");
    } finally {
      setLoadingChat(false);
    }
  };

  const toggleSpeakHint = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleSubmitTransfer = async () => {
    if (!activeTopic || transferIndex === undefined) return;
    setLoadingTransfer(true);
    setErrorBanner(null);
    try {
      const preScore =
        diagnosis?.preScorePct ?? (preAnswerIndex === activeTopic.preQuiz.correctIndex ? 100 : 25);
      const report = await tutorApi.submitTransferCheck({
        topicId: activeTopic.id,
        preScorePct: preScore,
        hintsUsed: diagnosis?.hintLevel ?? hintLevel,
        selectedIndex: transferIndex,
        language,
        topicPayload: activeTopic,
      });
      setMasteryReport(report);
      if (report.verdict === "VERIFIED MASTERY") {
        promoteMastery(activeTopic.id, "mastered", {
          preScorePct: report.preScorePct,
          postScorePct: report.postScorePct,
          masteryDeltaPct: report.masteryDeltaPct,
          hintsUsed: report.hintsUsed,
        });
      }
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleRefreshEvals = async () => {
    setEvalLoading(true);
    try {
      const data = await tutorApi.getEvals();
      setEvalReport(data);
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setEvalLoading(false);
    }
  };

  const handleAdvanceLab = () => {
    if (!activeTopic || topics.length === 0) return;
    const idx = topics.findIndex((t) => t.id === activeTopic.id);
    openLab(topics[(idx + 1) % topics.length]);
  };

  const masteredCount = topics.filter((t) => masteryMap[t.id]?.tier === "mastered").length;

  const navItems: Array<{ id: PageRoute; label: string; icon: React.ReactNode }> = [
    { id: "home", label: "Curriculum Hub", icon: <Home className="h-4 w-4" /> },
    { id: "lab", label: "Active Lab", icon: <Code2 className="h-4 w-4" /> },
    { id: "custom", label: "Custom Debugger", icon: <Terminal className="h-4 w-4" /> },
    { id: "studio", label: "Study Studio", icon: <BookOpen className="h-4 w-4" /> },
    { id: "evals", label: "Pedagogical Evals", icon: <FlaskConical className="h-4 w-4" /> },
  ];

  const renderTierBadge = (tier: MasteryTier) => {
    const styles: Record<MasteryTier, string> = {
      mastered: "bg-emerald-50 text-emerald-700 border-emerald-200",
      familiar: "bg-blue-50 text-blue-700 border-blue-200",
      attempted: "bg-amber-50 text-amber-700 border-amber-200",
      new: "bg-slate-100 text-slate-600 border-slate-200",
    };
    const labels: Record<MasteryTier, string> = {
      mastered: "Mastered",
      familiar: "Familiar",
      attempted: "Attempted",
      new: "Not started",
    };
    return (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles[tier]}`}>
        {labels[tier]}
      </span>
    );
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 lg:flex">
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-slate-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:self-start lg:translate-x-0 lg:pointer-events-auto ${
          mobileNavOpen ? "translate-x-0 pointer-events-auto" : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex h-full flex-col justify-between overflow-y-auto p-5">
          <div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate("home")}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                  <Code2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-base font-bold tracking-tight text-slate-900">GuruProof</div>
                  <div className="text-[11px] font-medium text-slate-500">Diagnostic AI Tutor</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-8 space-y-1">
              {navItems.map((item) => {
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      if (item.id === "lab") {
                        navigate("lab", activeTopic?.id || topics[0]?.id);
                      } else if (item.id === "custom") {
                        openCustomPage();
                      } else {
                        navigate(item.id);
                      }
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer: Mastery & Grounding Status */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Curriculum Mastery</span>
                <span className="font-mono text-emerald-700">
                  {masteredCount}/{topics.length || 4}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${topics.length ? (masteredCount / topics.length) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 px-1 text-xs font-medium text-slate-500">
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.status === "healthy" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{health?.integrations.olostep ? "Olostep Live Grounding" : "Curated CS Docs"}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-3.5 py-2.5 backdrop-blur-md sm:px-5 sm:py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="truncate text-xs font-semibold text-slate-700 sm:text-sm">
                {page === "home" && "Curriculum Overview"}
                {page === "lab" && (activeTopic?.title || "Interactive Lab")}
                {page === "custom" && "Custom Snippet Debugger"}
                {page === "studio" && "Study Studio"}
                {page === "evals" && "Pedagogical Evals"}
              </div>
            </div>

            {/* Language Selector */}
            <div className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold sm:text-xs">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => handleLanguageChange(lang.id)}
                  className={`rounded-lg px-2 py-1 transition sm:px-3 sm:py-1.5 ${
                    language === lang.id
                      ? "bg-white text-blue-600 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-5 pb-24 sm:px-5 sm:py-7 lg:pb-8">
          {errorBanner && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-bold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* PAGE 1: HOME / CURRICULUM HUB */}
          {page === "home" && (
            <div className="space-y-8">
              <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div className="max-w-2xl space-y-2">
                    <div className="text-xs font-medium text-slate-500">
                      Diagnostic coding tutor · English, Hinglish &amp; हिन्दी
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                      Pinpoint broken invariants. Verify real mastery.
                    </h1>
                    <p className="text-sm leading-relaxed text-slate-600">
                      Each lab guides you through 4 stages—Baseline Pre-Test, Socratic Diagnosis with 3D Memory Trace, Code Repair, and a Blind Transfer Check.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {topics[0] && (
                      <button
                        type="button"
                        onClick={() => openLab(activeTopic || topics[0])}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                      >
                        <Play className="h-4 w-4" />
                        <span>{activeTopic ? `Start ${activeTopic.title}` : "Start First Lab"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openCustomPage}
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Terminal className="h-4 w-4" />
                      <span>Debug Custom Code</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Multi-Subject Tab Switcher */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {subjects.map((sub) => {
                      const isActive = sub.id === activeSubject?.id;
                      const subMastered = sub.topics.filter((t) => masteryMap[t.id]?.tier === "mastered").length;
                      return (
                        <div
                          key={sub.id}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                            isActive
                              ? "border-blue-600 bg-blue-50 text-blue-700"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveSubjectId(sub.id)}
                            className="flex items-center gap-2"
                          >
                            <span>{sub.name}</span>
                            <span className="rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              {subMastered}/{sub.topics.length}
                            </span>
                          </button>
                          {!sub.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSubject(sub.id)}
                              title={`Remove ${sub.name}`}
                              aria-label={`Remove ${sub.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowAddSubjectModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Subject</span>
                    </button>
                  </div>
                  {Object.keys(masteryMap).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMasteryMap({});
                        try {
                          localStorage.removeItem(MASTERY_STORAGE_KEY);
                        } catch {
                          // ignore
                        }
                      }}
                      className="text-xs font-semibold text-slate-500 underline hover:text-slate-800"
                    >
                      Reset mastery progress
                    </button>
                  )}
                </div>

                {showAddSubjectModal && (
                  <form
                    onSubmit={handleGenerateCurriculum}
                    className="space-y-4 rounded-2xl border border-blue-200 bg-white p-6 shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Upload Syllabus &amp; Generate AI Curriculum
                        </h3>
                        <p className="text-xs text-slate-500">
                          Upload any PDF, TXT, MD, CSV, or JSON syllabus (or paste topics) to create a new subject tab.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddSubjectModal(false)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Subject Name
                        </label>
                        <input
                          type="text"
                          value={newSubjectName}
                          onChange={(e) => setNewSubjectName(e.target.value)}
                          placeholder="e.g., Operating Systems, DBMS, Python..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Upload Syllabus File (PDF / Text / Any)
                        </label>
                        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-blue-300 bg-blue-50/50 px-3.5 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">
                          <span className="flex items-center gap-2 truncate">
                            <Upload className="h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {extractingFile
                                ? "Reading file..."
                                : uploadedFileName || "Choose .pdf, .txt, .md, .csv..."}
                            </span>
                          </span>
                          <FileText className="h-4 w-4 shrink-0 opacity-70" />
                          <input
                            type="file"
                            accept=".pdf,.txt,.md,.csv,.json,.html,.xml,text/*,application/pdf"
                            onChange={(e) => handleFileUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Syllabus Content / Units Preview
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-400">Quick sample:</span>
                          {SAMPLE_SYLLABI.map((sample) => (
                            <button
                              key={sample.label}
                              type="button"
                              onClick={() => {
                                setNewSubjectName(sample.name);
                                setNewSyllabusText(sample.text);
                                setUploadedFileName(null);
                              }}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                            >
                              {sample.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        rows={4}
                        value={newSyllabusText}
                        onChange={(e) => setNewSyllabusText(e.target.value)}
                        placeholder="Paste your syllabus units/topics here, or upload a PDF/file above..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setShowAddSubjectModal(false)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={generatingCurriculum || extractingFile || newSyllabusText.trim().length < 20}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{generatingCurriculum ? "Generating Curriculum..." : "Generate Subject Curriculum"}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Lab Search & Difficulty Filter */}
                {topics.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={labSearch}
                        onChange={(e) => setLabSearch(e.target.value)}
                        placeholder="Search labs"
                        aria-label="Search labs"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                      {(["all", "Beginner", "Intermediate"] as const).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setDifficultyFilter(diff)}
                          className={`rounded-lg px-3 py-1.5 transition ${
                            difficultyFilter === diff
                              ? "bg-blue-50 text-blue-700"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {diff === "all" ? "All" : diff}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredTopics.map((topic) => {
                    const record = masteryMap[topic.id];
                    const tier: MasteryTier = record?.tier || "new";
                    return (
                      <div
                        key={topic.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-blue-600">
                              {topic.category} · {topic.difficulty}
                            </span>
                            {renderTierBadge(tier)}
                          </div>
                          <h3 className="mt-2.5 text-lg font-semibold text-slate-900">{topic.title}</h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {topic.expectedConcept}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                          <span className="font-mono text-xs tabular-nums text-slate-500">
                            {record?.masteryDeltaPct !== undefined
                              ? `Last gain: +${record.masteryDeltaPct}%`
                              : "4 guided stages"}
                          </span>
                          <button
                            type="button"
                            onClick={() => openLab(topic)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-600"
                          >
                            <span>{tier === "new" ? "Start Lab" : "Open Lab"}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {filteredTopics.length === 0 && topics.length > 0 && (
                    <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        No labs match &ldquo;{labSearch}&rdquo; ({difficultyFilter}).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setLabSearch("");
                          setDifficultyFilter("all");
                        }}
                        className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Clear filters
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* PAGE 2: GUIDED 4-STAGE LAB WORKSPACE (1 STAGE AT A TIME) */}
          {page === "lab" && activeTopic && (
            <div className="space-y-6">
              {/* Stepper Header */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => navigate("home")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>All Labs</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { num: 1 as LabStage, label: "1. Pre-Test" },
                      { num: 2 as LabStage, label: "2. Diagnose & Learn" },
                      { num: 3 as LabStage, label: "3. Fix Code" },
                      { num: 4 as LabStage, label: "4. Prove Mastery" },
                    ].map((s) => {
                      const active = labStage === s.num;
                      const done = labStage > s.num;
                      return (
                        <button
                          key={s.num}
                          type="button"
                          onClick={() => setLabStage(s.num)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "bg-blue-600 text-white shadow-sm"
                              : done
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" />}
                          <span>{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* STAGE 1: PRE-TEST */}
              {labStage === 1 && (
                <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                    Stage 1 of 4 · Baseline Check
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{activeTopic.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Answer this quick intuition check before unlocking Socratic hints.
                  </p>

                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm font-semibold leading-relaxed text-slate-900">
                      {activeTopic.preQuiz.question[language]}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {activeTopic.preQuiz.options[language].map((opt, idx) => {
                      const chosen = preAnswerIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPreAnswerIndex(idx)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                            chosen
                              ? "border-blue-600 bg-blue-50 text-blue-900"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                              chosen ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setShowStarterPeek((p) => !p)}
                      className="text-xs font-semibold text-slate-500 underline hover:text-slate-800"
                    >
                      {showStarterPeek ? "Hide starter code" : "Peek at buggy starter code"}
                    </button>
                    {showStarterPeek && (
                      <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
                        {activeTopic.buggyCode}
                      </pre>
                    )}
                  </div>

                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDiagnose(1, true)}
                      disabled={loadingDiagnosis}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                    >
                      <span>{loadingDiagnosis ? "Analyzing..." : copy.diagnoseBtn}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              )}

              {/* STAGE 2: DIAGNOSE, SOCRATIC CHAT & 3D TRACE */}
              {labStage === 2 && (
                <div className="space-y-6">
                  {!diagnosis ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                      <p className="text-sm text-slate-600">Run diagnosis to inspect the misconception and 3D trace.</p>
                      <button
                        type="button"
                        onClick={() => handleDiagnose(1, false)}
                        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"
                      >
                        Run Diagnosis Now
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Left: Diagnosis + Hints + Socratic Chat */}
                      <div className="space-y-5 lg:col-span-6">
                        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-rose-900">
                              {diagnosis.misconceptionDetected}
                            </span>
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-800">
                              Line {diagnosis.brokenLine} · Pre-test {diagnosis.preScorePct}%
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-rose-900/80">
                            {diagnosis.diagnosisSummary}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                              <Lightbulb className="h-4 w-4 text-amber-500" />
                              Socratic Hint {diagnosis.hintLevel} of 3
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                              <Shield className="h-3 w-3" />
                              0% Spoiler Leak
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-slate-700">{diagnosis.socraticHint}</p>

                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            {diagnosis.hintLevel < 3 && (
                              <button
                                type="button"
                                onClick={() => handleDiagnose(diagnosis.hintLevel + 1)}
                                disabled={loadingDiagnosis}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                              >
                                {copy.nextHintBtn} ({diagnosis.hintLevel + 1}/3)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleSpeakHint(diagnosis.socraticHint)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isSpeaking ? (
                                <Square className="h-3.5 w-3.5 text-rose-600" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5 text-blue-600" />
                              )}
                              <span>{isSpeaking ? "Stop Voice" : "Listen"}</span>
                            </button>
                          </div>
                        </div>

                        {/* Socratic Chat */}
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                          <div className="mb-2.5 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                              <MessageSquare className="h-4 w-4 text-blue-600" />
                              Ask Socratic Tutor
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">Anti-spoiler active</span>
                          </div>

                          <div className="mb-3 flex flex-wrap gap-1.5">
                            {[
                              "Why does this fail on edge cases?",
                              "Trace smallest input step by step",
                              "Explain simpler",
                            ].map((q) => (
                              <button
                                key={q}
                                type="button"
                                onClick={() => handleSendChat(q)}
                                disabled={loadingChat}
                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                              >
                                {q}
                              </button>
                            ))}
                          </div>

                          {chatMessages.length > 0 && (
                            <div className="mb-3 max-h-48 space-y-2 overflow-y-auto pr-1">
                              {chatMessages.map((msg, i) => (
                                <div
                                  key={i}
                                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                    msg.role === "user"
                                      ? "ml-8 bg-blue-600 text-white"
                                      : "mr-4 border border-slate-200 bg-slate-50 text-slate-800"
                                  }`}
                                >
                                  <div className="mb-0.5 flex items-center justify-between font-mono text-[10px] opacity-75">
                                    <span>{msg.role === "user" ? "You" : "GuruProof"}</span>
                                    {msg.role === "tutor" && msg.spoilerGuardrailPassed && (
                                      <span className="text-emerald-700">Guardrail OK</span>
                                    )}
                                  </div>
                                  <div>{msg.text}</div>
                                </div>
                              ))}
                            </div>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleSendChat();
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              placeholder="Ask why a line fails..."
                              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={loadingChat || !chatInput.trim()}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Ask
                            </button>
                          </form>
                        </div>
                      </div>

                      {/* Right: 3D Memory Trace + Grounded Docs */}
                      <div className="space-y-5 lg:col-span-6">
                        <TraceStepper
                          topicId={activeTopic.id}
                          buggyTrace={diagnosis.visualTrace}
                          fixedTrace={activeTopic.visualTraceFixed}
                          showFixedTrace={Boolean(fixResult?.passed)}
                        />

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                          <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-900">Grounded References</span>
                            <span className="font-mono text-xs text-slate-400">Olostep Search</span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {diagnosis.citations.map((c, idx) => (
                              <a
                                key={idx}
                                href={c.url}
                                target="_blank"
                                rel="noreferrer"
                                className="group block py-2.5 first:pt-0 last:pb-0"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 group-hover:text-blue-600">
                                  <span className="truncate">{c.title}</span>
                                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                  {c.snippet
                                    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
                                    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
                                    .replace(/https?:\/\/\S+/g, "")
                                    .trim()}
                                </p>
                              </a>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => setLabStage(1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to Pre-Test
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabStage(3)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                    >
                      <span>Proceed to Code Repair</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: CODE REPAIR & TEST RUNNER */}
              {labStage === 3 && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold text-slate-900">Repair Invariant & Verify</h2>
                          <p className="text-xs text-slate-500">
                            Inspect near <span className="font-mono font-semibold text-rose-600">Line {highlightedLine}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditorCode(activeTopic.buggyCode);
                            setFixResult(null);
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{copy.resetCodeBtn}</span>
                        </button>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                        <div className="flex items-center justify-between gap-4 border-b border-slate-800 bg-slate-950 px-4 py-2 font-mono text-xs text-slate-400">
                          <span className="shrink-0 text-slate-200">Solution.java</span>
                          <span className="truncate">{activeTopic.expectedConcept}</span>
                        </div>
                        <div className="flex">
                          <div
                            aria-hidden="true"
                            className="select-none border-r border-slate-800 bg-slate-950/60 py-4 pl-3 pr-2.5 text-right font-mono text-xs leading-[1.625] text-slate-500"
                          >
                            {codeLines.map((_, idx) => {
                              const lineNum = idx + 1;
                              const isFault = lineNum === highlightedLine && !fixResult?.passed;
                              return (
                                <div key={lineNum} className={isFault ? "font-bold text-rose-400" : ""}>
                                  {lineNum}
                                </div>
                              );
                            })}
                          </div>
                          <textarea
                            value={editorCode}
                            onChange={(e) => setEditorCode(e.target.value)}
                            rows={Math.max(10, codeLines.length)}
                            spellCheck={false}
                            className="w-full resize-y bg-transparent p-4 font-mono text-[13px] leading-[1.625] text-slate-100 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={handleVerifyFix}
                          disabled={loadingVerify}
                          className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" />
                          <span>{loadingVerify ? "Running tests..." : copy.verifyFixBtn}</span>
                        </button>

                        {fixResult && (
                          <span
                            className={`font-mono text-xs font-bold ${
                              fixResult.passed ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {fixResult.testsPassed} / {fixResult.testsRun} tests passed
                          </span>
                        )}
                      </div>
                    </section>

                    <section className="space-y-4 lg:col-span-5">
                      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-900">Automated Test Cases</h3>
                        {fixResult ? (
                          <div className="mt-3 space-y-3">
                            <div
                              className={`rounded-xl border p-3 text-xs font-medium leading-relaxed ${
                                fixResult.passed
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-rose-200 bg-rose-50 text-rose-900"
                              }`}
                            >
                              {fixResult.feedback}
                            </div>
                            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                              {fixResult.testCases.map((tc, i) => (
                                <div key={i} className="p-3 text-xs">
                                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                                    {tc.passed ? (
                                      <Check className="h-4 w-4 text-emerald-600" />
                                    ) : (
                                      <X className="h-4 w-4 text-rose-600" />
                                    )}
                                    <span>{tc.name}</span>
                                  </div>
                                  <div className="mt-1 font-mono text-[11px] text-slate-500">
                                    Expected: {tc.expected} · Actual:{" "}
                                    <span className={tc.passed ? "text-emerald-700" : "text-rose-700"}>
                                      {tc.actual}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">
                            Edit the code on the left and click &quot;Run Invariant Tests&quot; to verify edge cases.
                          </p>
                        )}
                      </div>

                      <TraceStepper
                        topicId={activeTopic.id}
                        buggyTrace={diagnosis?.visualTrace || activeTopic.visualTraceBuggy}
                        fixedTrace={activeTopic.visualTraceFixed}
                        showFixedTrace={Boolean(fixResult?.passed)}
                      />
                    </section>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => setLabStage(2)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to Diagnosis
                    </button>
                    <button
                      type="button"
                      onClick={() => setLabStage(4)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                    >
                      <span>Unlock Blind Transfer</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 4: BLIND TRANSFER POST-TEST & MASTERY CERTIFICATE */}
              {labStage === 4 && (
                <div className="mx-auto max-w-2xl space-y-6">
                  <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                        Stage 4 of 4 · Blind Mastery Check
                      </span>
                      {fixResult?.readyForTransferTest && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Green build verified
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      Prove Understanding on an Unseen Edge Case
                    </h2>
                    <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold leading-relaxed text-slate-900">
                      {activeTopic.transferTest.question[language]}
                    </p>

                    <div className="mt-4 space-y-2.5">
                      {activeTopic.transferTest.options[language].map((opt, idx) => {
                        const selected = transferIndex === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setTransferIndex(idx)}
                            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                              selected
                                ? "border-blue-600 bg-blue-50 text-blue-900"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                                selected ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-6 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setLabStage(3)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Code
                      </button>

                      <button
                        type="button"
                        onClick={handleSubmitTransfer}
                        disabled={transferIndex === undefined || loadingTransfer}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
                      >
                        <span>{loadingTransfer ? "Evaluating..." : copy.proveMasteryBtn}</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </section>

                  {masteryReport && (
                    <section className="rounded-2xl border border-emerald-200 bg-white p-7 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award
                            className={`h-5 w-5 ${
                              masteryReport.verdict === "VERIFIED MASTERY"
                                ? "text-emerald-600"
                                : "text-amber-500"
                            }`}
                          />
                          <h3 className="text-lg font-bold text-slate-900">
                            {masteryReport.verdict === "VERIFIED MASTERY"
                              ? "Verified Mastery Certificate"
                              : "Needs More Practice"}
                          </h3>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600">
                          {masteryReport.pedagogicalEval.languageFidelity}
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 sm:gap-4">
                        <div>
                          <div className="text-xs font-medium text-slate-500">Mastery gain</div>
                          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600">
                            +{masteryReport.masteryDeltaPct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-slate-500">Pre-test</div>
                          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-700">
                            {masteryReport.preScorePct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-slate-500">Post-test</div>
                          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                            {masteryReport.postScorePct}%
                          </div>
                        </div>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-slate-600">
                        {masteryReport.transferExplanation}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <span className="font-mono text-xs text-slate-500">
                          Hints {masteryReport.hintsUsed}/3 · Spoiler leak {masteryReport.pedagogicalEval.spoilerLeakPct}%
                        </span>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob(
                                [JSON.stringify({ topic: activeTopic.title, subject: activeSubject?.name, ...masteryReport }, null, 2)],
                                { type: "application/json" }
                              );
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = `guruproof-${activeTopic.id}-mastery.json`;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Export JSON
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print Proof
                          </button>
                          <button
                            type="button"
                            onClick={handleAdvanceLab}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                          >
                            <span>{copy.nextLabBtn}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PAGE 3: STANDALONE CUSTOM CODE DEBUGGER */}
          {page === "custom" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <Terminal className="h-3.5 w-3.5" />
                    Custom Code Sandbox
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-slate-900">
                    Diagnose & Verify Your Own Snippet
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Paste any Java or DSA loop/pointer snippet to detect invariants and run safety checks.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Load sample:</span>
                  {SAMPLE_CUSTOM_SNIPPETS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setCustomCode(sample.code);
                        setDiagnosis(null);
                        setFixResult(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={12}
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 p-4 font-mono text-[13px] leading-relaxed text-slate-100 focus:outline-none"
                />

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => handleDiagnose(1, false)}
                    disabled={loadingDiagnosis || !customCode.trim()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    <span>{loadingDiagnosis ? "Diagnosing..." : "Diagnose Snippet"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyFix}
                    disabled={loadingVerify || !customCode.trim()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>{loadingVerify ? "Verifying..." : "Verify Invariants"}</span>
                  </button>
                </div>

                {fixResult && (
                  <div
                    className={`rounded-xl border p-4 text-xs leading-relaxed ${
                      fixResult.passed
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <div className="font-bold">
                      {fixResult.testsPassed}/{fixResult.testsRun} invariant checks passed
                    </div>
                    <p className="mt-1">{fixResult.feedback}</p>
                  </div>
                )}
              </section>

              <section className="space-y-5 lg:col-span-6">
                {diagnosis ? (
                  <>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{diagnosis.misconceptionDetected}</span>
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-700">
                          Line {diagnosis.brokenLine}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">{diagnosis.diagnosisSummary}</p>
                      <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-sm text-blue-900">
                        <span className="font-bold">Socratic Hint: </span>
                        {diagnosis.socraticHint}
                      </div>
                    </div>

                    <TraceStepper
                      topicId="custom"
                      buggyTrace={diagnosis.visualTrace}
                      fixedTrace={diagnosis.visualTrace}
                      showFixedTrace={Boolean(fixResult?.passed)}
                    />
                  </>
                ) : (
                  <div className="flex h-full min-h-[280px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                    Click &quot;Diagnose Snippet&quot; to see line-level fault analysis, 3D trace, and grounded docs.
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PAGE 4: STUDY STUDIO */}
          {page === "studio" && (
            <StudyStudioView topics={topics} selectedTopicId={selectedTopicId} language={language} />
          )}

          {/* PAGE 5: PEDAGOGICAL EVALS */}
          {page === "evals" && (
            <EvalSuiteView report={evalReport} loading={evalLoading} onRefresh={handleRefreshEvals} />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden">
          {[
            { id: "home" as PageRoute, label: "Hub", icon: <Home className="h-4 w-4" /> },
            { id: "lab" as PageRoute, label: "Lab", icon: <Code2 className="h-4 w-4" /> },
            { id: "custom" as PageRoute, label: "Custom", icon: <Terminal className="h-4 w-4" /> },
            { id: "studio" as PageRoute, label: "Studio", icon: <BookOpen className="h-4 w-4" /> },
            { id: "evals" as PageRoute, label: "Evals", icon: <FlaskConical className="h-4 w-4" /> },
          ].map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (item.id === "lab") {
                    navigate("lab", activeTopic?.id || topics[0]?.id);
                  } else if (item.id === "custom") {
                    openCustomPage();
                  } else {
                    navigate(item.id);
                  }
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                  active ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;
