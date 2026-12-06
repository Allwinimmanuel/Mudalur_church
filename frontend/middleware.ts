import { NextRequest, NextResponse } from 'next/server';

const RESERVED_SUBDOMAINS = new Set(['www', 'localhost', '127', 'app', 'admin', 'super-admin']);

export function middleware(request: NextRequest) {
  const host = (request.headers.get('host') || '').split(':')[0].toLowerCase();
  const parts = host.split('.');

  // Detect subdomain on *.localhost (e.g. mudalur.localhost, ch001.localhost)
  // or *.domain.tld (3+ parts)
  let subdomain = '';
  if (parts.length >= 2 && parts[parts.length - 1] === 'localhost' && parts[0] !== 'localhost') {
    subdomain = parts[0];
  } else if (parts.length >= 3 && !RESERVED_SUBDOMAINS.has(parts[0])) {
    subdomain = parts[0];
  }

  const requestHeaders = new Headers(request.headers);
  if (subdomain && !RESERVED_SUBDOMAINS.has(subdomain)) {
    requestHeaders.set('x-church-subdomain', subdomain);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
