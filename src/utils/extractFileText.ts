import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function extractSyllabusTextFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    const maxPages = Math.min(pdf.numPages, 25);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item: any) => (typeof item.str === "string" ? item.str : ""))
        .filter(Boolean);
      pages.push(strings.join(" "));
    }
    const text = pages.join("\n").trim();
    if (!text) {
      throw new Error("Could not extract readable text from this PDF (it may be scanned images). Paste syllabus text instead.");
    }
    return text;
  }

  const raw = await file.text();
  // Strip basic HTML/XML tags if user uploads .html/.xml/.docx xml
  const cleaned = raw.replace(/<[^>]+>/g, " ").replace(/\r\n/g, "\n").trim();
  if (!cleaned) {
    throw new Error("Uploaded file appears empty. Please upload a text/PDF syllabus or paste it directly.");
  }
  return cleaned;
}
