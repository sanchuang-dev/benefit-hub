import { App as AntdApp, Button, Drawer, Dropdown, Layout, Tag, Typography } from 'antd';
import { LogOut, Menu as MenuIcon, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { AdminIdentity } from '../../features/auth/api';
import { PageInfoProvider } from '../../components/PageInfoHelp';
import { useLogoutMutation } from '../../features/auth/use-auth';
import { DEFAULT_SETTINGS_PATH } from '../../features/settings/sections';
import { useUiPrefs, useUiPrefsHydrated } from '../../shared/lib/ui-prefs';
import { AppSidebar } from './AppSidebar';
import { activeMenuKey, NAV_KEYS } from './navigation';
import { WorkTabsBar } from './WorkTabsBar';
import './shell.css';

const { Header, Content } = Layout;

interface AppShellProps {
  admin: AdminIdentity;
}

export function AppShell({ admin }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const logoutMutation = useLogoutMutation();
  const { message } = AntdApp.useApp();
  const activeKey = activeMenuKey(location.pathname, location.search);
  const persistedTabKeys = useUiPrefs((state) => state.openTabs);
  const addTab = useUiPrefs((state) => state.addTab);
  const replaceTabs = useUiPrefs((state) => state.replaceTabs);
  const hydrated = useUiPrefsHydrated();
  const [compactNav, setCompactNav] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const update = () => setCompactNav(window.innerWidth < 768);
    window.addEventListener('resize', update);
    update();
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!compactNav) setNavOpen(false);
  }, [compactNav]);

  useEffect(() => {
    // Hydration boundary: an async storage backend must finish restoring before
    // the current route is appended, otherwise a default tab list could be
    // written over the persisted one. With sessionStorage hydration is already
    // complete on the first render, so this is true immediately.
    if (!hydrated) return;
    addTab(activeKey);
  }, [activeKey, addTab, hydrated]);

  /**
   * The route stays the source of truth for the current page; stored keys only
   * restore the tab strip. Unknown routes from an older build are dropped and
   * the 总览 tab is always kept, so a direct refresh on /catalog does not lose it.
   */
  const openTabKeys = useMemo(() => {
    const restored = persistedTabKeys.filter((key) => NAV_KEYS.has(key));
    const withHome = restored.includes('/') ? restored : ['/', ...restored];
    return withHome.includes(activeKey) ? withHome : [...withHome, activeKey];
  }, [activeKey, persistedTabKeys]);

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate('/login', { replace: true, state: { reason: 'LOGGED_OUT' } });
      },
      onError: () => {
        message.error('退出登录失败，请重试');
      },
    });
  };

  const userMenuItems = [
    { key: 'settings', label: '系统设置' },
    { key: 'logout', label: '退出登录', icon: <LogOut size={14} /> },
  ];

  return (
    <Layout className="app-shell" hasSider={!compactNav}>
      {!compactNav ? <AppSidebar activeKey={activeKey} onNavigate={(key) => navigate(key)} /> : null}

      <Layout className="app-main">
        <Header className="app-header">
          {compactNav ? (
            <Button type="text" className="app-mobile-nav-trigger" icon={<MenuIcon size={20} />} aria-label="打开导航菜单"
              aria-expanded={navOpen} onClick={() => setNavOpen(true)} />
          ) : null}
          <div className="app-header-actions">
            <Tag color={admin.role === 'admin' ? 'blue' : 'default'}>
              {admin.role === 'admin' ? '管理员' : '只读'}
            </Tag>
            <Dropdown
              trigger={['click']}
              menu={{
                items: userMenuItems,
                onClick: ({ key }) => {
                  if (key === 'settings') navigate(DEFAULT_SETTINGS_PATH);
                  if (key === 'logout') handleLogout();
                },
              }}
            >
              <Button type="text" icon={<UserRound size={16} />}>
                <Typography.Text>{admin.displayName}</Typography.Text>
              </Button>
            </Dropdown>
          </div>
        </Header>

        <WorkTabsBar
          tabKeys={openTabKeys}
          activeKey={activeKey}
          onNavigate={(key) => navigate(key)}
          onReplaceTabs={replaceTabs}
        />

        <Content className="app-content">
          <PageInfoProvider key={location.pathname}>
            <Outlet />
          </PageInfoProvider>
        </Content>
      </Layout>
      {compactNav ? (
        <Drawer title="导航菜单" placement="left" size={280} open={navOpen}
          onClose={() => setNavOpen(false)} styles={{ body: { padding: 0 } }}
          afterOpenChange={(open) => { if (!open) document.querySelector<HTMLButtonElement>('.app-mobile-nav-trigger')?.focus(); }}>
          <AppSidebar variant="drawer" activeKey={activeKey}
            onNavigate={(key) => { navigate(key); setNavOpen(false); }} />
        </Drawer>
      ) : null}
    </Layout>
  );
}
