'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, invalidateCache, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Button } from '@frontend/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';
import { Label } from '@frontend/components/ui/label';
import { SkillRadarMap } from '@frontend/components/ui/skill-radar-map';

interface ExtractedSkill {
  id: string;
  name: string;
  category: string;
  confidence: number;
}

interface ResumeRecord {
  id: string;
  fileName: string;
  qualityScore: number;
  analysisProvider: string;
  parsedContact: Record<string, string>;
  parsedEducation: Array<Record<string, string>>;
  parsedProjects: Array<Record<string, string>>;
  parsedExperience: Array<Record<string, string>>;
  parsedCertifications: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  extractedSkills: ExtractedSkill[];
  createdAt: string;
}

export default function ResumeAnalyzerPage() {
  const cached = getCached<ResumeRecord[]>('student:resumes');
  const [resumes, setResumes] = useState<ResumeRecord[]>(cached ?? []);
  const [selected, setSelected] = useState<ResumeRecord | null>(cached?.[0] ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState('Full Stack Developer');
  const [loading, setLoading] = useState(!cached);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetch('/api/student/resume')
      .then((r) => r.json())
      .then((data) => {
        const list = data.resumes ?? [];
        setCached('student:resumes', list);
        setResumes(list);
        if (list.length > 0) setSelected((prev) => prev ?? list[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF or DOCX resume file.');
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('targetRole', targetRole);

      const res = await fetch('/api/student/resume', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Resume analysis failed.');
        setUploading(false);
        return;
      }

      const newResume = data.resume as ResumeRecord;
      setResumes((prev) => {
        const next = [newResume, ...prev];
        setCached('student:resumes', next);
        return next;
      });
      invalidateCache('student:dashboard');
      invalidateCache('student:jobs');
      invalidateCache('student:skill-gap');
      setSelected(newResume);
      setFile(null);
      setSuccess(`Analyzed ${newResume.fileName} (${newResume.qualityScore}/100) and synced extracted skills to your profile.`);
    } catch {
      setError('Failed to upload and analyze resume.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <DashboardShell
      role='STUDENT'
      title='AI Resume Analyzer'
      subtitle='Upload PDF or DOCX resumes for NLP extraction, factual scoring, and actionable improvements.'
    >
      <div className='space-y-6'>
        {/* Upload Card */}
        <Card>
          <CardHeader>
            <CardTitle>Upload Resume (PDF or DOCX · Max 5MB)</CardTitle>
            <CardDescription>
              Extracts only information genuinely present in your document—never fabricates credentials.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className='space-y-4'>
              {error && (
                <div className='border border-[#F52E9C] bg-[#F52E9C]/15 px-4 py-3 text-sm text-[#FF9BD2]'>
                  {error}
                </div>
              )}
              {success && (
                <div className='border border-[#00C875] bg-[#00C875]/15 px-4 py-3 text-sm text-[#00C875]'>
                  {success}
                </div>
              )}

              <div className='grid gap-4 md:grid-cols-3'>
                <div className='md:col-span-2'>
                  <Label htmlFor='resume-file'>Resume Document</Label>
                  <label
                    htmlFor='resume-file'
                    className='flex cursor-pointer items-center justify-between border border-dashed border-white/25 bg-[#101111] px-4 py-3 text-sm transition-colors hover:border-[#FFD500]'
                  >
                    <span className='flex items-center gap-2.5 text-[#F5F3EB]'>
                      <UploadCloud className='size-5 text-[#FFD500]' />
                      {file ? file.name : 'Choose a .pdf or .docx resume file...'}
                    </span>
                    <span className='text-xs font-bold uppercase text-[#FFD500]'>Browse</span>
                  </label>
                  <input
                    id='resume-file'
                    type='file'
                    accept='.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    className='hidden'
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <div>
                  <Label htmlFor='target-role'>Target Career Benchmark</Label>
                  <select
                    id='target-role'
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className='flex h-11 w-full rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
                  >
                    <option value='Full Stack Developer'>Full Stack Developer</option>
                    <option value='Frontend Engineer'>Frontend Engineer</option>
                    <option value='Backend Engineer'>Backend Engineer</option>
                    <option value='AI / Machine Learning Engineer'>AI / Machine Learning Engineer</option>
                  </select>
                </div>
              </div>

              <div className='flex items-center justify-between'>
                <p className='text-xs text-[#A5A5A5]'>
                  Uses configured LLM API when available, or deterministic NLP fallback automatically.
                </p>
                <Button type='submit' disabled={uploading}>
                  {uploading ? <Loader2 className='size-4 animate-spin' /> : <Sparkles className='size-4' />}
                  {uploading ? 'Analyzing Resume...' : 'Analyze Resume'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <div className='flex h-48 items-center justify-center'>
            <Loader2 className='size-6 animate-spin text-[#FFD500]' />
          </div>
        ) : !selected ? (
          <Card>
            <CardContent className='py-12 text-center'>
              <FileText className='mx-auto size-10 text-[#A5A5A5]' />
              <p className='mt-3 text-sm font-semibold text-[#F5F3EB]'>No resumes analyzed yet</p>
              <p className='mt-1 text-xs text-[#A5A5A5]'>
                Upload your first PDF or DOCX resume above to see your score, skills, and improvement plan.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className='grid gap-6 lg:grid-cols-3'>
            {/* Left: Score & History */}
            <div className='space-y-6'>
              <Card className='border-t-2 border-t-[#FFD500]'>
                <CardHeader>
                  <CardTitle>Resume Quality Score</CardTitle>
                  <CardDescription>{selected.fileName}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className='flex items-baseline gap-2'>
                    <span className='text-5xl font-bold tracking-tight text-[#FFD500]'>
                      {selected.qualityScore}
                    </span>
                    <span className='text-lg text-[#A5A5A5]'>/ 100</span>
                  </div>
                  <div className='mt-3 h-2.5 w-full overflow-hidden bg-white/10'>
                    <div
                      className='h-full bg-[#00C875] transition-all'
                      style={{ width: `${selected.qualityScore}%` }}
                    />
                  </div>
                  <div className='mt-4 flex items-center justify-between text-xs text-[#A5A5A5]'>
                    <span>Engine: {selected.analysisProvider}</span>
                    <span>{new Date(selected.createdAt).toLocaleDateString()}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Extracted Contact & Education</CardTitle>
                </CardHeader>
                <CardContent className='space-y-3 text-sm'>
                  {Object.keys(selected.parsedContact || {}).length === 0 ? (
                    <p className='text-xs text-[#A5A5A5]'>No contact fields detected.</p>
                  ) : (
                    <div className='space-y-1 text-xs text-[#F5F3EB]'>
                      {Object.entries(selected.parsedContact).map(([k, v]) => (
                        <p key={k}>
                          <span className='font-semibold capitalize text-[#A5A5A5]'>{k}:</span> {v}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className='border-t border-white/15 pt-3'>
                    <p className='text-xs font-semibold uppercase tracking-wider text-[#A5A5A5]'>Education</p>
                    {selected.parsedEducation?.length ? (
                      <ul className='mt-1.5 space-y-1 text-xs text-[#F5F3EB]'>
                        {selected.parsedEducation.map((edu, idx) => (
                          <li key={idx}>• {edu.entry || `${edu.degree ?? ''} — ${edu.institution ?? ''}`}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className='mt-1 text-xs text-[#A5A5A5]'>No education entries detected.</p>
                    )}
                  </div>

                  {selected.parsedCertifications?.length > 0 && (
                    <div className='border-t border-white/15 pt-3'>
                      <p className='text-xs font-semibold uppercase tracking-wider text-[#A5A5A5]'>Certifications</p>
                      <div className='mt-1.5 flex flex-wrap gap-1.5'>
                        {selected.parsedCertifications.map((c) => (
                          <Badge key={c} variant='purple'>
                            {c}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {resumes.length > 1 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Previous Uploads</CardTitle>
                  </CardHeader>
                  <CardContent className='space-y-2'>
                    {resumes.map((r) => (
                      <button
                        key={r.id}
                        type='button'
                        onClick={() => setSelected(r)}
                        className={`flex w-full items-center justify-between border px-3 py-2 text-left text-xs cursor-pointer ${
                          selected.id === r.id
                            ? 'border-[#003CFF] bg-[#003CFF]/20 text-white'
                            : 'border-white/15 bg-[#101111] text-[#F5F3EB] hover:border-[#FFD500]'
                        }`}
                      >
                        <span className='truncate font-medium'>{r.fileName}</span>
                        <Badge variant='blue'>{r.qualityScore}/100</Badge>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right: Skills, Strengths, Weaknesses, Suggestions */}
            <div className='space-y-6 lg:col-span-2'>
              <Card>
                <CardHeader>
                  <CardTitle>Identified Skills vs. Missing Industry Skills</CardTitle>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div>
                    <p className='mb-2 text-xs font-bold uppercase tracking-wider text-[#00C875]'>
                      Identified Skills ({selected.extractedSkills.length})
                    </p>
                    <div className='flex flex-wrap gap-2'>
                      {selected.extractedSkills.length === 0 ? (
                        <span className='text-xs text-[#A5A5A5]'>No skills matched in taxonomy.</span>
                      ) : (
                        selected.extractedSkills.map((s) => (
                          <Badge key={s.id} variant={s.category === 'SOFT' ? 'purple' : 'green'}>
                            {s.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  <div className='border-t border-white/15 pt-4'>
                    <p className='mb-2 text-xs font-bold uppercase tracking-wider text-[#F52E9C]'>
                      Missing Benchmark Skills ({selected.missingSkills.length})
                    </p>
                    <div className='flex flex-wrap gap-2'>
                      {selected.missingSkills.length === 0 ? (
                        <span className='text-xs text-[#00C875]'>All benchmark skills are covered!</span>
                      ) : (
                        selected.missingSkills.map((m) => (
                          <Badge key={m} variant='red'>
                            {m}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  {(selected.extractedSkills.length > 0 || selected.missingSkills.length > 0) && (
                    <div className='border-t border-white/15 pt-4'>
                      <p className='mb-2 text-xs font-bold uppercase tracking-wider text-[#FFD500]'>
                        Resume Skill Coverage Map
                      </p>
                      <SkillRadarMap
                        data={[
                          ...selected.extractedSkills
                            .filter((s) => s.category !== 'SOFT')
                            .slice(0, 5)
                            .map((s) => ({
                              subject: s.name,
                              target: 80,
                              actual: Math.round(s.confidence * 100),
                            })),
                          ...selected.missingSkills.slice(0, 4).map((m) => ({
                            subject: m,
                            target: 80,
                            actual: 20,
                          })),
                        ]}
                        targetLabel='Benchmark Target'
                        actualLabel='Resume Signal'
                        heightClass='h-64'
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className='grid gap-6 md:grid-cols-2'>
                <Card className='border-t-2 border-t-[#00C875]'>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-2 text-[#00C875]'>
                      <CheckCircle2 className='size-4' /> Strengths
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className='space-y-2 text-sm text-[#F5F3EB]'>
                      {selected.strengths.map((st, idx) => (
                        <li key={idx} className='flex items-start gap-2'>
                          <span className='mt-2 size-1.5 shrink-0 bg-[#00C875]' />
                          <span>{st}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card className='border-t-2 border-t-[#FFD500]'>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-2 text-[#FFD500]'>
                      <AlertTriangle className='size-4' /> Weaknesses
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className='space-y-2 text-sm text-[#F5F3EB]'>
                      {selected.weaknesses.map((w, idx) => (
                        <li key={idx} className='flex items-start gap-2'>
                          <span className='mt-2 size-1.5 shrink-0 bg-[#FFD500]' />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>

              <Card className='border-t-2 border-t-[#003CFF]'>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2 text-[#F5F3EB]'>
                    <Lightbulb className='size-4 text-[#FFD500]' /> Actionable Improvement Suggestions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className='space-y-2.5 text-sm text-[#F5F3EB]'>
                    {selected.suggestions.map((sug, idx) => (
                      <li key={idx} className='border border-white/15 bg-[#101111] px-3.5 py-2.5'>
                        {idx + 1}. {sug}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
