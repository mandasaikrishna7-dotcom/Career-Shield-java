import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';
import { callResumeParserService, fallbackParseResumeText } from '@backend/lib/ai-client';
import {
  deleteResumeFromStorage,
  generateResumeId,
  SupabaseStorageError,
  uploadResumeToStorage,
} from '@backend/lib/supabase-storage';
import { validateResumeFileSignature } from '@backend/lib/validation';

export async function GET() {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) {
    return NextResponse.json({ resumes: [] });
  }

  const resumes = await prisma.resume.findMany({
    where: { studentProfileId: profile.id },
    orderBy: { createdAt: 'desc' },
    include: { extractedSkills: true },
  });

  return NextResponse.json({ resumes });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireRole(['STUDENT']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const targetRole = formData.get('targetRole');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a PDF or DOCX resume file.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const fileError = validateResumeFileSignature(file.name, file.type, buffer);
    if (fileError) {
      return NextResponse.json({ error: fileError }, { status: 400 });
    }

    let profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
    if (!profile) {
      profile = await prisma.studentProfile.create({ data: { userId: user.id } });
    }

    const roleHint = typeof targetRole === 'string' && targetRole.trim() ? targetRole.trim() : profile.targetRole;

    let parsed;
    try {
      parsed = await callResumeParserService(buffer, file.name, file.type, roleHint);
    } catch (serviceError) {
      // Only fall back to text inspection if the FastAPI service is unreachable,
      // never silently pretend a corrupted binary is valid.
      const msg = serviceError instanceof Error ? serviceError.message : '';
      if (msg.includes('fetch failed') || msg.includes('ECONNREFUSED') || msg.includes('timed out')) {
        const printable = buffer.toString('utf8').replace(/[^\x20-\x7E\r\n]/g, ' ');
        if (printable.trim().length < 25) {
          return NextResponse.json(
            {
              error:
                'The Python FastAPI resume parser service is not running. Start ai-service (uvicorn app.main:app --port 8000) to extract PDF/DOCX documents.',
            },
            { status: 503 }
          );
        }
        parsed = fallbackParseResumeText(printable);
      } else {
        return NextResponse.json({ error: msg || 'Failed to parse resume' }, { status: 400 });
      }
    }

    const resolvedFileType =
      file.type && file.type !== 'application/octet-stream'
        ? file.type
        : file.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    const resumeId = generateResumeId();

    let uploadedObjectPath: string;
    try {
      const uploaded = await uploadResumeToStorage({
        studentProfileId: profile.id,
        resumeId,
        fileName: file.name,
        contentType: resolvedFileType,
        buffer,
      });
      uploadedObjectPath = uploaded.objectPath;
    } catch (storageError) {
      if (storageError instanceof SupabaseStorageError) {
        return NextResponse.json({ error: storageError.publicMessage }, { status: storageError.statusCode });
      }
      console.error('Unexpected resume storage error:', storageError instanceof Error ? storageError.message : 'Unknown');
      return NextResponse.json({ error: 'Failed to store resume file in secure storage.' }, { status: 502 });
    }

    let createdResume;
    try {
      createdResume = await prisma.resume.create({
        data: {
          id: resumeId,
          studentProfileId: profile.id,
          fileName: file.name,
          fileType: resolvedFileType,
          fileSizeBytes: buffer.length,
          rawText: parsed.rawText.slice(0, 20000),
          parsedContact: parsed.parsedContact,
          parsedEducation: parsed.parsedEducation,
          parsedProjects: parsed.parsedProjects,
          parsedExperience: parsed.parsedExperience,
          parsedCertifications: parsed.parsedCertifications,
          missingSkills: parsed.missingSkills,
          strengths: parsed.strengths,
          weaknesses: parsed.weaknesses,
          suggestions: parsed.suggestions,
          qualityScore: parsed.qualityScore,
          analysisProvider: parsed.analysisProvider,
          extractedSkills: {
            create: parsed.extractedSkills.map((s) => ({
              name: s.name,
              category: s.category,
              confidence: s.confidence,
            })),
          },
        },
        include: { extractedSkills: true },
      });
    } catch (dbError) {
      await deleteResumeFromStorage(uploadedObjectPath);
      throw dbError;
    }

    // Merge newly extracted skills into StudentProfile without overwriting user-curated skills
    const newTech = parsed.extractedSkills
      .filter((s) => s.category !== 'SOFT')
      .map((s) => s.name);
    const newSoft = parsed.extractedSkills
      .filter((s) => s.category === 'SOFT')
      .map((s) => s.name);

    const mergedTech = Array.from(new Set([...profile.technicalSkills, ...newTech]));
    const mergedSoft = Array.from(new Set([...profile.softSkills, ...newSoft]));
    const mergedCerts = Array.from(new Set([...profile.certifications, ...parsed.parsedCertifications]));

    await prisma.studentProfile.update({
      where: { id: profile.id },
      data: {
        technicalSkills: mergedTech,
        softSkills: mergedSoft,
        certifications: mergedCerts,
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Resume Analysis Complete',
        message: `${file.name} scored ${parsed.qualityScore}/100 with ${parsed.extractedSkills.length} extracted skills.`,
        type: 'SUCCESS',
        link: '/student/resume',
      },
    });

    return NextResponse.json({ resume: createdResume }, { status: 201 });
  } catch (error) {
    console.error('Resume upload error:', error);
    return NextResponse.json({ error: 'Unexpected error analyzing resume' }, { status: 500 });
  }
}
