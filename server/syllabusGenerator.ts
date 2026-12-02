import axios from "axios";
import { DiagnosticTopic, TutorLanguage } from "./curriculum";

function extractTopicsFromText(subject: string, rawText: string): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 4 && l.length <= 100);

  const candidates: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/^(unit|module|chapter|week|topic|part)\s*\d*[:.\-\s]*/i, "").trim();
    if (clean.length >= 4 && !candidates.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      candidates.push(clean);
    }
    if (candidates.length >= 4) break;
  }

  if (candidates.length === 0) {
    const chunks = rawText
      .split(/[,.;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 5);
    for (const ch of chunks) {
      candidates.push(ch.slice(0, 64));
      if (candidates.length >= 4) break;
    }
  }

  while (candidates.length < 3) {
    const n = candidates.length + 1;
    candidates.push(`${subject} Core Concept ${n}`);
  }
  return candidates.slice(0, 4);
}

function buildDeterministicTopic(subject: string, topicTitle: string, index: number): DiagnosticTopic {
  const slug = `${subject}-${topicTitle}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  const id = `sub-${slug || "topic"}-${index + 1}`;
  const fnName = `solve_${topicTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 18) || `unit_${index + 1}`}`;

  return {
    id,
    title: topicTitle,
    category: subject,
    difficulty: index % 2 === 0 ? "Beginner" : "Intermediate",
    docSearchQuery: `${subject} ${topicTitle} fundamentals edge cases`,
    buggyCode: `// ${subject} — ${topicTitle}\nfunction ${fnName}(input) {\n  // BUG: missing null/empty guard & boundary invariant check\n  if (input.length == 0) return input;\n  let state = input[0];\n  for (let i = 0; i <= input.length; i++) {\n    state = processStep(state, input[i]); // off-by-one when i === input.length\n  }\n  return state;\n}`,
    bugLine: 6,
    expectedConcept: `Mastery of ${topicTitle} in ${subject}: validate boundary preconditions and loop/state invariants.`,
    preQuiz: {
      question: {
        en: `In "${topicTitle}" (${subject}), what breaks first when an algorithm iterates with "i <= input.length" or skips empty-input guards?`,
        hinglish: `"${topicTitle}" (${subject}) mein agar loop "i <= input.length" tak chale ya empty check miss ho, toh sabse pehle kya break hoga?`,
        hi: `"${topicTitle}" (${subject}) में यदि लूप "i <= input.length" तक चले या खाली इनपुट जांच न हो, तो सबसे पहले क्या टूटेगा?`,
      },
      options: {
        en: [
          "Out-of-bounds / undefined state on the final iteration",
          "It automatically doubles execution speed",
          "Memory allocation becomes immutable",
          "Compiler skips the loop entirely",
        ],
        hinglish: [
          "Last iteration par out-of-bounds / undefined state error aayega",
          "Execution speed automatically double ho jayegi",
          "Memory allocation immutable ho jayega",
          "Compiler loop ko skip kar dega",
        ],
        hi: [
          "अंतिम स्टेप पर आउट-ऑफ-बाउंड्स / अपरिभाषित त्रुटि आएगी",
          "गति अपने आप दोगुनी हो जाएगी",
          "मेमोरी अपरिवर्तनीय हो जाएगी",
          "कंपाइलर लूप को छोड़ देगा",
        ],
      },
      correctIndex: 0,
    },
    misconception: {
      id: `${id}-invariant`,
      name: {
        en: `${topicTitle}: Boundary & Precondition Drift`,
        hinglish: `${topicTitle}: Boundary aur Precondition Bug`,
        hi: `${topicTitle}: बाउंड्री और पूर्व-शर्त त्रुटि`,
      },
      diagnosis: {
        en: `In ${topicTitle}, failing to guard empty/invalid inputs and running up to <= length reads past valid state.`,
        hinglish: `${topicTitle} mein empty guard miss karne aur <= length tak loop chalane se invalid state read hoti hai.`,
        hi: `${topicTitle} में खाली इनपुट गार्ड न होने और <= length लूप के कारण अंतिम स्टेप में त्रुटि आती है।`,
      },
      hints: {
        en: [
          `Look closely at the loop termination bound and empty-input guard in ${topicTitle}.`,
          `Valid zero-indexed ranges end at "length - 1", meaning strict "<" rather than "<=".`,
          `Fix the boundary guard (e.g., return null/empty safely and use "i < input.length").`,
        ],
        hinglish: [
          `${topicTitle} ke loop bound aur empty-input guard ko dhyan se dekho.`,
          `Zero-indexed range "length - 1" par khatam hoti hai, isliye "<=" ki jagah strict "<" chahiye.`,
          `Guard aur loop bound dono fix karo: "// BUG" hatao aur "i < input.length" use karo.`,
        ],
        hi: [
          `${topicTitle} में लूप बाउंड और खाली इनपुट गार्ड को ध्यान से देखें।`,
          `शून्य-आधारित इंडेक्स "length - 1" पर समाप्त होता है, इसलिए "<=" की जगह "<" उपयोग करें।`,
          `खाली इनपुट गार्ड और "i < input.length" दोनों को सही करें।`,
        ],
      },
    },
    visualTraceBuggy: [
      { step: 1, label: "Initialize State", state: `${topicTitle}: input loaded` },
      { step: 2, label: "Process Elements", state: "Iterating indices 0 .. length - 1" },
      { step: 3, label: "Boundary Overflow", state: "i == input.length -> undefined / invalid read", isError: true },
      { step: 4, label: "Corrupted Output", state: "Fails invariant check on edge cases", isError: true },
    ],
    visualTraceFixed: [
      { step: 1, label: "Precondition Guard", state: "Empty / null input handled safely" },
      { step: 2, label: "Strict Loop Bound", state: "Iterating strictly while i < input.length" },
      { step: 3, label: "Invariant Preserved", state: "Each step updates valid state cleanly" },
      { step: 4, label: "Verified Result", state: `${topicTitle} passes all edge cases` },
    ],
    transferTest: {
      question: {
        en: `Unseen Transfer (${topicTitle}): A new dataset arrives with 0 items or 1 edge item. Which invariant guarantees zero runtime failure?`,
        hinglish: `Unseen Transfer (${topicTitle}): Agar naya input 0 items ya sirf 1 item ka aaye, toh kaunsa rule crash hone se bachayega?`,
        hi: `अनदेखा प्रश्न (${topicTitle}): यदि नया इनपुट 0 या 1 आइटम का हो, तो कौन-सा नियम क्रैश से बचाएगा?`,
      },
      options: {
        en: [
          "Check precondition/empty guard first and enforce strict upper bound (< length)",
          "Use <= length so the final item runs twice",
          "Remove all base guards for shorter code",
          "Assume inputs always contain at least 10 items",
        ],
        hinglish: [
          "Pehle empty/precondition guard lagana aur strict < length bound enforce karna",
          "<= length use karna taaki last item do baar chale",
          "Base guards hata dena",
          "Maan lena ki input mein hamesha 10+ items honge",
        ],
        hi: [
          "पहले खाली इनपुट गार्ड लगाना और सख्त < length सीमा का पालन करना",
          "<= length का उपयोग करना",
          "सभी गार्ड हटा देना",
          "मान लेना कि इनपुट में हमेशा 10 आइटम होंगे",
        ],
      },
      correctIndex: 0,
      explanation: {
        en: `Validating preconditions upfront and enforcing strict bounds prevents edge-case crashes across ${topicTitle} variants.`,
        hinglish: `Preconditions aur strict bounds enforce karne se ${topicTitle} ke saare edge cases safely pass hote hain.`,
        hi: `पूर्व-शर्तों और सख्त सीमाओं की जांच ${topicTitle} के सभी एज केस सुरक्षित रखती है।`,
      },
    },
  };
}

export async function generateCurriculumFromSyllabus(params: {
  subjectName?: string;
  syllabusText: string;
  language?: TutorLanguage;
}): Promise<{ subjectName: string; topics: DiagnosticTopic[]; provider: string }> {
  const rawText = params.syllabusText.trim();
  const inferredName =
    params.subjectName?.trim() ||
    rawText
      .split(/\r?\n/)[0]
      ?.replace(/^(syllabus|course|subject)[:\-\s]*/i, "")
      .trim()
      .slice(0, 42) ||
    "Custom Subject";

  const prompt = `You are a curriculum architect for GuruProof. Given a student's syllabus for "${inferredName}", extract 3 key topics and return ONLY valid JSON matching:
{"topics":[{"title":"string","expectedConcept":"string","buggyCode":"short 6-8 line buggy snippet with comment // BUG","bugLine":3,"preQuestion":"string","preOptions":["correct","wrong1","wrong2","wrong3"],"diagnosis":"string","hints":["clue1","clue2","clue3"],"transferQuestion":"string","transferOptions":["correct","wrong1","wrong2","wrong3"],"transferExplanation":"string"}]}
Syllabus:
${rawText.slice(0, 3500)}`;

  let parsedTopics: any[] | null = null;
  let provider = "GuruProof Syllabus Architect";

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        { contents: [{ parts: [{ text: prompt }] }] },
        { timeout: 14000 }
      );
      const text = res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const obj = JSON.parse(match[0]);
        if (Array.isArray(obj.topics) && obj.topics.length > 0) {
          parsedTopics = obj.topics.slice(0, 4);
          provider = "Gemini 2.0 Flash Curriculum Builder";
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  if (!parsedTopics && process.env.GROQ_API_KEY) {
    try {
      const res = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 1400,
        },
        { headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, timeout: 14000 }
      );
      const text = res.data?.choices?.[0]?.message?.content || "";
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const obj = JSON.parse(match[0]);
        if (Array.isArray(obj.topics) && obj.topics.length > 0) {
          parsedTopics = obj.topics.slice(0, 4);
          provider = "Groq Llama 3.1 Curriculum Builder";
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  if (parsedTopics) {
    const topics: DiagnosticTopic[] = parsedTopics.map((item, idx) => {
      const base = buildDeterministicTopic(inferredName, item.title || `Unit ${idx + 1}`, idx);
      const title = String(item.title || base.title);
      const diag = String(item.diagnosis || base.misconception.diagnosis.en);
      const h1 = String(item.hints?.[0] || base.misconception.hints.en[0]);
      const h2 = String(item.hints?.[1] || base.misconception.hints.en[1]);
      const h3 = String(item.hints?.[2] || base.misconception.hints.en[2]);
      const preOpts = Array.isArray(item.preOptions) && item.preOptions.length === 4 ? item.preOptions.map(String) : base.preQuiz.options.en;
      const trOpts = Array.isArray(item.transferOptions) && item.transferOptions.length === 4 ? item.transferOptions.map(String) : base.transferTest.options.en;
      return {
        ...base,
        title,
        expectedConcept: String(item.expectedConcept || base.expectedConcept),
        buggyCode: String(item.buggyCode || base.buggyCode),
        bugLine: Number(item.bugLine) || base.bugLine,
        preQuiz: {
          question: { en: String(item.preQuestion || base.preQuiz.question.en), hinglish: String(item.preQuestion || base.preQuiz.question.hinglish), hi: String(item.preQuestion || base.preQuiz.question.hi) },
          options: { en: preOpts, hinglish: preOpts, hi: preOpts },
          correctIndex: 0,
        },
        misconception: {
          id: base.misconception.id,
          name: { en: `${title} Invariant`, hinglish: `${title} Invariant`, hi: `${title} अवधारणा` },
          diagnosis: { en: diag, hinglish: diag, hi: diag },
          hints: { en: [h1, h2, h3], hinglish: [h1, h2, h3], hi: [h1, h2, h3] },
        },
        transferTest: {
          question: { en: String(item.transferQuestion || base.transferTest.question.en), hinglish: String(item.transferQuestion || base.transferTest.question.hinglish), hi: String(item.transferQuestion || base.transferTest.question.hi) },
          options: { en: trOpts, hinglish: trOpts, hi: trOpts },
          correctIndex: 0,
          explanation: { en: String(item.transferExplanation || base.transferTest.explanation.en), hinglish: String(item.transferExplanation || base.transferTest.explanation.hinglish), hi: String(item.transferExplanation || base.transferTest.explanation.hi) },
        },
      };
    });
    return { subjectName: inferredName, topics, provider };
  }

  const extracted = extractTopicsFromText(inferredName, rawText);
  return {
    subjectName: inferredName,
    topics: extracted.map((t, idx) => buildDeterministicTopic(inferredName, t, idx)),
    provider,
  };
}
