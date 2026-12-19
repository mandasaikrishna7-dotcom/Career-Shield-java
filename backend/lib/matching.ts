export interface StudentMatchInput {
  degree?: string | null;
  technicalSkills: string[];
  softSkills: string[];
  certifications: string[];
  projects: unknown;
  workExperience: unknown;
}

export interface JobSkillInput {
  skillName: string;
  requirementType: 'REQUIRED' | 'OPTIONAL';
  category: 'TECHNICAL' | 'SOFT' | 'TOOL' | 'CERTIFICATION';
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface JobMatchInput {
  id: string;
  title: string;
  minEducation?: string | null;
  minExperienceYrs?: number;
  skills: JobSkillInput[];
}

export interface JobMatchResult {
  jobId: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  breakdown: {
    technical: number;
    softSkills: number;
    education: number;
    experience: number;
    projectsAndCertifications: number;
  };
  explanation: string;
}

const EDU_RANKS: Array<[string, number]> = [
  ['phd', 5],
  ['master', 4],
  ['m.s', 4],
  ['m.tech', 4],
  ['bachelor', 3],
  ['b.s', 3],
  ['b.tech', 3],
  ['b.e', 3],
  ['associate', 2],
  ['high school', 1],
];

function educationRank(text?: string | null): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  for (const [key, rank] of EDU_RANKS) {
    if (lower.includes(key)) return rank;
  }
  return 2;
}

export function computeDeterministicJobMatch(
  student: StudentMatchInput,
  job: JobMatchInput
): JobMatchResult {
  const studentSkillsLower = new Set(
    [...(student.technicalSkills ?? []), ...(student.softSkills ?? [])]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );

  const techJobs = job.skills.filter((s) => s.category !== 'SOFT');
  const softJobs = job.skills.filter((s) => s.category === 'SOFT');

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  let techScore = 40;
  if (techJobs.length > 0) {
    let totalWeight = 0;
    let earnedWeight = 0;
    for (const js of techJobs) {
      const weight = js.requirementType === 'REQUIRED' ? 2 : 1;
      totalWeight += weight;
      if (studentSkillsLower.has(js.skillName.trim().toLowerCase())) {
        earnedWeight += weight;
        matchedSkills.push(js.skillName);
      } else {
        missingSkills.push(js.skillName);
      }
    }
    techScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 50 * 10) / 10 : 50;
  }

  let softScore = student.softSkills.length > 0 ? 10 : 6;
  if (softJobs.length > 0) {
    let hits = 0;
    for (const js of softJobs) {
      if (studentSkillsLower.has(js.skillName.trim().toLowerCase())) {
        hits += 1;
        matchedSkills.push(js.skillName);
      } else {
        missingSkills.push(js.skillName);
      }
    }
    softScore = Math.round((hits / softJobs.length) * 12 * 10) / 10;
  }

  const sEdu = educationRank(student.degree);
  const rEdu = educationRank(job.minEducation);
  let eduScore = 4;
  if (rEdu === 0 || sEdu >= rEdu) eduScore = 13;
  else if (sEdu === rEdu - 1) eduScore = 9;
  else if (sEdu > 0) eduScore = 6;

  const expList = Array.isArray(student.workExperience) ? student.workExperience : [];
  const minExp = job.minExperienceYrs ?? 0;
  const expScore =
    minExp <= 0
      ? expList.length > 0
        ? 12
        : 8
      : Math.min(12, Math.round((expList.length / Math.max(1, minExp)) * 12 * 10) / 10);

  const projList = Array.isArray(student.projects) ? student.projects : [];
  const certList = Array.isArray(student.certifications) ? student.certifications : [];
  const rawProjCert = projList.length * 4.5 + certList.length * 3.0;
  const projCertScore = rawProjCert > 0 ? Math.min(13, rawProjCert) : 2;

  const totalScore = Math.max(
    0,
    Math.min(100, Math.round(techScore + softScore + eduScore + expScore + projCertScore))
  );

  const parts = [
    `Matched ${matchedSkills.length} of ${job.skills.length} job skills`,
    `technical alignment ${Math.round(techScore)}/50`,
    `education ${Math.round(eduScore)}/13`,
    `projects & certs ${Math.round(projCertScore)}/13`,
    missingSkills.length > 0
      ? `key gaps: ${missingSkills.slice(0, 3).join(', ')}`
      : 'all listed skills satisfied',
  ];

  const explanation = parts.join('; ');

  return {
    jobId: job.id,
    matchScore: totalScore,
    matchedSkills,
    missingSkills,
    breakdown: {
      technical: techScore,
      softSkills: softScore,
      education: eduScore,
      experience: expScore,
      projectsAndCertifications: projCertScore,
    },
    explanation: explanation.charAt(0).toUpperCase() + explanation.slice(1) + '.',
  };
}

export interface SkillGapStep {
  skillName: string;
  requirementType: 'REQUIRED' | 'OPTIONAL';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  importance: 'HIGH' | 'MEDIUM' | 'LOW';
  topics: string[];
  url: string;
  estimatedHours: number;
  sequenceOrder: number;
  provider?: string;
  title?: string;
}

export function computeDeterministicSkillGap(
  existingSkills: string[],
  requiredSkills: JobSkillInput[],
  targetTitle: string
) {
  const existingSet = new Set(existingSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const availableSkills: string[] = [];
  const missingRaw: Omit<SkillGapStep, 'sequenceOrder'>[] = [];

  for (const req of requiredSkills) {
    if (existingSet.has(req.skillName.trim().toLowerCase())) {
      availableSkills.push(req.skillName);
    } else {
      const priority = req.priority ?? (req.requirementType === 'REQUIRED' ? 'HIGH' : 'MEDIUM');
      missingRaw.push({
        skillName: req.skillName,
        requirementType: req.requirementType,
        priority,
        difficulty: priority === 'HIGH' ? 'BEGINNER' : 'INTERMEDIATE',
        importance: priority,
        topics: [
          `${req.skillName} Fundamentals`,
          `${req.skillName} Practical Implementation`,
          `${req.skillName} Production Patterns`,
        ],
        url: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(req.skillName)}`,
        estimatedHours: 8,
      });
    }
  }

  const diffOrder = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 };
  const prioOrder = { HIGH: 1, MEDIUM: 2, LOW: 3 };

  const roadmap: SkillGapStep[] = missingRaw
    .sort((a, b) => diffOrder[a.difficulty] - diffOrder[b.difficulty] || prioOrder[a.priority] - prioOrder[b.priority])
    .map((item, idx) => ({ ...item, sequenceOrder: idx + 1 }));

  const completionPercentage =
    requiredSkills.length > 0 ? Math.round((availableSkills.length / requiredSkills.length) * 100) : 100;

  return {
    targetTitle,
    availableSkills,
    missingSkills: roadmap.map((r) => r.skillName),
    completionPercentage,
    roadmap,
  };
}
