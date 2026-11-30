import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useEffect, useMemo, useState } from "react";

import { AboutModal } from "@/components/settings/AboutModal";
import { BackgroundSettings } from "@/components/settings/BackgroundSettings";
import { CategoryEditorModal } from "@/components/settings/CategoryEditorModal";
import { DeleteAllModal } from "@/components/settings/DeleteAllModal";
import { ExclusionModal } from "@/components/settings/ExclusionModal";
import { UncategorizedApps } from "@/components/settings/UncategorizedApps";
import { UpdateSettings } from "@/components/settings/UpdateSettings";
import {
  AddRow,
  IconButton,
  ModePill,
  Pill,
  SettingGroup,
  SettingRow,
  Tag,
} from "@/components/settings/primitives";
import { AppIcon } from "@/components/ui/AppIcon";
import { GrantedPill } from "@/components/ui/GrantedPill";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePermissions } from "@/hooks/usePermissions";
import { useSettingsData } from "@/hooks/useSettingsData";
import { categoryColorVar } from "@/lib/categories";
import {
  deleteExclusion,
  exportEventsCsv,
  getDatabasePath,
  requestAccessibility,
  requestAutomation,
  setRetentionDays,
  type Category,
  type Rule,
} from "@/lib/tauri";
import { THEMES, THEME_LABELS, useTheme, type Theme } from "@/providers/ThemeProvider";

// Canonical display order — must include every canonical slug (incl. `personal` from D47) or that
// category sorts out of place. Mirrors CANONICAL_CATEGORIES in lib/categories.ts.
const CANON_ORDER = ["deep", "research", "comms", "breaks", "personal"];

const RETENTION: ReadonlyArray<readonly [string, string]> = [
  ["30", "30 天"],
  ["90", "90 天"],
  ["365", "1 year"],
  ["0", "永久"],
];

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "操作失败。";
}

export function SettingsView() {
  const { data, loading, error, refresh } = useSettingsData();
  const { theme, setTheme } = useTheme();
  const { permissions, refetch: refetchPermissions } = usePermissions();

  const [editing, setEditing] = useState<{
    category: Category | null;
    /** A process name to pre-add when opening "New category…" from the Uncategorized list. */
    seedApp?: string;
  } | null>(null);
  const [exclusionOpen, setExclusionOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Auto-dismiss the action notice.
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  const categories = useMemo(() => {
    const list = data?.categories ?? [];
    return [...list].sort((a, b) => {
      const ai = a.slug ? CANON_ORDER.indexOf(a.slug) : 99;
      const bi = b.slug ? CANON_ORDER.indexOf(b.slug) : 99;
      return ai !== bi ? ai - bi : a.name.localeCompare(b.name);
    });
  }, [data?.categories]);

  if (loading && !data) return <SettingsSkeleton />;
  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 border-2 border-dashed border-edge px-6 py-20 text-center">
        <p className="text-sm font-medium text-muted">{error}</p>
        <Pill onClick={() => void refresh()}>重试</Pill>
      </div>
    );
  }
  if (!data) return null;

  const { rules, exclusions, uncategorized, settings } = data;

  const currentRetention = settings["data_retention_days"] ?? "0";
  const retentionOptions = RETENTION.some(([v]) => v === currentRetention)
    ? RETENTION.map(([value, label]) => ({ value, label }))
    : [
        ...RETENTION.map(([value, label]) => ({ value, label })),
        { value: currentRetention, label: `${currentRetention} days` },
      ];

  const onRetention = async (value: string) => {
    try {
      const removed = await setRetentionDays(Number(value));
      await refresh();
      setNotice(
        removed > 0
          ? `Removed ${removed} entr${removed === 1 ? "y" : "ies"} past the new window.`
          : "已更新保留期限。",
      );
    } catch (e) {
      setNotice(errMsg(e));
    }
  };

  const revealDb = async () => {
    try {
      await revealItemInDir(await getDatabasePath());
    } catch (e) {
      setNotice(errMsg(e));
    }
  };

  const exportCsv = async () => {
    try {
      const path = await exportEventsCsv();
      setNotice(`Exported to ${path.split("/").pop() ?? path}.`);
      await revealItemInDir(path);
    } catch (e) {
      setNotice(errMsg(e));
    }
  };

  const removeExclusion = async (id: number) => {
    try {
      await deleteExclusion(id);
      await refresh();
    } catch (e) {
      setNotice(errMsg(e));
    }
  };

  return (
    <div>
      <p
        aria-live="polite"
        className="mb-3 min-h-[18px] text-[11px] font-semibold uppercase tracking-[0.08em] text-c-deep"
      >
        {notice}
      </p>

      {/* Uncategorized apps — surface what needs sorting first (the day-one path) */}
      <SettingGroup
        title={`未分类应用${uncategorized.length ? ` · ${uncategorized.length}` : ""}`}
      >
        <UncategorizedApps
          apps={uncategorized}
          categories={categories}
          onAssigned={refresh}
          onNewCategory={(appName) => setEditing({ category: null, seedApp: appName })}
          onError={(m) => setNotice(m)}
        />
      </SettingGroup>

      {/* Categories & rules */}
      <SettingGroup title="分类与规则">
        {categories.map((ctx) => (
          <CategoryRow
            key={ctx.id}
            ctx={ctx}
            rules={rules}
            onEdit={() => setEditing({ category: ctx })}
          />
        ))}
        <AddRow
          label="＋ 添加分类"
          onAdd={() => setEditing({ category: null })}
          hint="规则会自动给活动分类。修改后，历史记录也会重新分类。"
        />
      </SettingGroup>

      {/* Privacy & exclusions */}
      <SettingGroup title="隐私与排除规则">
        {exclusions.map((ex) => (
          <div key={ex.id} className="flex items-center gap-3 px-4 py-[13px]">
            <Tag>{ex.match_type}</Tag>
            <span className="flex-1 text-sm font-semibold">
              {ex.pattern}
              {ex.mode === "private" && (
                <span className="ml-1.5 text-xs font-medium text-muted">· 标题已隐藏</span>
              )}
            </span>
            <ModePill mode={ex.mode} />
            <IconButton aria-label={`Remove ${ex.pattern}`} onClick={() => void removeExclusion(ex.id)}>
              ×
            </IconButton>
          </div>
        ))}
        <div className="flex items-center gap-3 px-4 py-[13px]">
          <Tag>系统</Tag>
          <span className="flex-1 text-sm font-semibold">
            无痕或隐私窗口
            <span className="ml-1.5 text-xs font-medium text-muted">· 不保存标题或网址</span>
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
            🔒 始终启用
          </span>
        </div>
        <AddRow
          label="＋ 添加排除规则"
          onAdd={() => setExclusionOpen(true)}
          hint="「排除」会跳过记录。「设为隐私」只统计时长。"
        />
      </SettingGroup>

      {/* Permissions — re-grantable anytime (onboarding can be skipped) */}
      <SettingGroup title="权限">
        <SettingRow
          label="辅助功能"
          description="允许读取当前窗口标题，以识别正在处理的事项。未授权时只记录应用。"
        >
          {permissions?.accessibility ? (
            <GrantedPill />
          ) : (
            <Pill onClick={() => void requestAccessibility().then(refetchPermissions).catch(() => undefined)}>
              授权
            </Pill>
          )}
        </SettingRow>
        <SettingRow
          label="自动化"
          description="授权后可读取受支持浏览器中的普通网页地址。隐私窗口会跳过。Safari 和 Firefox 只统计时长。"
        >
          {permissions?.automation === "granted" ? (
            <GrantedPill />
          ) : (
            <Pill onClick={() => void requestAutomation().then(refetchPermissions).catch(() => undefined)}>
              授权
            </Pill>
          )}
        </SettingRow>
      </SettingGroup>

      {/* Appearance */}
      <SettingGroup title="外观">
        <SettingRow
          label="主题"
          description="可选择浅色、暖暗色或纯黑主题。"
        >
          <SegmentedControl
            aria-label="主题"
            value={theme}
            onChange={(v) => setTheme(v as Theme)}
            options={THEMES.map((t) => ({ value: t, label: THEME_LABELS[t] }))}
          />
        </SettingRow>
      </SettingGroup>

      {/* Your data */}
      <SettingGroup title="你的数据">
        <SettingRow
          label="数据存放位置"
          description="数据保存在这台 Mac 上的一个文件中。"
        >
          <Pill onClick={() => void revealDb()}>在访达中显示</Pill>
        </SettingRow>
        <SettingRow
          label="记录保留期限"
          description="超过所选期限的记录会自动删除。"
        >
          <Select
            aria-label="记录保留期限"
            value={currentRetention}
            onChange={(v) => void onRetention(v)}
            options={retentionOptions}
          />
        </SettingRow>
        <SettingRow label="导出" description="将活动记录导出为 CSV。">
          <Pill onClick={() => void exportCsv()}>导出 CSV</Pill>
        </SettingRow>
        <SettingRow
          label="删除全部记录"
          danger
          description="永久删除所有已记录的活动。"
        >
          <Pill danger onClick={() => setDeleteOpen(true)}>
            删除
          </Pill>
        </SettingRow>
      </SettingGroup>

      {/* Background — start at login, opt-in (D68) */}
      <BackgroundSettings />

      {/* Software update — opt-in (D67) */}
      <UpdateSettings />

      {/* About */}
      <SettingGroup title="关于">
        <SettingRow label="关于 UsageOS" description="版本信息、相关链接与隐私说明。">
          <Pill onClick={() => setAboutOpen(true)}>关于</Pill>
        </SettingRow>
      </SettingGroup>

      <CategoryEditorModal
        open={editing !== null}
        category={editing?.category ?? null}
        seedApp={editing?.seedApp ?? null}
        rules={rules}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <ExclusionModal
        open={exclusionOpen}
        onClose={() => setExclusionOpen(false)}
        onSaved={refresh}
      />
      <DeleteAllModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={async () => {
          await refresh();
          setNotice("已删除所有活动记录。");
        }}
      />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

function CategoryRow({
  ctx,
  rules,
  onEdit,
}: {
  ctx: Category;
  rules: Rule[];
  onEdit: () => void;
}) {
  const swatch = ctx.slug ? categoryColorVar(ctx.slug) : ctx.color;
  const ctxRules = rules.filter((r) => r.category_id === ctx.id);
  return (
    <div className="flex flex-wrap items-start gap-x-[13px] gap-y-2 px-4 py-[13px]">
      <span
        className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 border border-edge"
        style={{ background: swatch }}
      />
      <span className="w-[120px] flex-shrink-0 break-words text-sm font-semibold uppercase leading-tight tracking-[0.02em]">
        {ctx.name}
      </span>
      <span className="flex min-w-[160px] flex-1 flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        {ctxRules.length === 0 ? (
          <span className="italic">尚无规则</span>
        ) : (
          ctxRules.map((r) => {
            const isTitle = r.match_field === "title";
            return (
              <span
                key={r.id}
                className="inline-flex items-center gap-1.5 border border-rule bg-surface px-[7px] py-0.5 font-sans font-semibold text-fg"
              >
                {!isTitle && <AppIcon name={r.pattern} size={14} />}
                {isTitle ? `title: ${r.pattern}` : r.pattern}
              </span>
            );
          })
        )}
      </span>
      <IconButton className="ml-auto" aria-label={`编辑 ${ctx.name}`} onClick={onEdit}>
        ✎
      </IconButton>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-[18px]">
      {[0, 1, 2].map((i) => (
        <div key={i} className="border-[3px] border-edge">
          <Skeleton className="h-9 w-full" />
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
