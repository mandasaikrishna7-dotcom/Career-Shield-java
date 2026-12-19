import { NextResponse } from 'next/server';
import { prisma } from '@backend/lib/prisma';
import { setSessionCookie, signSessionToken, verifyPassword } from '@backend/lib/auth';
import { loginSchema } from '@backend/lib/validation';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid login credentials' },
        { status: 400 }
      );
    }

    const { email, password, expectedRole } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (!user.isActive) {
      return NextResponse.json({ error: 'This account has been deactivated by an administrator' }, { status: 403 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (expectedRole && user.role !== expectedRole) {
      const portalPath =
        user.role === 'ADMIN'
          ? '/login/admin'
          : user.role === 'RECRUITER'
            ? '/login/recruiter'
            : '/login/student';
      return NextResponse.json(
        { error: `This account is registered as ${user.role}. Please sign in via ${portalPath}.` },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
    await setSessionCookie(token, user.role);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
