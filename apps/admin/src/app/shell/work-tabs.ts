/**
 * Pure work-tab close planning.
 *
 * The URL remains the single source of truth for the current page. This helper
 * only answers which tabs survive an explicit close action and where navigation
 * should land; persistence stays in `useUiPrefs` (sessionStorage).
 */
export type TabCloseAction = 'close' | 'others' | 'right' | 'all';

export function planTabClose(
  tabs: readonly string[],
  activeKey: string | undefined,
  target: string,
  action: TabCloseAction,
): { remaining: readonly string[]; navigateTo?: string } {
  const index = tabs.indexOf(target);
  if (index < 0) return { remaining: tabs };

  const remaining = tabs.filter((key, i) =>
    key === '/'
      ? true
      : action === 'close'
        ? key !== target
        : action === 'others'
          ? key === target
          : action === 'right'
            ? i <= index
            : false,
  );
  if (remaining.length === tabs.length) return { remaining };
  if (activeKey !== undefined && remaining.includes(activeKey)) return { remaining };
  if (activeKey === undefined && action !== 'all') return { remaining };

  const navigateTo =
    action === 'all'
      ? '/'
      : action === 'close'
        ? remaining[Math.min(index, remaining.length - 1)] ?? '/'
        : target;
  return { remaining, navigateTo };
}
