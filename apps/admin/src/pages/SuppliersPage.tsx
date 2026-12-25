import {
  Alert,
  Breadcrumb,
  Button,
  Empty,
  Modal,
  Space,
  Tag,
  Typography,
} from 'antd';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useSessionQuery } from '../features/auth/use-auth';
import { PageHeader } from '../components/PageHeader';
import { SupplierConnectionDrawer } from '../features/suppliers/SupplierConnectionDrawer';
import { SupplierReadTools } from '../features/suppliers/SupplierReadTools';
import { SupplierProductsPanel } from '../features/catalog/SupplierProductsPanel';
import { useSupplierProductsQuery } from '../features/catalog/use-catalog';
import { useSupplierQuery, useSuppliersQuery, type SupplierSummary } from '../features/suppliers/use-suppliers';
import { parseKeyword, setOptionalParam } from '../shared/lib/url-state';
import '../shared/styles/data-panel.css';
import {
  DataPanel,
  type PanelColumn,
  type PanelFilter,
  type PanelQuery,
} from '../shared/components/DataPanel';

const { Paragraph, Text } = Typography;

type SupplierConfigStatus = 'all' | 'configured' | 'unconfigured';

interface SupplierFilters {
  keyword: string;
  status: SupplierConfigStatus;
}

const EMPTY_SUPPLIER_FILTERS: SupplierFilters = { keyword: '', status: 'all' };

function supplierConfigLabel(supplier: SupplierSummary) {
  return supplier.catalogRead.configured ? (
    <Tag color="blue">目录凭证已配置</Tag>
  ) : (
    <Tag>目录凭证待配置</Tag>
  );
}

/**
 * The registry response is a server-owned integration fact, not a client-side
 * fictitious supplier or an online connectivity claim.
 *
 * The list follows the data-panel layout of the catalogue page (design.md §4E):
 * one white surface, a filter toolbar row on top, and a single table below.
 * There is no create entry because phase one has no supplier-onboarding
 * contract, and no table/card switch because the registry has no cover assets.
 */
export function SuppliersPage() {
  const navigate = useNavigate();
  const suppliers = useSuppliersQuery();
  const [searchParams, setSearchParams] = useSearchParams();

  // Listing state is URL-owned so refresh, back/forward and shared links all
  // reproduce the same view instead of resetting to the unfiltered registry.
  const keyword = parseKeyword(searchParams.get('q'));
  const rawStatus = searchParams.get('status');
  const status: SupplierConfigStatus =
    rawStatus === 'configured' || rawStatus === 'unconfigured' ? rawStatus : 'all';

  // The registry is a small, complete list: the filters narrow the loaded
  // snapshot instead of issuing a second request. An unknown keyword or a
  // status nobody matches is a "no results" empty state, never an error and
  // never an empty registry.
  const allSuppliers = suppliers.data?.suppliers ?? [];
  const normalizedKeyword = keyword.toLowerCase();
  const visibleSuppliers = allSuppliers.filter((supplier) => {
    const matchesKeyword =
      !normalizedKeyword ||
      supplier.name.toLowerCase().includes(normalizedKeyword) ||
      supplier.key.toLowerCase().includes(normalizedKeyword);
    const matchesStatus =
      status === 'all' ||
      (status === 'configured'
        ? supplier.catalogRead.configured
        : !supplier.catalogRead.configured);
    return matchesKeyword && matchesStatus;
  });
  const sourceIsEmpty = allSuppliers.length === 0;

  const updateSearch = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutate(next);
    setSearchParams(next, { replace: true });
  };

  const applyPanelQuery = (next: PanelQuery<SupplierFilters, never>) => {
    const nextKeyword = next.filters.keyword?.trim() ?? '';
    const nextStatus = next.filters.status ?? 'all';
    updateSearch((next) => {
      setOptionalParam(next, 'q', nextKeyword || null);
      setOptionalParam(next, 'status', nextStatus === 'all' ? null : nextStatus);
    });
  };

  const resetFilters = () => {
    updateSearch((next) => {
      next.delete('q');
      next.delete('status');
    });
  };

  const columns: PanelColumn<SupplierSummary, never>[] = [
    {
      title: '供应商',
      key: 'supplier',
      width: 180,
      render: (_, supplier) => (
        <Space orientation="vertical" size={0}>
          <Text strong>{supplier.name}</Text>
          <Text type="secondary">{supplier.key}</Text>
        </Space>
      ),
    },
    {
      title: '目录读取能力',
      key: 'catalogRead',
      width: 110,
      render: (_, supplier) =>
        supplier.catalogRead.supported ? <Tag color="blue">支持</Tag> : <Tag>不支持</Tag>,
    },
    {
      title: '目录凭证',
      key: 'configured',
      width: 130,
      render: (_, supplier) =>
        supplier.catalogRead.configured ? <Tag color="blue">已配置</Tag> : <Tag>未配置</Tag>,
    },
  ];

  const filterFields: PanelFilter<SupplierFilters>[] = [
    {
      key: 'keyword',
      kind: 'text',
      label: '关键词',
      placeholder: '供应商名称或 Provider 标识',
      width: 240,
    },
    {
      key: 'status',
      kind: 'select',
      label: '接入状态',
      width: 160,
      options: [
        { value: 'all', label: '全部状态' },
        { value: 'configured', label: '凭证已配置' },
        { value: 'unconfigured', label: '凭证待配置' },
      ],
    },
  ];

  const emptyText = sourceIsEmpty ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚无已登记供应商" />
  ) : (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的供应商">
      <Button onClick={resetFilters}>清除筛选</Button>
    </Empty>
  );

  return (
    <div className="page">
      <PageHeader
        title="供应商工作台"
        description="按流程完成接入配置、目录验证、供货查询与履约核实。"
      />

      <Space orientation="vertical" size={16} className="page-stack">
        <DataPanel<SupplierSummary, SupplierFilters, never>
          id="suppliers"
          label="供应商列表"
          rowKey={(supplier) => supplier.key}
          query={{ filters: { keyword, status }, page: 1, pageSize: 20 }}
          onQueryChange={applyPanelQuery}
          initialFilters={EMPTY_SUPPLIER_FILTERS}
          filters={filterFields}
          columns={columns}
          data={{
            rows: visibleSuppliers,
            total: visibleSuppliers.length,
            loading: suppliers.isPending || suppliers.isFetching,
            error: suppliers.isError ? suppliers.error : undefined,
          }}
          errorTitle="无法加载供应商档案"
          onRefresh={() => void suppliers.refetch()}
          rowActions={(supplier) => [
            {
              key: 'open',
              label: '进入工作台',
              onClick: () => navigate('/suppliers/' + supplier.key),
            },
          ]}
          rowActionMode="expanded"
          pagination={false}
          emptyText={suppliers.isPending ? null : emptyText}
        />
      </Space>
    </div>
  );
}

export function SupplierDetailPage() {
  const [searchParams] = useSearchParams();
  const [probeRequested, setProbeRequested] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [readToolsOpen, setReadToolsOpen] = useState(false);
  const session = useSessionQuery();
  const supplier = useSupplierQuery('yangmao');

  const catalogRequested = searchParams.get('tab') === 'catalog';
  const catalog = useSupplierProductsQuery({ enabled: probeRequested || catalogRequested });

  const supplierInfo = supplier.data?.supplier;
  const hasReadResult = probeRequested || catalog.isSuccess || catalog.isError;
  const readConfigured = supplierInfo?.catalogRead.configured ?? false;
  const canManageConnection = session.data?.admin.role === 'admin';
  const probeStatus = catalog.isSuccess ? (
    <Tag color="green">本次目录读取成功</Tag>
  ) : catalog.isError ? (
    <Tag color="orange">目录读取失败</Tag>
  ) : probeRequested || catalogRequested ? (
    <Tag>正在读取目录</Tag>
  ) : (
    <Tag>尚未执行目录验证</Tag>
  );

  const catalogWorkbench = (
    <Space orientation="vertical" size={16} className="page-stack">
      {!readConfigured && supplier.isSuccess ? (
        <Alert
          type="warning"
          showIcon
          message="目录读取凭证未配置"
          description="先完成接入配置，再验证目录读取。"
          action={
            <Button size="small" type="primary" onClick={() => setEditorOpen(true)}>
              去接入配置
            </Button>
          }
        />
      ) : catalog.isError ? (
        <Alert
          type="error"
          showIcon
          message="目录读取失败"
          description={catalog.error.message}
          action={
            <Button
              size="small"
              onClick={() => {
                if (!hasReadResult) setProbeRequested(true);
                else void catalog.refetch();
              }}
            >
              重试验证
            </Button>
          }
        />
      ) : !catalog.isSuccess ? (
        <Alert
          type="info"
          showIcon
          message="先验证目录读取"
          description="验证通过后直接在下方查看真实供应商商品列表。"
          action={
            <Space size={8}>
              <Button
                size="small"
                type="primary"
                icon={<RefreshCw size={14} />}
                loading={catalog.isFetching}
                disabled={!readConfigured}
                onClick={() => {
                  if (!hasReadResult) setProbeRequested(true);
                  else void catalog.refetch();
                }}
              >
                验证目录
              </Button>
              {session.data?.admin.role === 'admin' ? (
                <Button size="small" onClick={() => setReadToolsOpen(true)}>
                  打开联调弹窗
                </Button>
              ) : null}
            </Space>
          }
        />
      ) : null}

      <SupplierProductsPanel
        onOpenConnectionStep={() => setEditorOpen(true)}
        onOpenReadTools={() => setReadToolsOpen(true)}
        canManageConnection={canManageConnection}
      />
    </Space>
  );

  return (
    <div className="page">
      {/*
       * 上力 is a child page of 供应商管理, not a peer of it: the breadcrumb is
       * the header line here. It owns both the hierarchy and the page heading
       * (the current crumb carries role=heading), so the page does not repeat
       * "上力" as a separate title below the crumb, and the parent crumb is the
       * single back affordance.
       */}
      <header className="page-header">
        <div className="page-header-main">
          <div className="page-header-title">
            <Breadcrumb
              className="page-breadcrumb"
              aria-label="面包屑"
              separator=">"
              items={[
                { key: 'parent', title: '供应商管理' },
                { key: 'current', title: '上力' },
              ]}
              itemRender={(item) =>
                item.key === 'current' ? (
                  <span role="heading" aria-level={2} className="page-breadcrumb-current">
                    {item.title}
                  </span>
                ) : (
                  <Link to="/suppliers">{item.title}</Link>
                )
              }
            />
            <Space size={8} wrap className="page-header-status">
              <Tag>Provider: yangmao</Tag>
              {supplierInfo ? supplierConfigLabel(supplierInfo) : <Tag>档案加载中</Tag>}
              {probeStatus}
            </Space>
          </div>
          <Paragraph type="secondary" className="page-header-description">
            配置通过后直接看供货商品列表；联调按需在弹窗完成。
          </Paragraph>
        </div>
      </header>

      <Space orientation="vertical" size={16} className="page-stack">
        {supplier.isError ? (
          <Alert
            type="error"
            showIcon
            title="无法读取供应商档案"
            description={supplier.error.message}
            action={<Button size="small" onClick={() => void supplier.refetch()}>重试</Button>}
          />
        ) : null}
        <SupplierConnectionDrawer open={editorOpen} onClose={() => setEditorOpen(false)} />
        <Modal
          open={readToolsOpen}
          title="上力只读联调"
          onCancel={() => setReadToolsOpen(false)}
          footer={null}
          width={920}
          destroyOnHidden
        >
          <SupplierReadTools />
        </Modal>
        {catalogWorkbench}
      </Space>
    </div>
  );
}
