import {
  Alert,
  App as AntdApp,
  Button,
  Empty,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useSessionQuery } from '../features/auth/use-auth';
import { PageHeader } from '../components/PageHeader';
import type { ApplicationStatus, BusinessApplication } from '../features/applications/api';
import {
  ApplicationDrawer,
  type ApplicationDrawerState,
} from '../features/applications/ApplicationDrawer';
import {
  useApplicationsQuery,
  useSetApplicationStatusMutation,
} from '../features/applications/use-applications';
import { formatDateTime } from '../shared/lib/format-date-time';
import './ApplicationsPage.css';
import { ApiError } from '../shared/api';
import { parseKeyword, parsePage, parsePageSize, setOptionalParam } from '../shared/lib/url-state';
import {
  DataPanel,
  type PanelColumn,
  type PanelFilter,
  type PanelQuery,
} from '../shared/components/DataPanel';

const { Text } = Typography;

interface AppliedFilters {
  keyword: string;
  status: ApplicationStatus | 'all';
}

const EMPTY_FILTERS: AppliedFilters = { keyword: '', status: 'all' };

function ApplicationStatusTag({ status }: { status: ApplicationStatus }) {
  return status === 'enabled' ? <Tag color="green">已启用</Tag> : <Tag>已停用</Tag>;
}

type ApplicationReadiness = {
  label: '不可调用' | '配置中' | '待验证' | '可调用';
  color: 'default' | 'orange' | 'gold' | 'green';
  note: string;
};

function resolveApplicationReadiness(application: BusinessApplication): ApplicationReadiness {
  if (application.status === 'disabled') {
    return { label: '不可调用', color: 'default', note: '应用已停用' };
  }
  if (application.activeCredentialCount === 0) {
    return { label: '配置中', color: 'orange', note: '缺少有效机器凭证' };
  }
  if (application.configuredProductCount === 0) {
    return { label: '配置中', color: 'orange', note: '缺少商品授权' };
  }
  if (application.configuredProductCount > 0) {
    return { label: '待验证', color: 'gold', note: '需确认授权商品可发放' };
  }
  return { label: '待验证', color: 'gold', note: '调用条件待核实' };
}

function listErrorCopy(error: Error): { title: string; description: string } {
  if (error instanceof ApiError && error.status === 401) {
    return {
      title: '登录状态已失效',
      description: '请刷新页面并重新登录后再加载应用配置。',
    };
  }
  return {
    title: '应用列表加载失败',
    description: error instanceof Error ? error.message : '请求失败，请稍后重试。',
  };
}

/**
 * Downstream application registration and product-entitlement configuration
 * (BHB-014-A). This page is a real same-origin configuration workflow, but the
 * stored configuration is deliberately not presented as runtime permission.
 */
export function ApplicationsPage() {
  const session = useSessionQuery();
  const isAdmin = session.data?.admin.role === 'admin';
  const { message, modal } = AntdApp.useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get('status');
  const initialStatus: ApplicationStatus | 'all' =
    rawStatus === 'enabled' || rawStatus === 'disabled' ? rawStatus : 'all';
  const [filters, setFilters] = useState<AppliedFilters>({
    keyword: parseKeyword(searchParams.get('q')),
    status: initialStatus,
  });
  const [page, setPage] = useState(() => parsePage(searchParams.get('page')));
  const [pageSize, setPageSize] = useState(() => parsePageSize(searchParams.get('pageSize')));
  const [drawer, setDrawer] = useState<ApplicationDrawerState | null>(null);

  const writeListState = (
    nextFilters: AppliedFilters,
    nextPage: number,
    nextPageSize: number,
  ) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      setOptionalParam(next, 'q', nextFilters.keyword || null);
      setOptionalParam(next, 'status', nextFilters.status === 'all' ? null : nextFilters.status);
      setOptionalParam(next, 'page', nextPage > 1 ? String(nextPage) : null);
      setOptionalParam(next, 'pageSize', nextPageSize !== 20 ? String(nextPageSize) : null);
      return next;
    }, { replace: true });
  };

  const listQuery = useApplicationsQuery({
    page,
    pageSize,
    keyword: filters.keyword || undefined,
    status: filters.status === 'all' ? undefined : filters.status,
  });
  const statusMutation = useSetApplicationStatusMutation();

  const hasFilters = filters.keyword !== '' || filters.status !== 'all';
  const listError = listQuery.isError ? listErrorCopy(listQuery.error) : null;
  const applications = listQuery.data?.applications ?? [];

  const applyPanelQuery = (next: PanelQuery<AppliedFilters, never>) => {
    const nextFilters: AppliedFilters = {
      keyword: next.filters.keyword?.trim() ?? '',
      status: next.filters.status ?? 'all',
    };
    setFilters(nextFilters);
    setPage(next.page);
    const nextPageSize = parsePageSize(String(next.pageSize));
    setPageSize(nextPageSize);
    writeListState(nextFilters, next.page, nextPageSize);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    writeListState(EMPTY_FILTERS, 1, pageSize);
  };

  const toggleStatus = async (application: BusinessApplication) => {
    const target: ApplicationStatus = application.status === 'enabled' ? 'disabled' : 'enabled';
    try {
      await statusMutation.mutateAsync({
        id: application.id,
        status: target,
        version: application.version,
      });
      message.success(
        target === 'enabled'
          ? '应用已启用；有效凭证可继续调用业务订单接口'
          : '应用已停用；该来源的机器调用立即被拒绝（订单与配置保留）',
      );
    } catch (error) {
      message.error(error instanceof Error ? error.message : '状态更新失败，请稍后重试');
      if (error instanceof ApiError && error.code === 'APPLICATION_VERSION_CONFLICT') {
        void listQuery.refetch();
      }
    }
  };

  const authorizationCell = (application: BusinessApplication) => {
    if (application.status === 'disabled') {
      return <Tag color="orange">已停用 · 机器调用被拒</Tag>;
    }
    if (application.activeCredentialCount > 0) {
      return (
        <Tag color="green">
          已生效 · {application.activeCredentialCount} 个有效凭证
        </Tag>
      );
    }
    return <Tag color="gold">未签发有效凭证</Tag>;
  };

  const columns: PanelColumn<BusinessApplication, never>[] = [
    {
      title: '应用来源',
      dataIndex: 'businessSource',
      key: 'businessSource',
      width: 168,
      render: (source: string) => <Text code>{source}</Text>,
    },
    {
      title: '应用名称',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, application) => (
        <Space orientation="vertical" size={0}>
          <Text strong>{name}</Text>
          {application.note ? (
            <Text type="secondary" ellipsis>
              {application.note}
            </Text>
          ) : null}
        </Space>
      ),
    },
    {
      title: '配置商品',
      dataIndex: 'configuredProductCount',
      key: 'configuredProductCount',
      width: 108,
      align: 'right',
      render: (value: number) => `${value} 个`,
    },
    {
      title: '配置状态',
      dataIndex: 'status',
      key: 'status',
      width: 96,
      render: (status: ApplicationStatus) => <ApplicationStatusTag status={status} />,
    },
    {
      title: '机器调用授权',
      dataIndex: 'activeCredentialCount',
      key: 'activeCredentialCount',
      width: 196,
      render: (_: number, application: BusinessApplication) => authorizationCell(application),
    },
    {
      title: '接入就绪',
      key: 'readiness',
      width: 196,
      render: (_, application) => {
        const readiness = resolveApplicationReadiness(application);
        return (
          <Space size={6} wrap>
            <Tag color={readiness.color}>{readiness.label}</Tag>
            <Text type="secondary">{readiness.note}</Text>
          </Space>
        );
      },
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 200,
      render: (updatedAt: number) => <Text type="secondary">{formatDateTime(updatedAt)}</Text>,
    },
  ];

  const confirmToggleStatus = (application: BusinessApplication) => {
    modal.confirm({
      title: application.status === 'enabled' ? '确认停用该应用？' : '确认启用该应用？',
      content:
        application.status === 'enabled'
          ? '停用立即拒绝该来源的机器调用；凭证与商品配置保留，已有订单不受影响。'
          : '启用后持有有效凭证的调用方可再次调用；仍需商品在授权清单内。',
      okText: '确认',
      cancelText: '取消',
      okButtonProps: { danger: application.status === 'enabled' },
      onOk: () => toggleStatus(application),
    });
  };

  const rowActions = (application: BusinessApplication) => [
    {
      key: 'view',
      label: '查看',
      onClick: () => setDrawer({ mode: 'view', applicationId: application.id }),
    },
    ...(isAdmin
      ? [
          {
            key: 'edit',
            label: '编辑',
            onClick: () => setDrawer({ mode: 'edit', applicationId: application.id }),
          },
          {
            key: 'toggle',
            label: application.status === 'enabled' ? '停用' : '启用',
            danger: application.status === 'enabled',
            onClick: () => confirmToggleStatus(application),
          },
        ]
      : []),
  ];

  const filterFields: PanelFilter<AppliedFilters>[] = [
    {
      key: 'keyword',
      kind: 'text',
      label: '关键词',
      placeholder: '应用来源或名称',
      width: 240,
    },
    {
      key: 'status',
      kind: 'status',
      label: '配置状态',
      width: 140,
      options: [
        { value: 'all', label: '全部状态' },
        { value: 'enabled', label: '已启用' },
        { value: 'disabled', label: '已停用' },
      ],
    },
  ];

  const emptyText = hasFilters ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的下游应用">
      <Button onClick={resetFilters}>清除筛选</Button>
    </Empty>
  ) : (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={isAdmin ? '还没有登记的下游应用' : '还没有登记的下游应用，请联系管理员登记'}
    />
  );

  return (
    <div className="page">
      <PageHeader
        title="下游应用"
        description="登记调用方应用、配置可下单的三创内部商品并签发机器凭证。服务端在每次调用时校验应用启停、凭证有效性与商品授权。"
      />

      <Space orientation="vertical" size={16} className="page-stack">
        <Alert
          type="info"
          showIcon
          title="运行时会校验应用启停、凭证状态和商品授权。"
          description="接入是否真正可调用还取决于授权商品是否处于可发放状态。请结合“接入就绪”列和详情页核实后再联调。"
        />

        {!isAdmin ? (
          <Alert
            type="info"
            showIcon
            title="当前为只读身份"
            description="可以查看应用、商品授权与凭证状态；登记、编辑、启停、签发/撤销凭证需要管理员权限，服务端也会独立拒绝越权写入。"
          />
        ) : null}

        <DataPanel<BusinessApplication, AppliedFilters, never>
          id="applications"
          label="下游应用列表"
          rowKey={(application) => application.id}
          query={{ filters, page, pageSize }}
          onQueryChange={applyPanelQuery}
          initialFilters={EMPTY_FILTERS}
          data={{
            rows: applications,
            total: listQuery.data?.total ?? 0,
            loading: listQuery.isPending || listQuery.isFetching,
            error: listError ? new Error(listError.description) : undefined,
          }}
          errorTitle={listError?.title}
          filters={filterFields}
          columns={columns}
          onRefresh={() => void listQuery.refetch()}
          rowActions={rowActions}
          rowActionMode="expanded"
          emptyText={emptyText}
          toolbarExtra={
            isAdmin ? (
              <Button
                type="primary"
                icon={<Plus size={16} />}
                onClick={() => setDrawer({ mode: 'create' })}
              >
                登记应用
              </Button>
            ) : (
              <Tooltip title="只读身份不能登记应用">
                <span>
                  <Button type="primary" icon={<Plus size={16} />} disabled>
                    登记应用
                  </Button>
                </span>
              </Tooltip>
            )
          }
        />
      </Space>

      <ApplicationDrawer
        state={drawer}
        canWrite={Boolean(isAdmin)}
        onClose={() => setDrawer(null)}
        onCreated={(application) => setDrawer({ mode: 'edit', applicationId: application.id })}
      />
    </div>
  );
}
