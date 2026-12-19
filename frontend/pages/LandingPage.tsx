import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Compass,
  FileSearch,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';
import { CoreHero, SyntraMark } from '@frontend/components/ui/syntra-hero';
import type { PlatformStats } from '@backend/lib/stats';

export default function LandingPage({ stats }: { stats: PlatformStats }) {
  const stepCardStyles = [
    'bg-[#FFD500] text-[#101111] border-[#FFD500]',
    'bg-[#F52E9C] text-[#101111] border-[#F52E9C]',
    'bg-[#00C875] text-[#101111] border-[#00C875]',
    'bg-[#F5F3EB] text-[#101111] border-[#F5F3EB]',
  ];

  const featureCardStyles = [
    'bg-[#FFD500] text-[#101111] border-[#FFD500]',
    'bg-[#F52E9C] text-[#101111] border-[#F52E9C]',
    'bg-[#00C875] text-[#101111] border-[#00C875]',
    'bg-[#161718] text-[#F5F3EB] border-white/15',
    'bg-[#161718] text-[#F5F3EB] border-white/15',
    'bg-[#161718] text-[#F5F3EB] border-white/15',
  ];

  return (
    <div className='min-h-screen bg-[#101111] text-[#F5F3EB]'>
      {/* Integrated syntra-hero.tsx template adapted for Career Shield */}
      <CoreHero
        brandName='Career Shield'
        eyebrow='Career Shield · Intelligent Career & Resume Platform'
        headline={['Discover Your Skills.', 'Find Your Perfect']}
        accentWord='Career.'
        body='Upload your resume in PDF or DOCX, uncover missing industry skills with AI precision, receive explainable job compatibility scores, and follow a personalized learning roadmap.'
        primaryCtaLabel='Get Started'
        primaryCtaHref='/register/student'
        secondaryCtaLabel='Upload Resume'
        secondaryCtaHref='/student/resume'
        loginLabel='Student Login'
        loginHref='/login/student'
        getStartedLabel='Recruiter Portal'
        getStartedHref='/login/recruiter'
        metrics={[
          { value: `${stats.students}`, label: 'Registered students', icon: 'users' },
          { value: `${stats.activeJobs}`, label: 'Active job openings', icon: 'star' },
          { value: `${stats.resumesAnalyzed}`, label: 'Resumes analyzed', icon: 'shield' },
        ]}
      />

      {/* How It Works */}
      <section id='how-it-works' className='ox-dot-bg border-t border-white/15 bg-[#101111] py-20'>
        <div className='mx-auto max-w-7xl px-5 sm:px-8'>
          <div className='max-w-2xl'>
            <p className='ox-eyebrow-yellow text-xs font-bold uppercase tracking-[0.2em] text-[#FFD500]'>How It Works</p>
            <h2 className='mt-3 text-3xl font-bold tracking-tight text-[#F5F3EB] sm:text-4xl'>
              From raw resume to career-ready offers in four structured steps.
            </h2>
            <p className='mt-3 text-base text-[#A5A5A5]'>
              Every score, skill gap, and learning step is computed deterministically from your real credentials—never fabricated.
            </p>
          </div>

          <div className='mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4'>
            {[
              {
                step: '01',
                title: 'Upload PDF or DOCX',
                desc: 'FastAPI NLP extracts contact details, education, technical & soft skills, projects, and certifications.',
                icon: Upload,
              },
              {
                step: '02',
                title: 'Resume Quality Audit',
                desc: 'Get an instant 0–100 score with grounded strengths, weaknesses, and concrete improvement advice.',
                icon: FileSearch,
              },
              {
                step: '03',
                title: 'Explainable Job Matching',
                desc: 'Compare your profile against live roles with weighted scores across skills, degree, projects, and experience.',
                icon: Sparkles,
              },
              {
                step: '04',
                title: 'Close Gaps & Track Offers',
                desc: 'Follow a sequenced Beginner-to-Advanced learning roadmap, apply in one click, and track recruiter updates.',
                icon: Compass,
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className={`rounded-none border p-6 transition-transform duration-150 hover:-translate-y-0.5 ${stepCardStyles[idx]}`}
                >
                  <div className='flex items-center justify-between'>
                    <span className='ox-preserve-dark ox-preserve-light inline-flex size-10 items-center justify-center rounded-none bg-[#101111] text-[#F5F3EB]'>
                      <Icon className='size-5' />
                    </span>
                    <span className='text-xs font-bold tabular-nums text-[#101111]/70'>{item.step}</span>
                  </div>
                  <h3 className='mt-5 text-lg font-bold text-[#101111]'>{item.title}</h3>
                  <p className='mt-2 text-sm leading-relaxed text-[#101111]/85'>{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id='features' className='border-t border-white/15 bg-[#101111] py-20'>
        <div className='mx-auto max-w-7xl px-5 sm:px-8'>
          <div className='flex flex-col justify-between gap-4 md:flex-row md:items-end'>
            <div className='max-w-2xl'>
              <p className='text-xs font-bold uppercase tracking-[0.2em] text-[#F52E9C]'>Key Platform Features</p>
              <h2 className='mt-3 text-3xl font-bold tracking-tight text-[#F5F3EB] sm:text-4xl'>
                Built for Students, Recruiters, and Career Centers.
              </h2>
            </div>
            <Link
              href='/register/student'
              className='inline-flex items-center gap-2 text-sm font-bold text-[#FFD500] hover:underline'
            >
              Create free student account <ArrowRight className='size-4' />
            </Link>
          </div>

          <div className='mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3'>
            {[
              {
                title: 'AI Resume Analyzer',
                desc: 'Parses PDF & DOCX resumes via Python FastAPI + LLM/NLP fallback without hallucinating missing credentials.',
                icon: FileSearch,
                bright: true,
              },
              {
                title: 'Skill-Gap Diagnostics',
                desc: 'Visualizes existing vs. missing skills for any target job with completion percentages and priority levels.',
                icon: Target,
                bright: true,
              },
              {
                title: 'Personalized Learning Roadmap',
                desc: 'Sequenced topics, difficulty levels, and curated documentation/course links for every missing skill.',
                icon: GraduationCap,
                bright: true,
              },
              {
                title: 'Application Tracking System',
                desc: 'Track Applied, Under Review, Shortlisted, Interview Scheduled, Selected, and Rejected statuses in real time.',
                icon: Layers,
                bright: false,
              },
              {
                title: 'Recruiter Talent Matching',
                desc: 'Post roles with required and optional skills, inspect candidate match scores, and shortlist top talent.',
                icon: Briefcase,
                bright: false,
              },
              {
                title: 'Admin Governance & Analytics',
                desc: 'Monitor platform growth, verify company postings, manage accounts, and moderate duplicate jobs.',
                icon: ShieldCheck,
                bright: false,
              },
            ].map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className={`rounded-none border p-6 transition-transform duration-150 hover:-translate-y-0.5 ${featureCardStyles[idx]}`}
                >
                  <div
                    className={`inline-flex size-11 items-center justify-center rounded-none ${
                      feat.bright ? 'ox-preserve-dark ox-preserve-light bg-[#101111] text-[#F5F3EB]' : 'bg-[#003CFF] text-white'
                    }`}
                  >
                    <Icon className='size-5' />
                  </div>
                  <h3 className={`mt-4 text-lg font-bold ${feat.bright ? 'text-[#101111]' : 'text-[#F5F3EB]'}`}>
                    {feat.title}
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${feat.bright ? 'text-[#101111]/85' : 'text-[#A5A5A5]'}`}>
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI-Powered Career Recommendation Section (Electric Blue Emphasis Section) */}
      <section id='ai-career' className='border-t border-white/15 bg-[#003CFF] py-20 text-white'>
        <div className='mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2'>
          <div>
            <p className='text-xs font-bold uppercase tracking-[0.2em] text-[#FFD500]'>
              Explainable AI Recommendations
            </p>
            <h2 className='mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl'>
              Transparent 0–100 compatibility scores you can trust.
            </h2>
            <p className='mt-4 text-base leading-relaxed text-white/90'>
              Unlike black-box job boards that guess percentages, Career Shield calculates deterministic scores across
              five transparent dimensions and shows you exact missing skills to raise your score.
            </p>

            <ul className='mt-6 space-y-3 text-sm text-white'>
              {[
                'Technical skills weighted 50% (Required skills weighted 2× Optional skills)',
                'Soft skills alignment (12%) & Academic degree fit (13%)',
                'Relevant internship/work experience (12%) & Projects/Certifications (13%)',
                'Automatic rule-based NLP fallback whenever an external LLM API key is absent',
              ].map((line) => (
                <li key={line} className='flex items-start gap-2.5'>
                  <CheckCircle2 className='mt-0.5 size-4 shrink-0 text-[#FFD500]' />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className='mt-8 flex flex-wrap gap-3'>
              <Link
                href='/register/student'
                className='inline-flex items-center gap-2 rounded-none bg-[#FFD500] px-6 py-3 text-sm font-bold text-[#101111] transition-colors hover:bg-[#ffe14d]'
              >
                Explore Job Matches <ArrowRight className='size-4' />
              </Link>
              <Link
                href='/register/recruiter'
                className='inline-flex items-center gap-2 rounded-none border border-white bg-transparent px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-white hover:text-[#003CFF]'
              >
                Hire on Career Shield
              </Link>
            </div>
          </div>

          <div className='ox-preserve-dark rounded-none border border-white/25 bg-[#101111] p-4'>
            <img
              src='https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80'
              alt='College students collaborating on career projects'
              className='h-72 w-full rounded-none object-cover'
            />
            <div className='ox-preserve-dark mt-4 grid grid-cols-3 gap-3 border border-white/15 bg-[#161718] p-4 text-center'>
              <div>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Matched Skills</p>
                <p className='mt-1 text-lg font-bold text-[#00C875]'>React · TS</p>
              </div>
              <div>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Match Score</p>
                <p className='mt-1 text-lg font-bold text-[#FFD500]'>91 / 100</p>
              </div>
              <div>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>Top Gap</p>
                <p className='mt-1 text-lg font-bold text-[#F52E9C]'>PostgreSQL</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real Database Statistics Section */}
      <section id='stats' className='ox-grid-bg border-t border-white/15 bg-[#101111] py-16 text-[#F5F3EB]'>
        <div className='mx-auto max-w-7xl px-5 sm:px-8'>
          <div className='flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#00C875]'>
            <BarChart3 className='size-4' /> Live Platform Telemetry
          </div>
          <h2 className='mt-2 text-2xl font-bold sm:text-3xl'>Real-time metrics straight from PostgreSQL</h2>
          <div className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5'>
            {[
              { label: 'Active Students', value: stats.students, accent: 'border-t-2 border-t-[#FFD500]' },
              { label: 'Verified Companies', value: stats.companies, accent: 'border-t-2 border-t-[#F52E9C]' },
              { label: 'Active Job Openings', value: stats.activeJobs, accent: 'border-t-2 border-t-[#00C875]' },
              { label: 'Resumes Analyzed', value: stats.resumesAnalyzed, accent: 'border-t-2 border-t-[#003CFF]' },
              { label: 'Applications Tracked', value: stats.applications, accent: 'border-t-2 border-t-[#F5F3EB]' },
            ].map((s) => (
              <div key={s.label} className={`rounded-none border border-white/15 bg-[#161718] p-5 ${s.accent}`}>
                <p className='text-3xl font-bold tracking-tight text-[#F5F3EB]'>{s.value}</p>
                <p className='mt-1 text-xs font-medium uppercase tracking-wider text-[#A5A5A5]'>{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className='border-t border-white/15 bg-[#101111] py-12'>
        <div className='mx-auto flex max-w-7xl flex-col justify-between gap-8 px-5 sm:px-8 md:flex-row md:items-center'>
          <div className='flex items-center gap-3'>
            <span className='grid size-8 place-items-center rounded-none bg-[#FFD500]'>
              <SyntraMark className='size-5' />
            </span>
            <div>
              <p className='text-sm font-bold text-[#F5F3EB]'>Career Shield</p>
              <p className='text-xs text-[#A5A5A5]'>Intelligent Career, Resume & Skill-Gap Platform</p>
            </div>
          </div>
          <div className='flex flex-wrap gap-6 text-sm text-[#A5A5A5]'>
            <Link href='/login/student' className='transition-colors hover:text-[#FFD500]'>Student Login</Link>
            <Link href='/register/student' className='transition-colors hover:text-[#FFD500]'>Student Sign Up</Link>
            <Link href='/login/recruiter' className='transition-colors hover:text-[#FFD500]'>Recruiter Login</Link>
            <Link href='/register/recruiter' className='transition-colors hover:text-[#FFD500]'>Recruiter Sign Up</Link>
            <Link href='/login/admin' className='transition-colors hover:text-[#FFD500]'>Admin Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
