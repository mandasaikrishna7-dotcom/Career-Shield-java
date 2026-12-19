import {
  computeDeterministicJobMatch,
  computeDeterministicSkillGap,
  type JobMatchInput,
  type JobMatchResult,
  type JobSkillInput,
  type StudentMatchInput,
} from '@backend/lib/matching';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, '');

export interface ParsedResumeResponse {
  rawText: string;
  parsedContact: Record<string, string>;
  parsedEducation: Array<Record<string, string>>;
  parsedProjects: Array<Record<string, string>>;
  parsedExperience: Array<Record<string, string>>;
  parsedCertifications: string[];
  extractedSkills: Array<{
    name: string;
    category: 'TECHNICAL' | 'SOFT' | 'TOOL' | 'CERTIFICATION';
    confidence: number;
  }>;
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  qualityScore: number;
  analysisProvider: string;
}

const KNOWN_SKILLS_FALLBACK = [
  'HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Tailwind CSS',
  'Node.js', 'Express.js', 'Python', 'FastAPI', 'PostgreSQL', 'SQL', 'Docker',
  'Git', 'REST APIs', 'AWS', 'Testing',
];

export function fallbackParseResumeText(rawText: string): ParsedResumeResponse {
  const lower = rawText.toLowerCase();
  const extracted = KNOWN_SKILLS_FALLBACK.filter((skill) =>
    lower.includes(skill.toLowerCase())
  ).map((name) => ({
    name,
    category: (name === 'Docker' || name === 'Git' ? 'TOOL' : 'TECHNICAL') as 'TECHNICAL' | 'TOOL',
    confidence: 0.85,
  }));

  const extractedNames = new Set(extracted.map((s) => s.name.toLowerCase()));
  const benchmark = ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git', 'Docker'];
  const missing = benchmark.filter((b) => !extractedNames.has(b.toLowerCase()));

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/);
  const firstLine = rawText.split(/\r?\n/).map((l) => l.trim()).find(Boolean);

  const contact: Record<string, string> = {};
  if (firstLine && firstLine.split(/\s+/).length <= 4 && !firstLine.includes('@')) contact.name = firstLine;
  if (emailMatch) contact.email = emailMatch[0];
  if (phoneMatch) contact.phone = phoneMatch[0];

  const qualityScore = Math.max(25, Math.min(95, 35 + extracted.length * 6 + (contact.email ? 10 : 0)));

  return {
    rawText,
    parsedContact: contact,
    parsedEducation: [],
    parsedProjects: [],
    parsedExperience: [],
    parsedCertifications: [],
    extractedSkills: extracted,
    missingSkills: missing.slice(0, 6),
    strengths: extracted.length > 0 ? [`Detected ${extracted.length} industry-relevant skills from resume.`] : [],
    weaknesses: missing.length > 0 ? [`Missing high-demand skills such as ${missing.slice(0, 3).join(', ')}.`] : [],
    suggestions: [
      'Ensure the Python FastAPI AI service is running for full PDF/DOCX structural parsing.',
      'Include quantified achievements and project tech stacks.',
    ],
    qualityScore,
    analysisProvider: 'ts-fallback',
  };
}

export async function callResumeParserService(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  targetRole?: string | null
): Promise<ParsedResumeResponse> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(fileBuffer)], { type: mimeType || 'application/octet-stream' });
  form.append('file', blob, fileName);
  if (targetRole) form.append('targetRole', targetRole);

  const response = await fetch(`${AI_SERVICE_URL}/parse-resume`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({ detail: 'Resume parser rejected the file.' }));
    throw new Error(errBody.detail || 'Resume parsing failed');
  }

  return (await response.json()) as ParsedResumeResponse;
}

export async function callJobMatcher(
  student: StudentMatchInput,
  jobs: JobMatchInput[]
): Promise<JobMatchResult[]> {
  try {
    const res = await fetch(`${AI_SERVICE_URL}/match-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student, jobs }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = (await res.json()) as { matches: JobMatchResult[] };
      return data.matches;
    }
  } catch {
    // Graceful deterministic TypeScript fallback when FastAPI microservice is offline
  }

  return jobs
    .map((job) => computeDeterministicJobMatch(student, job))
    .sort((a, b) => b.matchScore - a.matchScore);
}

export async function callSkillGapAnalyzer(
  existingSkills: string[],
  requiredSkills: JobSkillInput[],
  targetTitle: string
) {
  try {
    const res = await fetch(`${AI_SERVICE_URL}/skill-gap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ existingSkills, requiredSkills, targetTitle }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback below
  }

  return computeDeterministicSkillGap(existingSkills, requiredSkills, targetTitle);
}
