import express from "express";
import cors from "cors";
import { CURRICULUM_TOPICS, TutorLanguage } from "./curriculum";
import { dispatchMasteryEvent } from "./n8nWebhook";
import { tutorEngine } from "./tutorEngine";

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "2mb" }));

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "GuruProof Diagnostic AI Tutor",
    track: "Track C3: A Tutor for Every Learner (Homingo Hackathon Edition 01)",
    integrations: {
      olostep: Boolean(process.env.OLOSTEP_API_KEY),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      n8n: Boolean(process.env.N8N_WEBHOOK_URL),
    },
    timestamp: new Date().toISOString(),
  });
});

router.get("/topics", (req, res) => {
  res.json({
    success: true,
    topics: CURRICULUM_TOPICS,
  });
});

router.post("/diagnose", async (req, res) => {
  try {
    const { topicId, language, preAnswerIndex, hintLevel, customCode, topicPayload } = req.body || {};
    if (!topicId) {
      return res.status(400).json({ success: false, error: "topicId is required" });
    }
    const result = await tutorEngine.diagnose({
      topicId,
      language: (language as TutorLanguage) || "en",
      preAnswerIndex,
      hintLevel,
      customCode,
      topicPayload,
    });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/verify-fix", (req, res) => {
  try {
    const { topicId, fixedCode, language, topicPayload } = req.body || {};
    if (!topicId || typeof fixedCode !== "string") {
      return res.status(400).json({ success: false, error: "topicId and fixedCode are required" });
    }
    const result = tutorEngine.verifyStudentFix(topicId, fixedCode, (language as TutorLanguage) || "en", topicPayload);
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/transfer-check", (req, res) => {
  try {
    const { topicId, preScorePct, hintsUsed, selectedIndex, language, topicPayload } = req.body || {};
    if (!topicId || typeof selectedIndex !== "number") {
      return res.status(400).json({ success: false, error: "topicId and selectedIndex are required" });
    }
    const report = tutorEngine.evaluateTransferQuiz({
      topicId,
      preScorePct: Number(preScorePct ?? 25),
      hintsUsed: Number(hintsUsed ?? 1),
      selectedIndex,
      language: (language as TutorLanguage) || "en",
      topicPayload,
    });
    void dispatchMasteryEvent(report);
    res.json({ success: true, data: report });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/ask-tutor", async (req, res) => {
  try {
    const { topicId, question, language, currentCode, topicPayload } = req.body || {};
    if (!topicId || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ success: false, error: "topicId and question are required" });
    }
    const result = await tutorEngine.askFollowUp({
      topicId,
      question: question.trim(),
      language: (language as TutorLanguage) || "en",
      currentCode,
      topicPayload,
    });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get("/evals", (req, res) => {
  res.json({ success: true, data: tutorEngine.runPedagogicalEvals() });
});

router.post("/chat", async (req, res) => {
  try {
    const { topicId, language, message, code, hintLevel, history, topicPayload } = req.body || {};
    if (!topicId || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, error: "topicId and message are required" });
    }
    const result = await tutorEngine.socraticFollowUp({
      topicId,
      language: (language as TutorLanguage) || "en",
      message: message.trim(),
      code,
      hintLevel,
      history,
      topicPayload,
    });
    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/study-pack", async (req, res) => {
  try {
    const { topicId, notes, language, topicPayload } = req.body || {};
    const pack = await tutorEngine.generateStudyPack({
      topicId,
      notes,
      language: (language as TutorLanguage) || "en",
      topicPayload,
    });
    res.json({ success: true, data: pack });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/generate-curriculum", async (req, res) => {
  try {
    const { subjectName, syllabusText, language } = req.body || {};
    if (typeof syllabusText !== "string" || syllabusText.trim().length < 20) {
      return res.status(400).json({ success: false, error: "Please provide syllabus text (at least 20 characters)" });
    }
    const generated = await tutorEngine.generateCurriculum({
      subjectName,
      syllabusText,
      language: (language as TutorLanguage) || "en",
    });
    res.json({ success: true, data: generated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.use("/api", router);
app.use("/", router);

export default app;
