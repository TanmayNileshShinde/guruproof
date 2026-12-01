import axios from "axios";
import { MasteryProofReport } from "./tutorEngine";

/**
 * Dispatches verified mastery & spaced-repetition triggers to an n8n Cloud/Self-hosted Webhook
 * when N8N_WEBHOOK_URL is configured in .env. Non-blocking so learner flow stays instant.
 */
export async function dispatchMasteryEvent(report: MasteryProofReport): Promise<boolean> {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) return false;

  try {
    await axios.post(
      webhookUrl,
      {
        event: "guruproof.mastery_completed",
        topicId: report.topicId,
        topicTitle: report.topicTitle,
        language: report.language,
        preScorePct: report.preScorePct,
        postScorePct: report.postScorePct,
        masteryDeltaPct: report.masteryDeltaPct,
        hintsUsed: report.hintsUsed,
        verdict: report.verdict,
        generatedAt: report.generatedAt,
      },
      { timeout: 4000 }
    );
    return true;
  } catch (err: any) {
    console.warn("n8n mastery webhook skipped:", err?.message);
    return false;
  }
}
