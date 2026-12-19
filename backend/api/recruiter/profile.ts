import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { requireRole } from '@backend/lib/auth';

export async function GET() {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  const profile = await prisma.recruiterProfile.findUnique({
    where: { userId: user.id },
    include: {
      company: true,
      _count: { select: { jobs: true } },
    },
  });

  return NextResponse.json({
    user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    profile,
  });
}

export async function PUT(request: Request) {
  const { user, errorResponse } = await requireRole(['RECRUITER']);
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await request.json();
    const {
      fullName,
      jobTitle,
      phone,
      linkedinUrl,
      companyName,
      industry,
      location,
      website,
      size,
      description,
    } = body;

    if (fullName) {
      await prisma.user.update({ where: { id: user.id }, data: { fullName: String(fullName) } });
    }

    const existing = await prisma.recruiterProfile.findUnique({
      where: { userId: user.id },
      include: { company: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Recruiter profile not found' }, { status: 404 });
    }

    if (companyName || industry || location || website !== undefined || size !== undefined || description !== undefined) {
      if (companyName && String(companyName).trim() !== existing.company.name) {
        const duplicate = await prisma.company.findUnique({ where: { name: String(companyName).trim() } });
        if (duplicate && duplicate.id !== existing.companyId) {
          return NextResponse.json(
            { error: 'Another company with this name already exists' },
            { status: 409 }
          );
        }
      }
      await prisma.company.update({
        where: { id: existing.companyId },
        data: {
          ...(companyName ? { name: String(companyName).trim() } : {}),
          ...(industry ? { industry: String(industry).trim() } : {}),
          ...(location ? { location: String(location).trim() } : {}),
          ...(website !== undefined ? { website: website ? String(website).trim() : null } : {}),
          ...(size !== undefined ? { size: size ? String(size).trim() : null } : {}),
          ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
        },
      });
    }

    const updated = await prisma.recruiterProfile.update({
      where: { id: existing.id },
      data: {
        ...(jobTitle ? { jobTitle: String(jobTitle) } : {}),
        ...(phone !== undefined ? { phone: phone ? String(phone) : null } : {}),
        ...(linkedinUrl !== undefined ? { linkedinUrl: linkedinUrl ? String(linkedinUrl) : null } : {}),
      },
      include: { company: true },
    });

    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error('Update recruiter profile error:', error);
    return NextResponse.json({ error: 'Failed to update recruiter profile' }, { status: 500 });
  }
}
