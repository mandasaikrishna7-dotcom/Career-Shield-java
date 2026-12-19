import { describe, expect, it } from 'vitest';
import { computeDeterministicJobMatch, computeDeterministicSkillGap } from '@backend/lib/matching';
import { validateResumeFileSignature } from '@backend/lib/validation';

describe('Career Shield Deterministic Job Matching', () => {
  it('computes consistent explainable scores with matched and missing skills', () => {
    const student = {
      degree: 'B.S. Computer Science',
      technicalSkills: ['HTML', 'CSS', 'JavaScript', 'React'],
      softSkills: ['Communication'],
      certifications: ['AWS Cloud Practitioner'],
      projects: [{ title: 'CampusHub' }],
      workExperience: [],
    };

    const job = {
      id: 'job-fullstack',
      title: 'Full Stack Developer',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      skills: [
        { skillName: 'React', requirementType: 'REQUIRED' as const, category: 'TECHNICAL' as const },
        { skillName: 'JavaScript', requirementType: 'REQUIRED' as const, category: 'TECHNICAL' as const },
        { skillName: 'Node.js', requirementType: 'REQUIRED' as const, category: 'TECHNICAL' as const },
        { skillName: 'PostgreSQL', requirementType: 'REQUIRED' as const, category: 'TECHNICAL' as const },
        { skillName: 'Communication', requirementType: 'REQUIRED' as const, category: 'SOFT' as const },
      ],
    };

    const first = computeDeterministicJobMatch(student, job);
    const second = computeDeterministicJobMatch(student, job);

    expect(first).toEqual(second);
    expect(first.matchScore).toBeGreaterThan(0);
    expect(first.matchScore).toBeLessThanOrEqual(100);
    expect(first.matchedSkills).toContain('React');
    expect(first.missingSkills).toEqual(['Node.js', 'PostgreSQL']);
    expect(first.explanation).toContain('Matched 3 of 5 job skills');
  });
});

describe('Skill Gap Analysis', () => {
  it('identifies missing skills and calculates completion percentage', () => {
    const gap = computeDeterministicSkillGap(
      ['HTML', 'CSS', 'JavaScript', 'React'],
      [
        { skillName: 'HTML', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'CSS', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'JavaScript', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'React', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'Node.js', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'Express.js', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'PostgreSQL', requirementType: 'REQUIRED', category: 'TECHNICAL' },
        { skillName: 'REST APIs', requirementType: 'REQUIRED', category: 'TECHNICAL' },
      ],
      'Full Stack Developer'
    );

    expect(gap.completionPercentage).toBe(50);
    expect(gap.availableSkills).toEqual(['HTML', 'CSS', 'JavaScript', 'React']);
    expect(gap.missingSkills).toEqual(['Node.js', 'Express.js', 'PostgreSQL', 'REST APIs']);
    expect(gap.roadmap[0].sequenceOrder).toBe(1);
  });
});

describe('Resume Upload Signature Validation', () => {
  it('accepts valid PDF header and rejects spoofed executables', () => {
    const validPdf = Buffer.from('%PDF-1.7\nMock PDF content');
    expect(validateResumeFileSignature('resume.pdf', 'application/pdf', validPdf)).toBeNull();

    const fakePdf = Buffer.from('MZ executable bytes');
    expect(validateResumeFileSignature('resume.pdf', 'application/pdf', fakePdf)).toContain('do not match a valid PDF');

    const badExt = Buffer.from('hello');
    expect(validateResumeFileSignature('notes.txt', 'text/plain', badExt)).toContain('Invalid file extension');
  });
});
