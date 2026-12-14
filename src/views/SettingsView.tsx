import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useEffect, useMemo, useState } from "react";

import { AboutModal } from "@/components/settings/AboutModal";
import { AgentProjectsSettings } from "@/components/settings/AgentProjectsSettings";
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
import { strings } from "@/locales";
import { THEMES, THEME_LABELS, useTheme, type Theme } from "@/providers/ThemeProvider";

const t = strings.settings;

// Canonical display order — must include every canonical slug (incl. `personal` from D47) or that
// category sorts out of place. Mirrors CANONICAL_CATEGORIES in lib/categories.ts.
const CANON_ORDER = ["deep", "research", "comms", "breaks", "personal"];

const RETENTION: ReadonlyArray<readonly [string, string]> = [
  ["30", t.data.days("30")],
  ["90", t.data.days("90")],
  ["365", t.data.oneYear],
  ["0", t.data.forever],
];

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : t.genericError;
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
        <Pill onClick={() => void refresh()}>{t.retry}</Pill>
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
        { value: currentRetention, label: t.data.days(currentRetention) },
      ];

  const onRetention = async (value: string) => {
    try {
      const removed = await setRetentionDays(Number(value));
      await refresh();
      setNotice(removed > 0 ? t.data.retentionRemoved(removed) : t.data.retentionUpdated);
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
      setNotice(t.data.exported(path.split("/").pop() ?? path));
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
      <SettingGroup title={t.uncategorized.title(uncategorized.length)}>
        <UncategorizedApps
          apps={uncategorized}
          categories={categories}
          onAssigned={refresh}
          onNewCategory={(appName) => setEditing({ category: null, seedApp: appName })}
          onError={(m) => setNotice(m)}
        />
      </SettingGroup>

      {/* Categories & rules */}
      <SettingGroup title={t.categories.title}>
        {categories.map((ctx) => (
          <CategoryRow
            key={ctx.id}
            ctx={ctx}
            rules={rules}
            onEdit={() => setEditing({ category: ctx })}
          />
        ))}
        <AddRow
          label={t.categories.addRow}
          onAdd={() => setEditing({ category: null })}
          hint={t.categories.hint}
        />
      </SettingGroup>

      <AgentProjectsSettings />

      {/* Privacy & exclusions */}
      <SettingGroup title={t.exclusions.title}>
        {exclusions.map((ex) => (
          <div key={ex.id} className="flex items-center gap-3 px-4 py-[13px]">
            <Tag>{ex.match_type}</Tag>
            <span className="flex-1 text-sm font-semibold">
              {ex.pattern}
              {ex.mode === "private" && (
                <span className="ml-1.5 text-xs font-medium text-muted">{t.exclusions.titleHidden}</span>
              )}
            </span>
            <ModePill mode={ex.mode} />
            <IconButton aria-label={t.remove(ex.pattern)} onClick={() => void removeExclusion(ex.id)}>
              ×
            </IconButton>
          </div>
        ))}
        <div className="flex items-center gap-3 px-4 py-[13px]">
          <Tag>{t.exclusions.system}</Tag>
          <span className="flex-1 text-sm font-semibold">
            {t.exclusions.privateWindows}
            <span className="ml-1.5 text-xs font-medium text-muted">{t.exclusions.privateWindowsNote}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
            {t.exclusions.alwaysOn}
          </span>
        </div>
        <AddRow
          label={t.exclusions.addRow}
          onAdd={() => setExclusionOpen(true)}
          hint={t.exclusions.hint}
        />
      </SettingGroup>

      {/* Permissions — re-grantable anytime (onboarding can be skipped) */}
      <SettingGroup title={t.permissions.title}>
        <SettingRow
          label={t.permissions.accessibility}
          description={t.permissions.accessibilityDescription}
        >
          {permissions?.accessibility ? (
            <GrantedPill />
          ) : (
            <Pill onClick={() => void requestAccessibility().then(refetchPermissions).catch(() => undefined)}>
              {t.permissions.grant}
            </Pill>
          )}
        </SettingRow>
        <SettingRow
          label={t.permissions.automation}
          description={t.permissions.automationDescription}
        >
          {permissions?.automation === "granted" ? (
            <GrantedPill />
          ) : (
            <Pill onClick={() => void requestAutomation().then(refetchPermissions).catch(() => undefined)}>
              {t.permissions.grant}
            </Pill>
          )}
        </SettingRow>
      </SettingGroup>

      {/* Appearance */}
      <SettingGroup title={t.appearance.title}>
        <SettingRow
          label={t.appearance.theme}
          description={t.appearance.themeDescription}
        >
          <SegmentedControl
            aria-label={t.appearance.theme}
            value={theme}
            onChange={(v) => setTheme(v as Theme)}
            options={THEMES.map((t) => ({ value: t, label: THEME_LABELS[t] }))}
          />
        </SettingRow>
      </SettingGroup>

      {/* Your data */}
      <SettingGroup title={t.data.title}>
        <SettingRow
          label={t.data.location}
          description={t.data.locationDescription}
        >
          <Pill onClick={() => void revealDb()}>{t.data.showInFinder}</Pill>
        </SettingRow>
        <SettingRow
          label={t.data.retention}
          description={t.data.retentionDescription}
        >
          <Select
            aria-label={t.data.retention}
            value={currentRetention}
            onChange={(v) => void onRetention(v)}
            options={retentionOptions}
          />
        </SettingRow>
        <SettingRow label={t.data.export} description={t.data.exportDescription}>
          <Pill onClick={() => void exportCsv()}>{t.data.exportCsv}</Pill>
        </SettingRow>
        <SettingRow
          label={t.deleteAll.title}
          danger
          description={t.data.deleteDescription}
        >
          <Pill danger onClick={() => setDeleteOpen(true)}>
            {t.data.delete}
          </Pill>
        </SettingRow>
      </SettingGroup>

      {/* Background — start at login, opt-in (D68) */}
      <BackgroundSettings />

      {/* Software update — opt-in (D67) */}
      <UpdateSettings />

      {/* About */}
      <SettingGroup title={t.about.title}>
        <SettingRow label={t.about.rowLabel} description={t.about.rowDescription}>
          <Pill onClick={() => setAboutOpen(true)}>{t.about.title}</Pill>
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
          setNotice(t.deleteAll.deleted);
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
          <span className="italic">{t.categories.noRules}</span>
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
      <IconButton className="ml-auto" aria-label={t.categories.edit(ctx.name)} onClick={onEdit}>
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
