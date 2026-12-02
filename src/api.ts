import {
  DiagnosticResponse,
  DiagnosticTopic,
  FixVerificationResult,
  HealthResponse,
  MasteryProofReport,
  PedagogicalEvalReport,
  StudyPackResponse,
  TutorLanguage,
} from "./types";

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const raw = await res.text();
  let payload: any = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error(raw || `Invalid server response (${res.status})`);
  }
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export const tutorApi = {
  getHealth: () => requestJson<HealthResponse>("/api/health"),

  getTopics: async (): Promise<DiagnosticTopic[]> => {
    const res = await requestJson<{ success: boolean; topics: DiagnosticTopic[] }>("/api/topics");
    return res.topics;
  },

  diagnose: async (params: {
    topicId: string;
    language: TutorLanguage;
    preAnswerIndex?: number;
    hintLevel?: number;
    customCode?: string;
    topicPayload?: DiagnosticTopic;
  }): Promise<DiagnosticResponse> => {
    const res = await requestJson<{ success: boolean; data: DiagnosticResponse }>("/api/diagnose", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  verifyFix: async (params: {
    topicId: string;
    fixedCode: string;
    language: TutorLanguage;
    topicPayload?: DiagnosticTopic;
  }): Promise<FixVerificationResult> => {
    const res = await requestJson<{ success: boolean; data: FixVerificationResult }>("/api/verify-fix", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  submitTransferCheck: async (params: {
    topicId: string;
    preScorePct: number;
    hintsUsed: number;
    selectedIndex: number;
    language: TutorLanguage;
    topicPayload?: DiagnosticTopic;
  }): Promise<MasteryProofReport> => {
    const res = await requestJson<{ success: boolean; data: MasteryProofReport }>("/api/transfer-check", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  getEvals: async (): Promise<PedagogicalEvalReport> => {
    const res = await requestJson<{ success: boolean; data: PedagogicalEvalReport }>("/api/evals");
    return res.data;
  },

  askTutor: async (params: {
    topicId: string;
    question: string;
    language: TutorLanguage;
    currentCode?: string;
  }): Promise<{ answer: string; spoilerGuardrailPassed: boolean; provider: string }> => {
    const res = await requestJson<{
      success: boolean;
      data: { answer: string; spoilerGuardrailPassed: boolean; provider: string };
    }>("/api/ask-tutor", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  socraticChat: async (params: {
    topicId: string;
    language: TutorLanguage;
    message: string;
    code?: string;
    hintLevel?: number;
    history?: Array<{ role: "user" | "tutor"; text: string }>;
    topicPayload?: DiagnosticTopic;
  }): Promise<{ reply: string; spoilerGuardrailPassed: boolean; provider: string }> => {
    const res = await requestJson<{
      success: boolean;
      data: { reply: string; spoilerGuardrailPassed: boolean; provider: string };
    }>("/api/chat", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  generateStudyPack: async (params: {
    topicId?: string;
    notes?: string;
    language: TutorLanguage;
    topicPayload?: DiagnosticTopic;
  }): Promise<StudyPackResponse> => {
    const res = await requestJson<{ success: boolean; data: StudyPackResponse }>("/api/study-pack", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },

  generateCurriculum: async (params: {
    subjectName?: string;
    syllabusText: string;
    language: TutorLanguage;
  }): Promise<{ subjectName: string; topics: DiagnosticTopic[]; provider: string }> => {
    const res = await requestJson<{
      success: boolean;
      data: { subjectName: string; topics: DiagnosticTopic[]; provider: string };
    }>("/api/generate-curriculum", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  },
};
