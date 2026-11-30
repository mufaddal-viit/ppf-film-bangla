/**
 * The vendor portal is the pro version. With `features.vendorPortal` off, every way into it must be
 * closed on the server (not only hidden in the menu): URLs, sign-in, sessions and the admin actions
 * that manage vendors and stock.
 */
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireSession: vi.fn() }));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && /^(notFound|redirect)/.test(error.message)) throw error;
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
// Locale handling is not under test here; it answers 200 for the public site.
vi.mock('next-intl/middleware', () => ({ default: () => () => new Response(null, { status: 200 }) }));
vi.mock('@/lib/auth/session', () => ({
  requireSession: mocks.requireSession,
  getSession: mocks.requireSession,
  sessionStore: () => ({ currentUserId: async () => 'someone', create: vi.fn(), destroy: vi.fn() }),
}));
vi.mock('@/lib/security/request', () => ({
  getRequestMeta: async () => ({ ip: '203.0.113.7', origin: 'https://www.example.ae', host: 'www.example.ae' }),
  isAllowedOrigin: () => true,
}));

const { featuresConfig } = await import('@/lib/config');
const features = await import('@/lib/features');
const { default: proxy } = await import('@/proxy');
const { default: robots } = await import('@/app/robots');
const { getVendorSession, requireVendorSession } = await import('@/lib/vendor/session');
const { vendorLogin } = await import('@/lib/vendor/auth');
const { recordInstallation } = await import('@/lib/vendor/installations');
const { createVendor } = await import('@/lib/admin/vendors');
const { allocateRoll } = await import('@/lib/admin/stock');

afterEach(() => {
  featuresConfig.vendorPortal = false;
  vi.clearAllMocks();
});

const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe('the switch', () => {
  it('is off in the normal version', async () => {
    const { features: raw } = await import('../../config/features');
    expect(raw.vendorPortal).toBe(false);
    expect(features.isVendorPortalEnabled()).toBe(false);
  });

  it('limits admin queries to the owner’s own rows only while off', () => {
    expect(features.ownerOnlyFilter()).toEqual({ vendorId: { $exists: false } });
    expect(features.isHiddenVendorRow({ vendorId: 'a'.repeat(24) })).toBe(true);
    expect(features.isHiddenVendorRow({})).toBe(false);
    featuresConfig.vendorPortal = true;
    expect(features.ownerOnlyFilter()).toEqual({});
    expect(features.isHiddenVendorRow({ vendorId: 'a'.repeat(24) })).toBe(false);
  });
});

describe('with the vendor portal switched off', () => {
  it('answers every /vendor URL with 404, the login page included, even with a session cookie', async () => {
    for (const path of ['/vendor', '/vendor/login', '/vendor/customers', '/vendor/installations/x/pdf']) {
      const request = new NextRequest(`https://www.example.ae${path}`, { headers: { cookie: 'vendor_session=abc' } });
      expect(proxy(request).status, path).toBe(404);
    }
  });

  it('still serves the admin panel and the public site', () => {
    expect(proxy(new NextRequest('https://www.example.ae/admin/login')).status).toBe(200);
    expect(proxy(new NextRequest('https://www.example.ae/admin')).status).toBe(307);
  });

  it('does not name /vendor in robots.txt', () => {
    const rules = robots().rules as Array<{ disallow?: string[] }>;
    expect(rules[0]!.disallow).not.toContain('/vendor');
    featuresConfig.vendorPortal = true;
    expect((robots().rules as Array<{ disallow?: string[] }>)[0]!.disallow).toContain('/vendor');
  });

  it('has no signed-in vendors, and every vendor page and action stops with 404', async () => {
    await expect(getVendorSession()).resolves.toBeNull();
    await expect(requireVendorSession()).rejects.toThrow('notFound');
    await expect(recordInstallation(null, form())).rejects.toThrow('notFound');
  });

  it('refuses vendor sign-in before looking at the password', async () => {
    await expect(vendorLogin(null, form({ email: 'a@example.com', password: 'x' }))).rejects.toThrow('notFound');
  });

  it('refuses the admin actions that manage vendors and stock, before the session check', async () => {
    for (const action of [createVendor, allocateRoll]) {
      expect(await action(null, form())).toEqual({ ok: false, message: 'This feature is switched off.' });
    }
    expect(mocks.requireSession).not.toHaveBeenCalled();
  });

  it('runs those admin actions normally once the portal is on', async () => {
    featuresConfig.vendorPortal = true;
    mocks.requireSession.mockResolvedValue({ userId: 'u1', role: 'owner', name: 'Owner', email: 'o@example.com' });
    const result = await createVendor(null, form());
    expect(result?.message).toBe('Some fields need attention.');
  });
});
