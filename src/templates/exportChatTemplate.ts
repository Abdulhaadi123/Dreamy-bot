import moment from "moment-timezone";
import { marked } from "marked";
import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import fs from "fs";
import path from "path";

const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window as any);

marked.setOptions({
  breaks: true,
  gfm: true,
});

// Cache the logo base64 in memory on module load
export let cachedLogoBase64: string = "";

try {
  const logoPath = path.join(process.cwd(), "assets/app_icon.png");
  const logoBuffer = fs.readFileSync(logoPath);
  cachedLogoBase64 = logoBuffer.toString("base64");
} catch (error) {
  console.error("[Template] Failed to load app icon:", error);
}

// Build @font-face CSS for all Manrope weight files found at startup.
// Each file is embedded as a base64 data URI so Puppeteer never needs
// network access and the font is guaranteed to render — no fallback needed.
const MANROPE_WEIGHT_FILES: Array<{ file: string; weight: string }> = [
  { file: "manrope-200.ttf", weight: "200" },
  { file: "manrope-300.ttf", weight: "300" },
  { file: "manrope-400.ttf", weight: "400" },
  { file: "manrope-500.ttf", weight: "500" },
  { file: "manrope-600.ttf", weight: "600" },
  { file: "manrope-700.ttf", weight: "700" },
  { file: "manrope-800.ttf", weight: "800" },
];

function buildManropeFontFaces(): string {
  const faces: string[] = [];

  // Try variable font first (covers all weights in one file)
  const varFontPath = path.join(process.cwd(), "assets/fonts/manrope.ttf");
  if (fs.existsSync(varFontPath)) {
    const b64 = fs.readFileSync(varFontPath).toString("base64");
    faces.push(`
      @font-face {
        font-family: 'Manrope';
        font-style: normal;
        font-weight: 200 800;
        src: url(data:font/truetype;base64,${b64}) format('truetype');
      }`);
    console.log("[Template] Loaded Manrope variable font");
    return faces.join("\n");
  }

  // Fall back to per-weight files
  for (const { file, weight } of MANROPE_WEIGHT_FILES) {
    const fontPath = path.join(process.cwd(), "assets/fonts", file);
    if (fs.existsSync(fontPath)) {
      const b64 = fs.readFileSync(fontPath).toString("base64");
      faces.push(`
      @font-face {
        font-family: 'Manrope';
        font-style: normal;
        font-weight: ${weight};
        src: url(data:font/truetype;base64,${b64}) format('truetype');
      }`);
      console.log(`[Template] Loaded Manrope ${weight}`);
    }
  }

  if (faces.length === 0) {
    console.warn("[Template] No Manrope font files found in assets/fonts/ — will use Google Fonts via network");
  }

  return faces.join("\n");
}

export const manropeFontFaces = buildManropeFontFaces();

// true when fonts are embedded locally (no network needed for header/footer)
export const manropeIsEmbedded = manropeFontFaces.length > 0;

interface ChatMessage {
  query: string;
  response: string;
}

interface DreamLogData {
  title: string;
  shortText: string;
  dreamEntry: string;
  summarizedAnalysis: string;
  thoughtReflection: string;
  alignedAction: string;
  themes: string[];
  visualSymbols: string[];
  tones: string[];
  dreamDate?: Date;
}

interface TemplateData {
  sessionId: string;
  type: "dream_description" | "walking_life_context";
  chats: ChatMessage[];
  memorySummary?: string;
  createdAt: Date;
  dreamLog?: DreamLogData;
  userName?: string;
  userEmail?: string;
  timeZone?: string;
}

export function generateChatExportHTML(data: TemplateData): string {
  const {
    sessionId,
    chats,
    createdAt,
    dreamLog,
    userName,
    timeZone = "UTC",
  } = data;

  const dreamDate = dreamLog?.dreamDate
    ? moment.utc(dreamLog.dreamDate).format("MMMM DD, YYYY")
    : moment(createdAt).tz(timeZone).format("MMMM DD, YYYY");

  const dreamTitle =
    dreamLog?.title?.trim() || `${userName || "User"}'s Dream Transcript`;

  const firstNameLabel = (userName || "User")
    .trim()
    .split(" ")[0]
    .toUpperCase();

  const chatMessagesHTML = chats
    .map(
      (chat) => `
      <div class="message-row user-row">
        <span class="speaker-label">${escapeHtml(firstNameLabel)}:</span>
        <span class="message-text markdown-content">
          ${renderMarkdown(chat.query)}
        </span>
      </div>
      <div class="message-row ai-row">
        <span class="speaker-label">DREAMYBOT:</span>
        <span class="message-text markdown-content">
          ${renderMarkdown(chat.response)}
        </span>
      </div>
    `
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Chat Export - ${sessionId}</title>
  ${manropeIsEmbedded ? "" : `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap" rel="stylesheet">
  `}
  <style>
    ${manropeFontFaces}

    @page {
      size: 8.5in 11in;
      margin-top: 1.1in;
      margin-right: 0.75in;
      margin-bottom: 1.1in;
      margin-left: 0.75in;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      height: auto;
      overflow: visible;
    }

    body {
      font-family: 'Manrope';
      line-height: 1.6;
      color: #404040;
      background: #FFFFFF;
    }

    .document {
      max-width: 7in;
      margin: 0 auto;
      padding: 0;
    }

    .hero {
      text-align: center;
      margin: 56px 0 40px 0;
    }

    .hero-title {
      font-size: 28px;
      font-weight: 600;
      color: #111827;
      margin-bottom: 8px;
    }

    .hero-date {
      font-size: 14px;
      color: #6B7280;
    }

    .conversation-section {
      margin-top: 24px;
    }

    .message-row {
      margin-bottom: 16px;
      font-size: 13px;
      color: #111827;
    }

    .message-row:last-child {
      margin-bottom: 0;
    }

    .speaker-label {
      font-weight: 700;
      text-transform: uppercase;
      margin-right: 4px;
    }

    .message-text {
      font-weight: 400;
    }

    /* Markdown Content Styles */
    .markdown-content p:first-child {
      display: inline;
      margin: 0;
    }

    .markdown-content p:not(:first-child) {
      display: block;
      margin-top: 14px;
      margin-bottom: 0;
    }

    .markdown-content ul,
    .markdown-content ol {
      display: block;
      margin-top: 10px;
      margin-bottom: 0;
      padding-left: 24px;
    }

    .markdown-content ul {
      list-style-type: disc;
    }

    .markdown-content ol {
      list-style-type: decimal;
    }

    .markdown-content li {
      display: list-item;
      margin-bottom: 6px;
    }

    .markdown-content li p {
      display: inline;
      margin: 0;
    }

    /* Nested lists */
    .markdown-content li > ul,
    .markdown-content li > ol {
      margin-top: 4px;
      margin-bottom: 4px;
    }

    /* Headings */
    .markdown-content h1,
    .markdown-content h2,
    .markdown-content h3,
    .markdown-content h4,
    .markdown-content h5,
    .markdown-content h6 {
      display: block;
      font-weight: 700;
      color: #111827;
      margin-top: 16px;
      margin-bottom: 6px;
      line-height: 1.3;
    }

    .markdown-content h1 { font-size: 18px; }
    .markdown-content h2 { font-size: 16px; }
    .markdown-content h3 { font-size: 15px; }
    .markdown-content h4,
    .markdown-content h5,
    .markdown-content h6 { font-size: 13px; }

    /* Inline code */
    .markdown-content code {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      background-color: #f3f4f6;
      border: 1px solid #e5e7eb;
      border-radius: 3px;
      padding: 1px 4px;
    }

    /* Code block */
    .markdown-content pre {
      display: block;
      margin-top: 12px;
      margin-bottom: 0;
      padding: 12px;
      background-color: #f3f4f6;
      border: 1px solid #e5e7eb;
      border-radius: 4px;
      overflow-wrap: break-word;
      white-space: pre-wrap;
    }

    .markdown-content pre code {
      background: none;
      border: none;
      padding: 0;
      font-size: 12px;
    }

    /* Blockquote */
    .markdown-content blockquote {
      display: block;
      margin-top: 12px;
      margin-bottom: 0;
      margin-left: 0;
      padding: 8px 12px;
      border-left: 3px solid #d1d5db;
      color: #6b7280;
    }

    .markdown-content blockquote p {
      display: block;
      margin: 0;
    }

    /* Horizontal rule */
    .markdown-content hr {
      display: block;
      margin-top: 16px;
      margin-bottom: 0;
      border: none;
      border-top: 1px solid #e5e7eb;
    }

    /* Strong / bold */
    .markdown-content strong {
      font-weight: 700;
      color: #111827;
    }

    /* Emphasis / italic */
    .markdown-content em {
      font-style: italic;
    }

    /* Strikethrough */
    .markdown-content del {
      text-decoration: line-through;
      color: #9ca3af;
    }

    /* Links */
    .markdown-content a {
      color: #4f46e5;
      text-decoration: underline;
      word-break: break-all;
    }

    /* Tables */
    .markdown-content table {
      display: table;
      width: 100%;
      margin-top: 12px;
      border-collapse: collapse;
      font-size: 12px;
    }

    .markdown-content th,
    .markdown-content td {
      padding: 6px 10px;
      border: 1px solid #d1d5db;
      text-align: left;
      vertical-align: top;
    }

    .markdown-content th {
      font-weight: 700;
      background-color: #f9fafb;
      color: #111827;
    }

    .markdown-content tr:nth-child(even) td {
      background-color: #f9fafb;
    }

    @media print {
      body {
        padding: 0;
        background: white;
      }

      .document {
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="document">
    <main>
      <section class="hero">
        <h1 class="hero-title">${escapeHtml(dreamTitle)}</h1>
        <p class="hero-date">${dreamDate}</p>
      </section>

      <div class="conversation-section">
        ${chatMessagesHTML}
      </div>
    </main>
  </div>
</body>
</html>
  `;
}

function renderMarkdown(text: string): string {
  if (!text) return "";

  const html = marked.parse(text) as string;

  return DOMPurify.sanitize(html);
}

function escapeHtml(text: string): string {
  const map: { [key: string]: string } = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };

  return text.replace(/[&<>"']/g, (m) => map[m]);
}
