import { describe, expect, it } from 'vitest';
import { planTabClose } from './work-tabs';

describe('planTabClose', () => {
  const tabs = ['/', '/catalog', '/suppliers', '/fulfillment'];

  it('closes a background tab without navigation', () => {
    expect(planTabClose(tabs, '/catalog', '/suppliers', 'close')).toEqual({
      remaining: ['/', '/catalog', '/fulfillment'],
    });
  });

  it('navigates to a neighbor when the active tab is closed', () => {
    expect(planTabClose(tabs, '/suppliers', '/suppliers', 'close')).toEqual({
      remaining: ['/', '/catalog', '/fulfillment'],
      navigateTo: '/fulfillment',
    });
    expect(planTabClose(tabs, '/fulfillment', '/fulfillment', 'close')).toEqual({
      remaining: ['/', '/catalog', '/suppliers'],
      navigateTo: '/suppliers',
    });
  });

  it('keeps home pinned and ignores closing it', () => {
    expect(planTabClose(tabs, '/catalog', '/', 'close')).toEqual({ remaining: tabs });
  });

  it('closes other tabs and navigates to the target when the active tab closed', () => {
    expect(planTabClose(tabs, '/fulfillment', '/catalog', 'others')).toEqual({
      remaining: ['/', '/catalog'],
      navigateTo: '/catalog',
    });
  });

  it('closes tabs to the right and all tabs, keeping home', () => {
    expect(planTabClose(tabs, '/catalog', '/suppliers', 'right')).toEqual({
      remaining: ['/', '/catalog', '/suppliers'],
    });
    expect(planTabClose(tabs, '/catalog', '/fulfillment', 'all')).toEqual({
      remaining: ['/'],
      navigateTo: '/',
    });
  });

  it('is a no-op for an unknown or already-only target', () => {
    expect(planTabClose(tabs, '/catalog', '/missing', 'close')).toEqual({ remaining: tabs });
    expect(planTabClose(['/', '/catalog'], '/catalog', '/catalog', 'others')).toEqual({
      remaining: ['/', '/catalog'],
    });
  });
});
