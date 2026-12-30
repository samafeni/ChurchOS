import { NextRequest, NextResponse } from 'next/server';

// 1. www.<domain> → <domain>, so there is one address.
// 2. Coarse gate only: redirects to /login if the refresh-token cookie is
//    simply absent. It does not validate the token — middleware runs at the
//    edge with no access to JWT_ACCESS_SECRET or the database, so it can't
//    verify authenticity or expiry. That check happens for real on every API
//    call (JwtAuthGuard), which is the actual security boundary; this just
//    avoids flashing protected UI at someone with no session at all.
export function middleware(request: NextRequest) {
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').toLowerCase();
  if (host.startsWith('www.')) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${host.slice(4)}`);
    return NextResponse.redirect(url, 308);
  }

  const { pathname } = request.nextUrl;
  const isPrivate = pathname.startsWith('/portal') || pathname.startsWith('/admin');
  if (isPrivate && !request.cookies.has('refreshToken')) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // A non-secret hint for the public site's header ("My portal" instead of
  // "Sign in"). It mirrors whether the httpOnly session cookie exists; the
  // real check is still the API's.
  const res = NextResponse.next();
  const signedIn = request.cookies.has('refreshToken');
  if (signedIn && !request.cookies.has('signedIn')) res.cookies.set('signedIn', '1', { path: '/', sameSite: 'lax', secure: request.nextUrl.protocol === 'https:' });
  if (!signedIn && request.cookies.has('signedIn')) res.cookies.delete('signedIn');
  return res;
}

export const config = {
  // Everything except Next's own files, images and the API proxy.
  matcher: ['/((?!_next/|api/|images/|favicon|robots.txt|sitemap.xml|sw.js|manifest.webmanifest|app/).*)'],
};
