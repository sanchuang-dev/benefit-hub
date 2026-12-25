import { Dropdown, Tabs } from 'antd';
import type { MenuProps } from 'antd';
import { MoreHorizontal } from 'lucide-react';
import { NAV_PAGES } from './navigation';
import { planTabClose, type TabCloseAction } from './work-tabs';

const ACTIONS: readonly { key: TabCloseAction; label: string }[] = [
  { key: 'close', label: '关闭' },
  { key: 'others', label: '关闭其他' },
  { key: 'right', label: '关闭右侧标签页' },
  { key: 'all', label: '全部关闭' },
];

export function WorkTabsBar({
  tabKeys,
  activeKey,
  onNavigate,
  onReplaceTabs,
}: {
  tabKeys: readonly string[];
  activeKey: string | undefined;
  onNavigate: (key: string) => void;
  onReplaceTabs: (keys: readonly string[]) => void;
}) {
  function close(target: string, action: TabCloseAction) {
    const plan = planTabClose(tabKeys, activeKey, target, action);
    if (plan.remaining.length === tabKeys.length) return;
    onReplaceTabs(plan.remaining);
    if (plan.navigateTo !== undefined) onNavigate(plan.navigateTo);
  }

  function menu(target: string): MenuProps {
    const items: MenuProps['items'] = ACTIONS.map((action) => ({
      key: action.key,
      label: action.label,
      disabled:
        planTabClose(tabKeys, activeKey, target, action.key).remaining.length === tabKeys.length,
    }));
    items.splice(3, 0, { type: 'divider' });
    return {
      items,
      onClick: ({ key, domEvent }) => {
        // Dropdown portals still bubble React events to the parent tab; a close
        // action must not also select the tab it was invoked on.
        domEvent.stopPropagation();
        const action = ACTIONS.find((item) => item.key === key);
        if (action) close(target, action.key);
      },
    };
  }

  const items = tabKeys.flatMap((key) => {
    const page = NAV_PAGES.find((item) => item.key === key);
    return page ? [{ key, label: page.label, closable: key !== '/' }] : [];
  });

  return (
    <nav className="app-tabs-bar" aria-label="已打开页面">
      <Tabs
        className="app-tabs"
        type="editable-card"
        size="small"
        hideAdd
        moreIcon={<MoreHorizontal size={18} role="img" aria-label="更多页面" />}
        activeKey={activeKey ?? ''}
        items={items}
        onChange={onNavigate}
        onEdit={(target, action) => {
          if (action === 'remove' && typeof target === 'string') close(target, 'close');
        }}
        renderTabBar={(props, DefaultTabBar) => (
          <DefaultTabBar {...props}>
            {(node) => (
              <Dropdown
                key={node.key}
                trigger={['contextMenu']}
                menu={menu(String(node.key))}
                destroyOnHidden
              >
                {node}
              </Dropdown>
            )}
          </DefaultTabBar>
        )}
      />
    </nav>
  );
}
