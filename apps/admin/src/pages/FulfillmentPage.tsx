import {
  Button,
  Empty,
  Popover,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  OPERATIONS_ORDER_PAGE_SIZES,
  ORDER_STATUSES,
  type OperationsOrderListItemDto,
  type OrderStatus,
} from '@sanchuang-dev/benefit-contracts';
import { ApiError } from '../shared/api';
import { formatDateTime } from '../shared/lib/format-date-time';
import { fulfillmentModeLabel } from '../shared/lib/fulfillment-mode';
import { beijingIsoDate, beijingRangeBounds } from '../features/fulfillment/date-range';
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from '../features/fulfillment/labels';
import { OrderDetailDrawer } from '../features/fulfillment/OrderDetailDrawer';
import { useOrdersQuery } from '../features/fulfillment/use-orders';
import { parseKeyword, parsePage, parsePageSize, setOptionalParam } from '../shared/lib/url-state';
import { PageHeader } from '../components/PageHeader';
import {
  DataPanel,
  type DateRangeValue,
  type PanelColumn,
  type PanelFilter,
  type PanelQuery,
} from '../shared/components/DataPanel';
import './FulfillmentPage.css';

const { Text } = Typography;

type StatusFilter = OrderStatus | 'all';

interface AppliedFilters {
  businessSource: string;
  businessOrderNo: string;
  status: StatusFilter;
  createdRange: DateRangeValue;
}

const EMPTY_FILTERS: AppliedFilters = {
  businessSource: '',
  businessOrderNo: '',
  status: 'all',
  createdRange: {},
};

/**
 * The cockpit deep-links here with a single platform status. Only a known
 * status value is honoured; anything else falls back to the unfiltered list
 * instead of a filter the operator cannot see.
 */
function readStatusParam(raw: string | null): StatusFilter {
  return raw !== null && (ORDER_STATUSES as readonly string[]).includes(raw)
    ? (raw as OrderStatus)
    : 'all';
}

function readEpochParam(raw: string | null): number | null {
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** URL epoch bounds are converted back to the Beijing calendar days the filter edits. */
function filtersFromSearch(searchParams: URLSearchParams): AppliedFilters {
  const from = readEpochParam(searchParams.get('from'));
  const to = readEpochParam(searchParams.get('to'));
  return {
    businessSource: parseKeyword(searchParams.get('businessSource')),
    businessOrderNo: parseKeyword(searchParams.get('businessOrderNo')),
    status: readStatusParam(searchParams.get('status')),
    createdRange: {
      ...(from === null ? {} : { start: beijingIsoDate(from) }),
      ...(to === null ? {} : { end: beijingIsoDate(to) }),
    },
  };
}

function statusTag(status: OrderStatus) {
  const tag = <Tag color={ORDER_STATUS_COLORS[status]}>{ORDER_STATUS_LABELS[status]}</Tag>;
  if (status === 'pending') {
    return <Tooltip title="平台本地待处理，不代表供应商已受理或权益已到账">{tag}</Tooltip>;
  }
  if (status === 'unknown') {
    return <Tooltip title="上游结果尚未核实，不能判定为成功或失败">{tag}</Tooltip>;
  }
  return tag;
}

function statusGuidance(status: StatusFilter): { title: string; description: string } {
  switch (status) {
    case 'unknown':
      return {
        title: '结果未知：只查原单，不重复发放',
        description: '打开订单详情核实同一供应商请求号；禁止换单号或重新派发。',
      };
    case 'pending':
      return {
        title: '待处理：确认是否已发起履约',
        description: '本地待处理不代表供应商已受理。先核对冻结映射和履约记录。',
      };
    case 'processing':
      return {
        title: '处理中：继续核实，不重复提交',
        description: '等待供应商终态或使用原幂等请求号查原单。',
      };
    case 'partially_completed':
      return {
        title: '部分完成：核对成功项后再决定补发',
        description: '确认部分失败证据，并沿用原 requestId 完成受控补发。',
      };
    case 'failed':
      return {
        title: '失败：核对拒绝原因，不自动重发',
        description: '明确拒绝需人工核实；历史订单仍保留在平台。',
      };
    case 'awaiting_claim':
      return {
        title: '待用户领取：不要重复下单',
        description: '供应商订单已受理或券已签发时，以原请求号恢复领取信息，不代表已领取到账。',
      };
    case 'completed':
      return {
        title: '已完成：核对履约事实',
        description: '已完成必须以平台冻结映射和供应商核实记录为依据。',
      };
    default:
      return {
        title: '订单记录说明',
        description: '列表用于查询与核实；真实下单、补发、派发属于高风险履约动作，只在订单详情的管理员受控区开放。',
      };
  }
}

function listErrorCopy(error: Error): { type: 'error' | 'warning'; title: string; description: string } {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        type: 'error',
        title: '登录状态已失效',
        description: '请刷新页面并重新登录后再加载订单记录。',
      };
    }
    return {
      type: 'error',
      title: '平台订单加载失败',
      description: error.message,
    };
  }
  return {
    type: 'error',
    title: '平台订单加载失败',
    description: '请求失败，请稍后重试。',
  };
}

/**
 * Platform-local order operations view (BHB-013-B1).
 *
 * The list is entirely server-paged and server-filtered across every business
 * source. It shows only what SQLite actually stored: the platform status, the
 * frozen fulfillment mode, and the current internal product name. It never
 * implies that a `pending` intent reached, was accepted by, or was paid out by
 * any supplier.
 */
export function FulfillmentPage() {
  // The overview page deep-links into one status bucket. The URL is only an
  // entry hint: applying the form still owns the applied filters afterwards.
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<AppliedFilters>(() =>
    filtersFromSearch(searchParams),
  );
  const [page, setPage] = useState(() => parsePage(searchParams.get('page')));
  const [pageSize, setPageSize] = useState(() => parsePageSize(searchParams.get('pageSize')));
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const writeListState = (
    nextFilters: AppliedFilters,
    nextPage: number,
    nextPageSize: number,
  ) => {
    const { start, end } = beijingRangeBounds(nextFilters.createdRange);
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      setOptionalParam(next, 'businessSource', nextFilters.businessSource || null);
      setOptionalParam(next, 'businessOrderNo', nextFilters.businessOrderNo || null);
      setOptionalParam(next, 'status', nextFilters.status === 'all' ? null : nextFilters.status);
      setOptionalParam(next, 'from', start === null ? null : String(start));
      setOptionalParam(next, 'to', end === null ? null : String(end));
      setOptionalParam(next, 'page', nextPage > 1 ? String(nextPage) : null);
      setOptionalParam(next, 'pageSize', nextPageSize !== 20 ? String(nextPageSize) : null);
      return next;
    }, { replace: true });
  };

  const createdBounds = beijingRangeBounds(filters.createdRange);
  const listQuery = useOrdersQuery({
    page,
    pageSize,
    businessSource: filters.businessSource || undefined,
    businessOrderNo: filters.businessOrderNo || undefined,
    status: filters.status === 'all' ? undefined : filters.status,
    createdFrom: createdBounds.start ?? undefined,
    createdTo: createdBounds.end ?? undefined,
  });

  const orders = listQuery.data?.orders ?? [];
  const total = listQuery.data?.total ?? 0;
  const hasFilters =
    filters.businessSource !== '' ||
    filters.businessOrderNo !== '' ||
    filters.status !== 'all' ||
    Boolean(filters.createdRange.start) ||
    Boolean(filters.createdRange.end);

  const applyPanelQuery = (next: PanelQuery<AppliedFilters, never>) => {
    const nextFilters: AppliedFilters = {
      businessSource: next.filters.businessSource?.trim().toLowerCase() ?? '',
      businessOrderNo: next.filters.businessOrderNo?.trim() ?? '',
      status: next.filters.status ?? 'all',
      createdRange: next.filters.createdRange ?? {},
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

  const columns: PanelColumn<OperationsOrderListItemDto, never>[] = [
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 196,
      render: (createdAt: number) => <Text type="secondary">{formatDateTime(createdAt)}</Text>,
    },
    {
      title: '业务来源',
      dataIndex: 'businessSource',
      key: 'businessSource',
      width: 108,
      render: (businessSource: string) => <Tag>{businessSource}</Tag>,
    },
    {
      title: '业务订单号',
      dataIndex: 'businessOrderNo',
      key: 'businessOrderNo',
      width: 190,
      ellipsis: true,
      render: (businessOrderNo: string) => <Text code>{businessOrderNo}</Text>,
    },
    {
      title: (
        <Tooltip title="内部商品当前名称，不是下单时的历史快照">
          <span>当前商品</span>
        </Tooltip>
      ),
      dataIndex: 'productName',
      key: 'productName',
      width: 198,
      render: (productName: string, order) => (
        <Space orientation="vertical" size={0}>
          <Text ellipsis={{ tooltip: productName }}>{productName}</Text>
          <Tooltip title={order.productId}>
            <Text type="secondary">{`ID ${order.productId.slice(0, 8)}…`}</Text>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: '平台状态',
      dataIndex: 'status',
      key: 'status',
      width: 128,
      render: (status: OrderStatus) => statusTag(status),
    },
    {
      title: (
        <Tooltip title="订单创建时冻结的履约模式；历史订单无冻结映射时供应商归属未知">
          <span>履约方式</span>
        </Tooltip>
      ),
      dataIndex: 'fulfillmentMode',
      key: 'fulfillmentMode',
      width: 138,
      render: (mode: OperationsOrderListItemDto['fulfillmentMode'], order) => (
        <Space size={6} wrap={false}>
          <Tag>{mode ? fulfillmentModeLabel(mode) : '未设置'}</Tag>
          {order.mappingVersionId === null ? (
            <Text type="secondary">无冻结映射</Text>
          ) : null}
        </Space>
      ),
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      width: 64,
      render: (version: number) => <Text type="secondary">{`v${version}`}</Text>,
    },
  ];

  const filterFields: PanelFilter<AppliedFilters>[] = [
    {
      key: 'businessSource',
      kind: 'text',
      label: '业务来源',
      placeholder: '精确来源，如 local-life',
      width: 190,
    },
    {
      key: 'businessOrderNo',
      kind: 'text',
      label: '业务订单号',
      placeholder: '精确单号',
      width: 200,
    },
    {
      key: 'status',
      kind: 'status',
      label: '平台状态',
      width: 168,
      options: [
        { value: 'all', label: '全部状态' },
        ...ORDER_STATUSES.map((status) => ({
          value: status,
          label: ORDER_STATUS_LABELS[status],
        })),
      ],
    },
    {
      key: 'createdRange',
      kind: 'dateRange',
      label: '创建时间（北京时间）',
    },
  ];

  const emptyText = hasFilters ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合条件的订单">
      <Button onClick={resetFilters}>清除筛选</Button>
    </Empty>
  ) : (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description="平台还没有订单。下游业务系统通过订单受理接口创建后，会在这里以「待处理」出现。"
    />
  );

  const errorCopy = listQuery.isError ? listErrorCopy(listQuery.error) : null;
  const guidance = statusGuidance(filters.status);

  return (
    <div className="page">
      <PageHeader
        className="fulfillment-header"
        title="订单与履约"
        description="先查看订单与核实状态，再由管理员在受控流程执行真实履约写操作。"
        extra={
          <>
            <Popover
              placement="bottomLeft"
              trigger="hover"
              overlayClassName="fulfillment-guidance-popover"
              content={
                <Space orientation="vertical" size={4}>
                  <Text strong>{guidance.title}</Text>
                  <Text>{guidance.description}</Text>
                </Space>
              }
            >
              <Button
                type="text"
                shape="circle"
                size="small"
                icon={<CircleHelp size={16} />}
                aria-label="订单记录说明"
              />
            </Popover>
            <Tag color="orange">查看与履约分离</Tag>
          </>
        }
      />

      <Space orientation="vertical" size={12} className="page-stack">
        <DataPanel<OperationsOrderListItemDto, AppliedFilters, never>
          id="fulfillment-orders"
          label="平台订单列表"
          rowKey={(order) => order.id}
          query={{ filters, page, pageSize }}
          onQueryChange={applyPanelQuery}
          initialFilters={EMPTY_FILTERS}
          data={{
            rows: orders,
            total,
            loading: listQuery.isPending || listQuery.isFetching,
            error: errorCopy ? new Error(errorCopy.description) : undefined,
          }}
          errorTitle={errorCopy?.title}
          filters={filterFields}
          columns={columns}
          inlineFilterLimit={4}
          onRefresh={() => void listQuery.refetch()}
          pageSizeOptions={[...OPERATIONS_ORDER_PAGE_SIZES]}
          rowActions={(order) => [
            {
              key: 'view',
              label: '查看',
              onClick: () => setSelectedOrderId(order.id),
            },
          ]}
          rowActionMode="expanded"
          emptyText={listQuery.isPending ? null : emptyText}
        />
      </Space>

      <OrderDetailDrawer orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
    </div>
  );
}
