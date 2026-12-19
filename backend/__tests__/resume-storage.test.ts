import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildResumeObjectPath,
  deleteResumeFromStorage,
  SupabaseStorageError,
  uploadResumeToStorage,
} from '@backend/lib/supabase-storage';

const mockRequireRole = vi.fn();
const mockCallResumeParserService = vi.fn();
const mockPrisma = {
  studentProfile: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  resume: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
};

vi.mock('@backend/lib/auth', () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock('@backend/lib/ai-client', () => ({
  callResumeParserService: (...args: unknown[]) => mockCallResumeParserService(...args),
  fallbackParseResumeText: vi.fn(),
}));

vi.mock('@backend/lib/prisma', () => ({
  prisma: mockPrisma,
}));

describe('Supabase Resume Storage Helper', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://career-shield-storage.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_key_999';
    process.env.SUPABASE_STORAGE_BUCKET = 'resumes';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('builds deterministic collision-resistant object paths and rejects traversal', () => {
    expect(buildResumeObjectPath('profile_123', 'res-uuid-456', 'My Resume (Final).PDF')).toBe(
      'profile_123/res-uuid-456.pdf'
    );
    expect(buildResumeObjectPath('profile_123', 'res_789', 'cv.docx')).toBe('profile_123/res_789.docx');
    expect(() => buildResumeObjectPath('../escape', 'res_789', 'cv.pdf')).toThrow(SupabaseStorageError);
    expect(() => buildResumeObjectPath('profile_123', 'res_789', 'malware.exe')).toThrow(SupabaseStorageError);
  });

  it('uploads using server-only apikey header without Authorization Bearer and redacts secrets on error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Error mentioning sb_secret_test_key_999', { status: 500 })
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      uploadResumeToStorage({
        studentProfileId: 'prof_1',
        resumeId: 'res_1',
        fileName: 'resume.pdf',
        contentType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.7\ntest'),
      })
    ).rejects.toMatchObject({
      name: 'SupabaseStorageError',
      statusCode: 502,
      publicMessage: 'Failed to store resume file in secure storage.',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://career-shield-storage.supabase.co/storage/v1/object/resumes/prof_1/res_1.pdf');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['apikey']).toBe('sb_secret_test_key_999');
    expect(headers['Authorization']).toBeUndefined();
    expect(headers['authorization']).toBeUndefined();
    expect(headers['x-upsert']).toBe('false');

    const loggedText = consoleErrorSpy.mock.calls.flat().join(' ');
    expect(loggedText).not.toContain('sb_secret_test_key_999');
  });

  it('handles rollback cleanup safely when delete fails without Authorization Bearer', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down sb_secret_test_key_999'));
    globalThis.fetch = fetchMock as typeof fetch;
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ok = await deleteResumeFromStorage('prof_1/res_1.pdf');
    expect(ok).toBe(false);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers['apikey']).toBe('sb_secret_test_key_999');
    expect(headers['Authorization']).toBeUndefined();
    expect(consoleErrorSpy.mock.calls.flat().join(' ')).not.toContain('sb_secret_test_key_999');
  });
});

describe('POST /api/student/resume strict Supabase + Neon transaction flow', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://career-shield-storage.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_key_999';
    process.env.SUPABASE_STORAGE_BUCKET = 'resumes';

    vi.clearAllMocks();

    mockRequireRole.mockResolvedValue({
      user: { id: 'user_1', role: 'STUDENT', email: 'student@test.edu', fullName: 'Test Student' },
      errorResponse: null,
    });

    mockPrisma.studentProfile.findUnique.mockResolvedValue({
      id: 'prof_1',
      userId: 'user_1',
      targetRole: 'Full Stack Developer',
      technicalSkills: ['React'],
      softSkills: [],
      certifications: [],
    });

    mockCallResumeParserService.mockResolvedValue({
      rawText: 'Test Student\nReact, TypeScript, Node.js',
      parsedContact: { name: 'Test Student' },
      parsedEducation: [],
      parsedProjects: [],
      parsedExperience: [],
      parsedCertifications: [],
      extractedSkills: [{ name: 'TypeScript', category: 'TECHNICAL', confidence: 0.95 }],
      missingSkills: ['PostgreSQL'],
      strengths: ['Strong TypeScript'],
      weaknesses: [],
      suggestions: [],
      qualityScore: 82,
      analysisProvider: 'groq:openai/gpt-oss-20b',
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function makeResumeRequest() {
    const pdfBytes = Buffer.from('%PDF-1.7\nTest Student Resume Content');
    const file = new File([pdfBytes], 'student_cv.pdf', { type: 'application/pdf' });
    const form = new FormData();
    form.append('file', file);
    form.append('targetRole', 'Full Stack Developer');
    return new Request('http://localhost:3000/api/student/resume', {
      method: 'POST',
      body: form,
    });
  }

  it('uploads to Supabase after AI parse succeeds, then writes Neon Resume record', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ Key: 'resumes/prof_1/id.pdf' }), { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    mockPrisma.resume.create.mockImplementation(async ({ data }) => ({
      ...data,
      extractedSkills: [],
      createdAt: new Date(),
    }));
    mockPrisma.studentProfile.update.mockResolvedValue({});
    mockPrisma.notification.create.mockResolvedValue({});

    const { POST } = await import('@backend/api/student/resume');
    const res = await POST(makeResumeRequest());
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(mockCallResumeParserService).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mockPrisma.resume.create).toHaveBeenCalledTimes(1);

    const [uploadUrl] = fetchMock.mock.calls[0] as [string];
    const createdId = mockPrisma.resume.create.mock.calls[0][0].data.id as string;
    expect(uploadUrl).toBe(`https://career-shield-storage.supabase.co/storage/v1/object/resumes/prof_1/${createdId}.pdf`);
    expect(body.resume.id).toBe(createdId);
  });

  it('does NOT write to Neon when Supabase upload fails (strict mode)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('Bucket error', { status: 500 }));
    globalThis.fetch = fetchMock as typeof fetch;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { POST } = await import('@backend/api/student/resume');
    const res = await POST(makeResumeRequest());
    const body = await res.json();

    expect(res.status).toBe(502);
    expect(body.error).toBe('Failed to store resume file in secure storage.');
    expect(JSON.stringify(body)).not.toContain('sb_secret_test_key_999');
    expect(mockPrisma.resume.create).not.toHaveBeenCalled();
    expect(mockPrisma.studentProfile.update).not.toHaveBeenCalled();
    expect(mockPrisma.notification.create).not.toHaveBeenCalled();
  });

  it('deletes the uploaded Supabase object as rollback cleanup if Neon DB create fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ Key: 'ok' }), { status: 200 })) // POST upload succeeds
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Deleted' }), { status: 200 })); // DELETE rollback
    globalThis.fetch = fetchMock as typeof fetch;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    mockPrisma.resume.create.mockRejectedValue(new Error('Neon connection error'));

    const { POST } = await import('@backend/api/student/resume');
    const res = await POST(makeResumeRequest());
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe('Unexpected error analyzing resume');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [uploadUrl, uploadInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [deleteUrl, deleteInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(uploadInit.method).toBe('POST');
    expect(deleteInit.method).toBe('DELETE');
    expect((deleteInit.headers as Record<string, string>)['apikey']).toBe('sb_secret_test_key_999');
    expect((deleteInit.headers as Record<string, string>)['Authorization']).toBeUndefined();
    expect(deleteUrl).toBe(uploadUrl);
  });
});
