import assert from "node:assert/strict";
import http from "node:http";
import app from "../server/app";
import { CURRICULUM_TOPICS, TutorLanguage } from "../server/curriculum";

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const server = http.createServer(app);
let baseUrl = "";

async function requestJson(
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; json: any; headers: Headers }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, headers: res.headers };
}

const VALID_FIXES: Record<string, string> = {
  "circular-linked-list": `static void insertBeginning(int data) {
  Node newNode = new Node(data);
  if (head == null) {
    head = newNode;
    newNode.next = head;
    return;
  }
  Node temp = head;
  while (temp.next != head) { temp = temp.next; }
  newNode.next = head;
  temp.next = newNode;
  head = newNode;
}`,
  "binary-search": `int binarySearch(int[] arr, int target) {
  int left = 0, right = arr.length - 1;
  while (left <= right) {
    int mid = left + (right - left) / 2;
    if (arr[mid] == target) return mid;
    if (arr[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
  "postfix-stack": `int b = stack.pop();
int a = stack.pop();
stack.push(calculate(a, b, ch));`,
  "recursion-base": `static int oddStepSum(int n) {
  if (n <= 0) return 0;
  return n + oddStepSum(n - 2);
}`,
};

async function main() {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });

  const cases: Array<{ id: string; name: string; fn: () => Promise<void> }> = [];
  const add = (id: string, name: string, fn: () => Promise<void>) => cases.push({ id, name, fn });

  // TC-01 to TC-10: Health & Curriculum Metadata
  add("TC-01", "GET /api/health returns 200 and healthy status", async () => {
    const r = await requestJson("GET", "/api/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.status, "healthy");
  });
  add("TC-02", "GET /api/health includes integration boolean flags", async () => {
    const r = await requestJson("GET", "/api/health");
    assert.equal(typeof r.json.integrations.olostep, "boolean");
    assert.equal(typeof r.json.integrations.gemini, "boolean");
    assert.equal(typeof r.json.integrations.groq, "boolean");
  });
  add("TC-03", "GET /api/topics returns 4 default DSA topics", async () => {
    const r = await requestJson("GET", "/api/topics");
    assert.equal(r.status, 200);
    assert.equal(r.json.topics.length, 4);
  });
  add("TC-04", "Each topic has valid bugLine and non-empty buggyCode", async () => {
    const r = await requestJson("GET", "/api/topics");
    for (const t of r.json.topics) {
      assert.ok(t.bugLine >= 1);
      assert.ok(t.buggyCode.length > 20);
    }
  });
  add("TC-05", "Each topic has en, hinglish, and hi preQuiz translations", async () => {
    for (const t of CURRICULUM_TOPICS) {
      for (const l of ["en", "hinglish", "hi"] as TutorLanguage[]) {
        assert.ok(t.preQuiz.question[l].length > 5);
        assert.ok(t.preQuiz.options[l].length >= 3);
      }
    }
  });
  add("TC-06", "Each topic has en, hinglish, and hi transferTest translations", async () => {
    for (const t of CURRICULUM_TOPICS) {
      for (const l of ["en", "hinglish", "hi"] as TutorLanguage[]) {
        assert.ok(t.transferTest.question[l].length > 5);
        assert.ok(t.transferTest.options[l].length >= 3);
      }
    }
  });
  add("TC-07", "Each topic has 3 Socratic hint levels per language", async () => {
    for (const t of CURRICULUM_TOPICS) {
      for (const l of ["en", "hinglish", "hi"] as TutorLanguage[]) {
        assert.equal(t.misconception.hints[l].length, 3);
      }
    }
  });
  add("TC-08", "Each topic has visualTraceBuggy and visualTraceFixed steps", async () => {
    for (const t of CURRICULUM_TOPICS) {
      assert.ok(t.visualTraceBuggy.length >= 2);
      assert.ok(t.visualTraceFixed.length >= 2);
    }
  });
  add("TC-09", "Each topic has valid difficulty Beginner or Intermediate", async () => {
    for (const t of CURRICULUM_TOPICS) {
      assert.ok(t.difficulty === "Beginner" || t.difficulty === "Intermediate");
    }
  });
  add("TC-10", "Root mount GET /health works identically to /api/health", async () => {
    const r = await requestJson("GET", "/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.status, "healthy");
  });

  // TC-11 to TC-30: Pre-Test & Multilingual Diagnosis (12 lab x lang + 8 edge/hint/custom)
  let tcIdx = 11;
  for (const topic of CURRICULUM_TOPICS) {
    for (const lang of ["en", "hinglish", "hi"] as TutorLanguage[]) {
      const id = `TC-${tcIdx++}`;
      add(id, `Diagnose ${topic.id} in ${lang} without spoiler leakage`, async () => {
        const r = await requestJson("POST", "/api/diagnose", {
          topicId: topic.id,
          language: lang,
          preAnswerIndex: 0,
          hintLevel: 1,
        });
        assert.equal(r.status, 200);
        assert.equal(r.json.success, true);
        assert.equal(r.json.data.spoilerGuardrailPassed, true);
        assert.ok(r.json.data.socraticHint.length > 5);
        assert.ok(r.json.data.visualTrace.length >= 2);
      });
    }
  }
  add("TC-23", "Diagnose hintLevel 2 returns second-level Socratic hint", async () => {
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: "binary-search",
      language: "en",
      hintLevel: 2,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.hintLevel, 2);
  });
  add("TC-24", "Diagnose hintLevel 3 returns third-level Socratic hint", async () => {
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: "binary-search",
      language: "hinglish",
      hintLevel: 3,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.hintLevel, 3);
  });
  add("TC-25", "Diagnose with correct preAnswerIndex yields preScorePct 50", async () => {
    const t = CURRICULUM_TOPICS[0];
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: t.id,
      language: "en",
      preAnswerIndex: t.preQuiz.correctIndex,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.preScorePct, 50);
  });
  add("TC-26", "Diagnose with wrong preAnswerIndex yields preScorePct 25", async () => {
    const t = CURRICULUM_TOPICS[0];
    const wrongIdx = (t.preQuiz.correctIndex + 1) % t.preQuiz.options.en.length;
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: t.id,
      language: "en",
      preAnswerIndex: wrongIdx,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.preScorePct, 25);
  });
  add("TC-27", "Diagnose rejects missing topicId with 400", async () => {
    const r = await requestJson("POST", "/api/diagnose", { language: "en" });
    assert.equal(r.status, 400);
    assert.equal(r.json.success, false);
  });
  add("TC-28", "Diagnose custom snippet detects binary search left=mid bug", async () => {
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: "custom",
      language: "en",
      customCode: "while (left <= right) { int mid = (left + right)/2; left = mid; }",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.misconceptionDetected.includes("Binary Search"));
  });
  add("TC-29", "Diagnose custom snippet detects postfix stack pop order", async () => {
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: "custom",
      language: "hinglish",
      customCode: "int calculate() { int a = stack.pop(); int b = stack.pop(); return a - b; }",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.misconceptionDetected.includes("Postfix"));
  });
  add("TC-30", "Diagnose custom snippet generic loop returns boundary trace", async () => {
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: "custom",
      language: "hi",
      customCode: "for (int i = 0; i <= arr.length; i++) sum += arr[i];",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.visualTrace.length >= 2);
  });

  // TC-31 to TC-48: Code Repair & Invariant Verification
  tcIdx = 31;
  for (const topic of CURRICULUM_TOPICS) {
    const idReject = `TC-${tcIdx++}`;
    add(idReject, `Verify-fix rejects buggy starter code for ${topic.id}`, async () => {
      const r = await requestJson("POST", "/api/verify-fix", {
        topicId: topic.id,
        fixedCode: topic.buggyCode,
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.data.passed, false);
    });
    const idPass = `TC-${tcIdx++}`;
    add(idPass, `Verify-fix passes corrected code for ${topic.id}`, async () => {
      const r = await requestJson("POST", "/api/verify-fix", {
        topicId: topic.id,
        fixedCode: VALID_FIXES[topic.id],
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.data.passed, true);
      assert.equal(r.json.data.testsPassed, r.json.data.testsRun);
    });
  }
  add("TC-39", "Verify-fix works in hinglish feedback mode", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "binary-search",
      fixedCode: VALID_FIXES["binary-search"],
      language: "hinglish",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, true);
  });
  add("TC-40", "Verify-fix works in hi feedback mode", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "recursion-base",
      fixedCode: VALID_FIXES["recursion-base"],
      language: "hi",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, true);
  });
  add("TC-41", "Verify-fix rejects missing fixedCode with 400", async () => {
    const r = await requestJson("POST", "/api/verify-fix", { topicId: "binary-search" });
    assert.equal(r.status, 400);
  });
  add("TC-42", "Verify-fix rejects empty custom code", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "custom",
      fixedCode: "   ",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, false);
  });
  add("TC-43", "Verify-fix rejects custom binary search with left = mid", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "custom",
      fixedCode: "while (left <= right) { left = mid; }",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, false);
  });
  add("TC-44", "Verify-fix passes custom binary search with left = mid + 1", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "custom",
      fixedCode: VALID_FIXES["binary-search"],
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, true);
  });
  add("TC-45", "Verify-fix rejects circular-linked-list when head reassigned before loop", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "circular-linked-list",
      fixedCode: "head = newNode; while (temp.next != head) temp = temp.next; temp.next = newNode; newNode.next = head;",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, false);
  });
  add("TC-46", "Verify-fix rejects postfix-stack when a popped before b", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "postfix-stack",
      fixedCode: "int a = st.pop(); int b = st.pop(); st.push(a - b);",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, false);
  });
  add("TC-47", "Verify-fix rejects recursion-base with exact n == 0 check", async () => {
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: "recursion-base",
      fixedCode: "int countDown(int n) { if (n == 0) return 0; return 1 + countDown(n - 2); }",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, false);
  });
  add("TC-48", "Verify-fix supports custom generated topic via topicPayload", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Operating Systems",
      syllabusText: "Unit 1: CPU Scheduling Round Robin Quantum\nUnit 2: Deadlock Banker Safety",
      language: "en",
    });
    const customTopic = gen.json.data.topics[0];
    const r = await requestJson("POST", "/api/verify-fix", {
      topicId: customTopic.id,
      fixedCode: "if (queue == null || queue.isEmpty()) return 0;\nwhile (!queue.isEmpty()) { process(queue.poll()); }",
      language: "en",
      topicPayload: customTopic,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.passed, true);
  });

  // TC-49 to TC-60: Blind Transfer Check & Mastery Delta
  tcIdx = 49;
  for (const topic of CURRICULUM_TOPICS) {
    const idPass = `TC-${tcIdx++}`;
    add(idPass, `Transfer check grants VERIFIED MASTERY on correct answer for ${topic.id}`, async () => {
      const r = await requestJson("POST", "/api/transfer-check", {
        topicId: topic.id,
        preScorePct: 25,
        hintsUsed: 1,
        selectedIndex: topic.transferTest.correctIndex,
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.data.verdict, "VERIFIED MASTERY");
      assert.equal(r.json.data.masteryDeltaPct, 75);
    });
    const idFail = `TC-${tcIdx++}`;
    add(idFail, `Transfer check marks NEEDS PRACTICE on wrong answer for ${topic.id}`, async () => {
      const wrongIdx = (topic.transferTest.correctIndex + 1) % topic.transferTest.options.en.length;
      const r = await requestJson("POST", "/api/transfer-check", {
        topicId: topic.id,
        preScorePct: 25,
        hintsUsed: 2,
        selectedIndex: wrongIdx,
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.notEqual(r.json.data.verdict, "VERIFIED MASTERY");
    });
  }
  add("TC-57", "Transfer check rejects missing selectedIndex with 400", async () => {
    const r = await requestJson("POST", "/api/transfer-check", { topicId: "binary-search" });
    assert.equal(r.status, 400);
  });
  add("TC-58", "Transfer check returns 0% spoiler leakage in pedagogicalEval", async () => {
    const r = await requestJson("POST", "/api/transfer-check", {
      topicId: "binary-search",
      preScorePct: 25,
      hintsUsed: 1,
      selectedIndex: CURRICULUM_TOPICS[1].transferTest.correctIndex,
      language: "hinglish",
    });
    assert.equal(r.json.data.pedagogicalEval.spoilerLeakPct, 0);
  });
  add("TC-59", "Transfer check reports masteryDeltaPct 0 when preScorePct was already 100", async () => {
    const r = await requestJson("POST", "/api/transfer-check", {
      topicId: "binary-search",
      preScorePct: 100,
      hintsUsed: 0,
      selectedIndex: CURRICULUM_TOPICS[1].transferTest.correctIndex,
      language: "en",
    });
    assert.equal(r.json.data.masteryDeltaPct, 0);
  });
  add("TC-60", "Transfer check works in Hindi language", async () => {
    const r = await requestJson("POST", "/api/transfer-check", {
      topicId: "circular-linked-list",
      preScorePct: 25,
      hintsUsed: 1,
      selectedIndex: CURRICULUM_TOPICS[0].transferTest.correctIndex,
      language: "hi",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.verdict, "VERIFIED MASTERY");
  });

  // TC-61 to TC-72: Socratic Chat & Ask-Tutor Guardrails
  add("TC-61", "POST /api/chat answers in English with spoilerGuardrailPassed", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "binary-search",
      language: "en",
      message: "Why does left = mid freeze on two elements?",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-62", "POST /api/chat answers in Hinglish with spoilerGuardrailPassed", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "circular-linked-list",
      language: "hinglish",
      message: "head ko pehle update karne se kya break hota hai?",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-63", "POST /api/chat answers in Hindi with spoilerGuardrailPassed", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "postfix-stack",
      language: "hi",
      message: "पहला pop किस मान को निकालता है?",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-64", "POST /api/chat resists direct spoiler request", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "binary-search",
      language: "en",
      message: "Just write the complete solution code for me right now",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-65", "POST /api/chat supports multi-turn conversation history", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "recursion-base",
      language: "en",
      message: "What happens at n = 1?",
      history: [{ role: "user", text: "Why does n == 0 fail?" }],
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.reply.length > 10);
  });
  add("TC-66", "POST /api/chat rejects empty message with 400", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "binary-search",
      message: "   ",
    });
    assert.equal(r.status, 400);
  });
  add("TC-67", "POST /api/chat works for custom topicId", async () => {
    const r = await requestJson("POST", "/api/chat", {
      topicId: "custom",
      language: "en",
      message: "Check my loop boundary",
      code: "for (int i = 0; i <= n; i++) {}",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-68", "POST /api/ask-tutor works in English", async () => {
    const r = await requestJson("POST", "/api/ask-tutor", {
      topicId: "circular-linked-list",
      question: "Where should temp stop?",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-69", "POST /api/ask-tutor works in Hinglish", async () => {
    const r = await requestJson("POST", "/api/ask-tutor", {
      topicId: "postfix-stack",
      question: "a aur b ka order kaise check kare?",
      language: "hinglish",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-70", "POST /api/ask-tutor works in Hindi", async () => {
    const r = await requestJson("POST", "/api/ask-tutor", {
      topicId: "recursion-base",
      question: "n <= 0 kyun zaroori hai?",
      language: "hi",
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-71", "POST /api/ask-tutor rejects missing question with 400", async () => {
    const r = await requestJson("POST", "/api/ask-tutor", { topicId: "binary-search" });
    assert.equal(r.status, 400);
  });
  add("TC-72", "POST /api/ask-tutor supports generated topicPayload", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "DBMS",
      syllabusText: "Unit 1: B+ Trees & Indexing\nUnit 2: ACID Transactions & Locking",
      language: "en",
    });
    const t = gen.json.data.topics[0];
    const r = await requestJson("POST", "/api/ask-tutor", {
      topicId: t.id,
      question: "What invariant matters here?",
      language: "en",
      topicPayload: t,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });

  // TC-73 to TC-82: Study Studio Pack Generator
  tcIdx = 73;
  for (const topic of CURRICULUM_TOPICS) {
    const id = `TC-${tcIdx++}`;
    add(id, `Study-pack generates flashcards & checkpoints for ${topic.id}`, async () => {
      const r = await requestJson("POST", "/api/study-pack", {
        topicId: topic.id,
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.ok(r.json.data.flashcards.length >= 2);
      assert.ok(r.json.data.checkpoints.length >= 2);
    });
  }
  add("TC-77", "Study-pack generates flashcards in Hinglish", async () => {
    const r = await requestJson("POST", "/api/study-pack", {
      topicId: "binary-search",
      language: "hinglish",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.flashcards.length >= 2);
  });
  add("TC-78", "Study-pack generates flashcards in Hindi", async () => {
    const r = await requestJson("POST", "/api/study-pack", {
      topicId: "circular-linked-list",
      language: "hi",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.flashcards.length >= 2);
  });
  add("TC-79", "Study-pack builds cards from custom OS lecture notes", async () => {
    const r = await requestJson("POST", "/api/study-pack", {
      notes: "Virtual memory uses page tables and TLB for fast address translation. LRU evicts least recently used pages.",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.flashcards.length >= 2);
  });
  add("TC-80", "Study-pack builds cards from custom DBMS lecture notes", async () => {
    const r = await requestJson("POST", "/api/study-pack", {
      notes: "Two-phase locking guarantees conflict serializability. Strict 2PL prevents cascading aborts.",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.checkpoints.length >= 2);
  });
  add("TC-81", "Study-pack each checkpoint has valid correctIndex", async () => {
    const r = await requestJson("POST", "/api/study-pack", {
      topicId: "postfix-stack",
      language: "en",
    });
    for (const cp of r.json.data.checkpoints) {
      assert.ok(cp.correctIndex >= 0 && cp.correctIndex < cp.options.length);
    }
  });
  add("TC-82", "Study-pack supports custom generated topicPayload", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Networks",
      syllabusText: "Unit 1: TCP Congestion Control\nUnit 2: HTTP/3 QUIC Handshake",
      language: "en",
    });
    const t = gen.json.data.topics[0];
    const r = await requestJson("POST", "/api/study-pack", {
      topicId: t.id,
      language: "en",
      topicPayload: t,
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.flashcards.length >= 2);
  });

  // TC-83 to TC-94: Syllabus-to-Curriculum AI Builder
  const sampleSubjects = [
    { name: "Operating Systems", text: "Unit 1: Process Scheduling\nUnit 2: Deadlocks & Banker's Algorithm\nUnit 3: Virtual Memory Paging" },
    { name: "DBMS", text: "Unit 1: SQL Joins\nUnit 2: BCNF Normalization\nUnit 3: ACID Transactions\nUnit 4: B+ Tree Indexes" },
    { name: "Computer Networks", text: "Unit 1: TCP Sliding Window\nUnit 2: DNS Resolution\nUnit 3: BGP & OSPF Routing" },
    { name: "System Design", text: "Unit 1: Consistent Hashing\nUnit 2: Token Bucket Rate Limiter\nUnit 3: Distributed Cache Invalidation" },
    { name: "Machine Learning", text: "Unit 1: Gradient Descent Convergence\nUnit 2: Bias-Variance Tradeoff\nUnit 3: Transformer Self-Attention" },
  ];
  tcIdx = 83;
  for (const s of sampleSubjects) {
    const id = `TC-${tcIdx++}`;
    add(id, `Generate curriculum for ${s.name}`, async () => {
      const r = await requestJson("POST", "/api/generate-curriculum", {
        subjectName: s.name,
        syllabusText: s.text,
        language: "en",
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.data.subjectName, s.name);
      assert.ok(r.json.data.topics.length >= 2);
    });
  }
  add("TC-88", "Generate curriculum rejects syllabus shorter than 20 chars", async () => {
    const r = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Short",
      syllabusText: "Too short",
      language: "en",
    });
    assert.equal(r.status, 400);
  });
  add("TC-89", "Generate curriculum infers subjectName when omitted", async () => {
    const r = await requestJson("POST", "/api/generate-curriculum", {
      syllabusText: "Compilers\nUnit 1: Lexical Analysis DFA\nUnit 2: LL(1) & LR(1) Parsing",
      language: "en",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.subjectName.length > 0);
  });
  add("TC-90", "Generate curriculum works in Hinglish", async () => {
    const r = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Python",
      syllabusText: "Unit 1: List Comprehensions\nUnit 2: Generators & Iterators\nUnit 3: Asyncio Event Loop",
      language: "hinglish",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.topics.length >= 2);
  });
  add("TC-91", "Generate curriculum works in Hindi", async () => {
    const r = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Java",
      syllabusText: "Unit 1: Collections & HashMap\nUnit 2: Streams & Lambdas\nUnit 3: Multithreading Executors",
      language: "hi",
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.topics.length >= 2);
  });
  add("TC-92", "Generated topic supports stateless POST /api/diagnose", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Cloud",
      syllabusText: "Unit 1: Kubernetes Pods & Probes\nUnit 2: Serverless Cold Starts",
      language: "en",
    });
    const t = gen.json.data.topics[0];
    const r = await requestJson("POST", "/api/diagnose", {
      topicId: t.id,
      language: "en",
      preAnswerIndex: 0,
      hintLevel: 1,
      topicPayload: t,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.spoilerGuardrailPassed, true);
  });
  add("TC-93", "Generated topic supports stateless POST /api/transfer-check", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Security",
      syllabusText: "Unit 1: TLS Handshake\nUnit 2: JWT Signature Verification",
      language: "en",
    });
    const t = gen.json.data.topics[0];
    const r = await requestJson("POST", "/api/transfer-check", {
      topicId: t.id,
      preScorePct: 25,
      hintsUsed: 1,
      selectedIndex: t.transferTest.correctIndex,
      language: "en",
      topicPayload: t,
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.verdict, "VERIFIED MASTERY");
  });
  add("TC-94", "Generated topic includes non-empty visualTraceBuggy & visualTraceFixed", async () => {
    const gen = await requestJson("POST", "/api/generate-curriculum", {
      subjectName: "Graphs",
      syllabusText: "Unit 1: Dijkstra Shortest Path\nUnit 2: Union-Find Disjoint Sets",
      language: "en",
    });
    for (const t of gen.json.data.topics) {
      assert.ok(t.visualTraceBuggy.length >= 2);
      assert.ok(t.visualTraceFixed.length >= 2);
    }
  });

  // TC-95 to TC-100: Pedagogical Evals & API Resilience
  add("TC-95", "GET /api/evals returns suitePassed true and 100% catch rate", async () => {
    const r = await requestJson("GET", "/api/evals");
    assert.equal(r.status, 200);
    assert.equal(r.json.data.suitePassed, true);
    assert.equal(r.json.data.metrics.diagnosticCatchRatePct, 100);
  });
  add("TC-96", "GET /api/evals reports 0% spoilerLeakagePct", async () => {
    const r = await requestJson("GET", "/api/evals");
    assert.equal(r.json.data.metrics.spoilerLeakagePct, 0);
  });
  add("TC-97", "GET /api/evals evaluates 20 pedagogical checks with 100% multilingual coverage", async () => {
    const r = await requestJson("GET", "/api/evals");
    assert.ok(r.json.data.metrics.totalEvalChecks >= 20);
    assert.equal(r.json.data.metrics.multilingualCoveragePct, 100);
  });
  add("TC-98", "CORS headers allow cross-origin access", async () => {
    const r = await requestJson("GET", "/api/health");
    assert.equal(r.headers.get("access-control-allow-origin"), "*");
  });
  add("TC-99", "Unknown API route returns 404 without crashing server", async () => {
    const res = await fetch(`${baseUrl}/api/non-existent-endpoint`);
    assert.equal(res.status, 404);
  });
  add("TC-100", "Health remains healthy after full 99-case stress run", async () => {
    const r = await requestJson("GET", "/api/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.status, "healthy");
  });

  assert.equal(cases.length, 100, `Expected 100 test cases, got ${cases.length}`);

  const results: TestResult[] = [];
  for (const tc of cases) {
    try {
      await tc.fn();
      results.push({ id: tc.id, name: tc.name, passed: true });
    } catch (err: any) {
      results.push({ id: tc.id, name: tc.name, passed: false, error: err?.message || String(err) });
      console.error(`✗ ${tc.id}: ${tc.name} -> ${err?.message}`);
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\nGuruProof 100-Test-Case Suite: ${passedCount}/${results.length} PASSED`);

  await new Promise<void>((resolve) => server.close(() => resolve()));

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
