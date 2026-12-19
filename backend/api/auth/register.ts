import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { hashPassword, setSessionCookie, signSessionToken } from '@backend/lib/auth';
import { registerRecruiterSchema, registerStudentSchema } from '@backend/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const role = body.role === 'RECRUITER' ? 'RECRUITER' : 'STUDENT';

    if (role === 'STUDENT') {
      const parsed = registerStudentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid student registration input' },
          { status: 400 }
        );
      }

      const data = parsed.data;
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
      }

      const passwordHash = await hashPassword(data.password);
      const user = await prisma.user.create({
        data: {
          email: data.email,
          passwordHash,
          fullName: data.fullName,
          role: 'STUDENT',
          studentProfile: {
            create: {
              university: data.university,
              degree: data.degree,
              major: data.major,
              graduationYear: data.graduationYear,
              targetRole: data.targetRole,
              educationDetails: [
                {
                  institution: data.university,
                  degree: data.degree,
                  period: `Graduating ${data.graduationYear}`,
                  gpa: '',
                },
              ],
            },
          },
          notifications: {
            create: {
              title: 'Welcome to Career Shield!',
              message: 'Upload your resume or complete your skills profile to unlock tailored job matches.',
              type: 'INFO',
              link: '/student/resume',
            },
          },
        },
      });

      const token = await signSessionToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      });
      await setSessionCookie(token, user.role);

      return NextResponse.json(
        { user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role } },
        { status: 201 }
      );
    }

    // Recruiter registration
    const parsed = registerRecruiterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid recruiter registration input' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    const passwordHash = await hashPassword(data.password);
    const company = await prisma.company.upsert({
      where: { name: data.companyName },
      update: {},
      create: {
        name: data.companyName,
        industry: data.industry,
        location: data.companyLocation,
        website: data.companyWebsite || null,
      },
    });

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.fullName,
        role: 'RECRUITER',
        recruiterProfile: {
          create: {
            companyId: company.id,
            jobTitle: data.jobTitle,
          },
        },
        notifications: {
          create: {
            title: 'Recruiter Workspace Ready',
            message: `Your account for ${company.name} is active. Post your first job opening to start matching candidates.`,
            type: 'INFO',
            link: '/recruiter/jobs/new',
          },
        },
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
    await setSessionCookie(token, user.role);

    return NextResponse.json(
      { user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role } },
      { status: 201 }
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
