import { NextRequest, NextResponse } from 'next/server';

// Coarse gate only: redirects to /login if the refresh-token cookie is
// simply absent. It does not validate the token — middleware runs at the
// edge with no access to JWT_ACCESS_SECRET or the database, so it can't
// verify authenticity or expiry. That check happens for real on every API
// call (JwtAuthGuard), which is the actual security boundary; this just
// avoids flashing protected UI at someone with no session at all.
export function middleware(request: NextRequest) {
  const hasSession = request.cookies.has('refreshToken');

  if (!hasSession) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/portal/:path*', '/admin/:path*'],
};
