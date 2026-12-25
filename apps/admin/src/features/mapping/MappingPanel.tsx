import {
  Alert,
  Button,
  Descriptions,
  Empty,
  Skeleton,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type {
  DeductionUnit,
  MappingDraftDto,
  MappingOverviewDto,
  MappingProvider,
  MappingVersionDto,
} from '@sanchuang-dev/benefit-contracts';
import { ApiError } from '../../shared/api';
import { formatDateTime } from '../../shared/lib/format-date-time';
import { fulfillmentModeDisplay } from '../../shared/lib/fulfillment-mode';
import { useUiPrefs } from '../../shared/lib/ui-prefs';
import { MappingDraftEditor } from './MappingDraftEditor';
import './MappingPanel.css';
import { useMappingOverviewQuery } from './use-mapping';

const { Text } = Typography;

const PROVIDER_LABELS: Record<MappingProvider, string> = {
  yangmao: 'yangmao（羊毛）',
};

const DEDUCTION_UNIT_LABELS: Record<DeductionUnit, string> = {
  pack: 'pack（礼包 / 次数）',
  amount: 'amount（金额）',
};

function providerLabel(provider: MappingProvider): string {
  return PROVIDER_LABELS[provider];
}

function deductionUnitLabel(unit: DeductionUnit): string {
  return DEDUCTION_UNIT_LABELS[unit];
}

/**
 * Local validation is only a structural fact about the stored draft. It never
 * implies the upstream accepted the product code, so the tag copy and the
 * surrounding notice must keep those two facts separate.
 */
function DraftValidationTag({ draft }: { draft: MappingDraftDto }) {
  if (draft.validatedVersion === null) return <Tag color="gold">待本地校验</Tag>;
  if (draft.validatedVersion === draft.version) {
    return <Tag color="blue">已通过本地校验</Tag>;
  }
  return <Tag color="gold">草稿已修改，需重新校验</Tag>;
}

function loadErrorCopy(error: Error): { title: string; description: string } {
  if (error instanceof ApiError) {
    if (error.code === 'INVALID_RESPONSE') {
      return {
        title: '供应商映射数据不符合共享契约',
        description: '供应商映射响应不符合契约或返回商品不一致。为避免把异常响应当作空状态，本区域不展示任何映射信息。',
      };
    }
    if (error.status === 401) {
      return {
        title: '登录状态已失效',
        description: '请刷新页面并重新登录后再查看供应商映射。',
      };
    }
    if (error.status === 403) {
      return {
        title: '无权查看供应商映射',
        description: '当前身份没有读取该商品供应商映射的权限；服务端仍会独立校验。',
      };
    }
    if (error.status === 404) {
      return {
        title: '内部商品不存在',
        description: '该商品可能已被删除，无法读取供应商映射。',
      };
    }
    return { title: '无法加载供应商映射', description: error.message };
  }

  return { title: '无法加载供应商映射', description: '请求失败，请稍后重试。' };
}

function mappingVersionFields(version: MappingVersionDto) {
  return [
    { key: 'provider', label: '供应商', children: providerLabel(version.provider) },
    {
      key: 'productCode',
      label: '上游商品编码',
      children: <Text code>{version.productCode}</Text>,
    },
    { key: 'mode', label: '履约方式', children: fulfillmentModeDisplay(version.fulfillmentMode) },
    {
      key: 'unit',
      label: '扣减单位',
      children: deductionUnitLabel(version.deductionUnit),
    },
    {
      key: 'source',
      label: '来源草稿版本',
      children: `v${version.sourceDraftVersion}`,
    },
    { key: 'activatedBy', label: '激活者', children: version.activatedBy },
    {
      key: 'activatedAt',
      label: '激活时间',
      children: formatDateTime(version.activatedAt),
    },
  ];
}

function ActiveVersion({ overview, canWrite }: { overview: MappingOverviewDto; canWrite: boolean }) {
  const active = overview.activeVersion;
  if (!active) {
    return (
      <Alert
        type="info"
        showIcon
        title="当前没有生效映射"
        description={
          canWrite
            ? '草稿保存后还需要本地校验与显式激活，才能生成生效版本；请使用下方草稿编辑操作。'
            : '草稿保存后还需要本地校验与显式激活，才能生成生效版本；当前身份只读，请联系管理员操作。'
        }
      />
    );
  }

  return (
    <div className="mapping-block">
      <Space size={8} wrap>
        <Text strong>当前生效版本</Text>
        <Tag color="blue">映射已激活</Tag>
      </Space>
      <Descriptions
        className="mapping-descriptions"
        size="small"
        column={1}
        bordered
        items={[
          { key: 'version', label: '版本', children: `v${active.versionNumber}` },
          ...mappingVersionFields(active),
        ]}
      />
    </div>
  );
}

function CurrentDraft({ draft }: { draft: MappingDraftDto | null }) {
  if (!draft) {
    return (
      <Text type="secondary" className="mapping-note">
        当前没有草稿改动。
      </Text>
    );
  }

  return (
    <div className="mapping-block">
      <Space size={8} wrap>
        <Text strong>当前草稿</Text>
        <Tag>草稿已保存</Tag>
        <DraftValidationTag draft={draft} />
      </Space>
      <Descriptions
        className="mapping-descriptions"
        size="small"
        column={1}
        bordered
        items={[
          { key: 'version', label: '草稿版本', children: `v${draft.version}` },
          { key: 'provider', label: '供应商', children: providerLabel(draft.provider) },
          {
            key: 'productCode',
            label: '上游商品编码',
            children: <Text code>{draft.productCode}</Text>,
          },
          { key: 'mode', label: '履约方式', children: fulfillmentModeDisplay(draft.fulfillmentMode) },
          {
            key: 'unit',
            label: '扣减单位',
            children: deductionUnitLabel(draft.deductionUnit),
          },
          {
            key: 'validated',
            label: '本地校验时间',
            children: draft.validatedAt === null ? '尚未通过本地校验' : formatDateTime(draft.validatedAt),
          },
          { key: 'updatedAt', label: '草稿更新时间', children: formatDateTime(draft.updatedAt) },
        ]}
      />
      <Text type="secondary" className="mapping-note">
        草稿保存与本地校验都不影响当前生效版本；草稿也不会被自动激活。
      </Text>
    </div>
  );
}

function MappingOverview({
  productId,
  overview,
  canWrite,
  onReload,
  onDirtyChange,
}: {
  productId: string;
  overview: MappingOverviewDto;
  canWrite: boolean;
  onReload: () => Promise<MappingOverviewDto | null>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  // Keep the selected sub-tab across drawer reopens and page refreshes; it is a
  // pure UI preference and never a source of server facts.
  const mappingTab = useUiPrefs((state) => state.mappingTab);
  const setMappingTab = useUiPrefs((state) => state.setMappingTab);

  return (
    <>
      <Alert
        className="mapping-upstream-alert"
        type="info"
        showIcon
        title="仅完成本地映射校验"
        description="当前校验范围为本地结构与模式规则；供应商商品能力和订单履约结果按实际接口记录核实。"
      />

      <Tabs
        size="small"
        activeKey={mappingTab}
        onChange={(key) => setMappingTab(key === 'history' ? 'history' : 'current')}
        items={[
          {
            key: 'current',
            label: '当前映射',
            children: (
              <Space orientation="vertical" size={16} className="mapping-tab-body">
                <ActiveVersion overview={overview} canWrite={canWrite} />
                <CurrentDraft draft={overview.draft} />
                {canWrite ? (
                  <MappingDraftEditor
                    productId={productId}
                    overview={overview}
                    onReload={onReload}
                    onDirtyChange={onDirtyChange}
                  />
                ) : null}
              </Space>
            ),
          },
          {
            key: 'history',
            label: `历史版本（${overview.versions.length}）`,
            children: (
              <Space orientation="vertical" size={12} className="mapping-tab-body">
                <Alert
                  type="info"
                  showIcon
                  title="历史版本只读"
                  description={
                    canWrite
                      ? '历史激活版本不可直接修改；如需恢复旧配置，可参考历史内容填写新草稿，完成本地校验后显式激活。'
                      : '历史激活版本不可直接修改；如需恢复旧配置，请联系管理员参考历史内容重新保存草稿、校验并激活。'
                  }
                />
                {overview.versions.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="还没有历史激活版本"
                  />
                ) : (
                  <Space orientation="vertical" size={16} className="mapping-tab-body">
                    {overview.versions.map((version) => (
                      <div key={version.id} className="mapping-block">
                        <Space size={8} wrap>
                          <Text strong>{`v${version.versionNumber}`}</Text>
                          <Tag>只读快照</Tag>
                          <Text type="secondary">{`来源草稿 v${version.sourceDraftVersion}`}</Text>
                        </Space>
                        <Descriptions
                          className="mapping-descriptions"
                          size="small"
                          column={1}
                          bordered
                          items={mappingVersionFields(version)}
                        />
                      </div>
                    ))}
                  </Space>
                )}
              </Space>
            ),
          },
        ]}
      />
    </>
  );
}

const ignoreDirtyChange = () => undefined;

interface MappingPanelProps {
  productId: string;
  /** Only an admin in the editable drawer may see draft/validate/activate controls. */
  canWrite: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * Supplier mapping panel. It always renders server facts from the overview;
 * write controls exist only for an admin in edit mode, and every successful
 * write replaces the cached overview with the API's authoritative response.
 */
export function MappingPanel({
  productId,
  canWrite,
  onDirtyChange = ignoreDirtyChange,
}: MappingPanelProps) {
  const query = useMappingOverviewQuery(productId);
  const reload = async (): Promise<MappingOverviewDto | null> => {
    try {
      const result = await query.refetch();
      // A failed refetch can still carry the previous successful data; never
      // treat that as proof of the latest server state.
      if (result.isError || !result.data) return null;
      return result.data;
    } catch {
      return null;
    }
  };

  if (query.isPending) {
    return <Skeleton active title={{ width: '40%' }} paragraph={{ rows: 5 }} />;
  }

  if (query.isError && !query.data) {
    const copy = loadErrorCopy(query.error);
    return (
      <Alert
        type="error"
        showIcon
        title={copy.title}
        description={copy.description}
        action={
          <Button size="small" loading={query.isFetching} onClick={() => void query.refetch()}>
            重试
          </Button>
        }
      />
    );
  }

  const overview = query.data;
  const isEmpty =
    overview.draft === null && overview.activeVersion === null && overview.versions.length === 0;

  if (isEmpty) {
    return (
      <Space orientation="vertical" size={12} className="mapping-tab-body">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="尚未配置供应商映射"
        >
          <Text type="secondary">
            {canWrite
              ? '保存草稿后还需要本地校验与显式激活，才会生成生效版本；本地校验不代表上游验证。'
              : '该内部商品还没有保存过映射草稿，也没有生效版本；当前身份仅可查看。'}
          </Text>
        </Empty>
        {canWrite ? (
          <MappingDraftEditor
            productId={productId}
            overview={overview}
            onReload={reload}
            onDirtyChange={onDirtyChange}
          />
        ) : null}
      </Space>
    );
  }

  return (
    <MappingOverview
      productId={productId}
      overview={overview}
      canWrite={canWrite}
      onReload={reload}
      onDirtyChange={onDirtyChange}
    />
  );
}
