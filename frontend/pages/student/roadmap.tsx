'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Clock, Compass, ExternalLink, Loader2 } from 'lucide-react';
import { DashboardShell } from '@frontend/components/layout/DashboardShell';
import { getCached, setCached } from '@frontend/lib/client-cache';
import { Badge } from '@frontend/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@frontend/components/ui/card';

interface RoadmapStep {
  skillName: string;
  title?: string;
  provider?: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  importance: 'HIGH' | 'MEDIUM' | 'LOW';
  topics: string[];
  url: string;
  estimatedHours: number;
  sequenceOrder: number;
  description?: string;
}

export default function LearningRoadmapPage() {
  const defaultTrack = 'Full Stack Developer';
  const cached = getCached<{ roadmap: RoadmapStep[]; completionPercentage: number; availableTracks?: string[] }>(
    `student:skill-gap:track:${defaultTrack}`
  );
  const [targetTitle, setTargetTitle] = useState(defaultTrack);
  const [tracks, setTracks] = useState<string[]>(
    cached?.availableTracks ?? ['Full Stack Developer', 'AI / Machine Learning Engineer', 'Cloud & DevOps Engineer']
  );
  const [roadmap, setRoadmap] = useState<RoadmapStep[]>(cached?.roadmap ?? []);
  const [completion, setCompletion] = useState(cached?.completionPercentage ?? 0);
  const [loading, setLoading] = useState(!cached);

  async function loadRoadmap(track: string, showSpinner = true) {
    if (showSpinner) setLoading(true);
    const res = await fetch(`/api/student/skill-gap?track=${encodeURIComponent(track)}`);
    const data = await res.json();
    setCached(`student:skill-gap:track:${track}`, data);
    setRoadmap(data.roadmap ?? []);
    setCompletion(data.completionPercentage ?? 0);
    if (data.availableTracks) setTracks(data.availableTracks);
    setLoading(false);
  }

  useEffect(() => {
    loadRoadmap(targetTitle, !cached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalHours = roadmap.reduce((acc, step) => acc + (step.estimatedHours || 0), 0);

  return (
    <DashboardShell
      role='STUDENT'
      title='Personalized Learning Roadmap'
      subtitle='Sequenced Beginner → Intermediate → Advanced learning plan tailored to your missing skills.'
    >
      <div className='space-y-6'>
        <Card>
          <CardContent className='flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center'>
            <div className='flex items-center gap-3'>
              <Compass className='size-5 text-[#FFD500]' />
              <div>
                <p className='text-sm font-bold text-[#F5F3EB]'>Career Track: {targetTitle}</p>
                <p className='text-xs text-[#A5A5A5]'>
                  {completion}% skills complete · {roadmap.length} skill module(s) remaining (~{totalHours} hrs total)
                </p>
              </div>
            </div>
            <select
              value={targetTitle}
              onChange={(e) => {
                setTargetTitle(e.target.value);
                loadRoadmap(e.target.value);
              }}
              className='h-10 rounded-none border border-white/20 bg-[#101111] px-3 text-sm text-[#F5F3EB] focus:border-[#FFD500] focus:outline-none'
            >
              {tracks.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        {loading ? (
          <div className='flex h-64 items-center justify-center'>
            <Loader2 className='size-7 animate-spin text-[#FFD500]' />
          </div>
        ) : roadmap.length === 0 ? (
          <Card>
            <CardContent className='py-12 text-center'>
              <BookOpen className='mx-auto size-10 text-[#00C875]' />
              <p className='mt-3 text-base font-bold text-[#F5F3EB]'>
                You have all required skills for {targetTitle}!
              </p>
              <p className='mt-1 text-xs text-[#A5A5A5]'>
                Switch tracks above or apply directly to recommended jobs.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className='space-y-4'>
            {roadmap.map((step) => (
              <Card key={step.skillName} className='overflow-hidden border-l-2 border-l-[#003CFF]'>
                <CardHeader className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
                  <div className='flex items-center gap-3'>
                    <span className='flex size-9 shrink-0 items-center justify-center bg-[#FFD500] text-sm font-bold text-[#101111]'>
                      {step.sequenceOrder}
                    </span>
                    <div>
                      <CardTitle>{step.title || `${step.skillName} Mastery Track`}</CardTitle>
                      <CardDescription>
                        Skill: <span className='font-semibold text-[#F5F3EB]'>{step.skillName}</span>
                        {step.provider ? ` · Provider: ${step.provider}` : ''}
                      </CardDescription>
                    </div>
                  </div>
                  <div className='flex flex-wrap items-center gap-2'>
                    <Badge
                      variant={
                        step.difficulty === 'BEGINNER'
                          ? 'green'
                          : step.difficulty === 'INTERMEDIATE'
                            ? 'blue'
                            : 'purple'
                      }
                    >
                      {step.difficulty}
                    </Badge>
                    <Badge variant={step.importance === 'HIGH' ? 'red' : 'amber'}>
                      {step.importance} Importance
                    </Badge>
                    <Badge variant='outline'>
                      <Clock className='size-3' /> {step.estimatedHours}h
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className='flex flex-col justify-between gap-4 border-t border-white/15 pt-4 sm:flex-row sm:items-center'>
                  <div>
                    {step.description && <p className='mb-2 text-sm text-[#A5A5A5]'>{step.description}</p>}
                    <div className='flex flex-wrap gap-1.5'>
                      {step.topics.map((topic) => (
                        <Badge key={topic} variant='default'>
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <a
                    href={step.url}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex shrink-0 items-center gap-1.5 bg-[#FFD500] px-4 py-2 text-xs font-bold text-[#101111] transition-colors hover:bg-[#ffe14d]'
                  >
                    Start Learning <ExternalLink className='size-3.5' />
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
