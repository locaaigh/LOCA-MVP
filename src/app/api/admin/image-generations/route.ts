import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import type { ContentItem } from "@/lib/types";
import type { GenerationMeta } from "@/lib/ai/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 404 (no 403) para no-admins: no confirmamos que la ruta existe.
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/**
 * Corridas de generación de imágenes, para el backoffice.
 *
 * No existe un id de corrida: las piezas de un negocio se agrupan por cercanía
 * temporal de `generation.createdAt` (un hueco mayor a RUN_GAP_MS abre otra
 * corrida). Las corridas se ordenan por la más reciente, de cualquier negocio.
 *
 *   GET                      → { runs: RunSummary[] }   (piezas resumidas, sin prompt)
 *   GET ?id=<contentId>      → { piece: PieceDetail }   (generación completa + copy)
 *   GET ?run=<runKey>        → { run, pieces: PieceDetail[] }  (export completo)
 *
 * Lee con el cliente admin (service role).
 */

const RUN_GAP_MS = 30 * 60 * 1000;
const MAX_ROWS = 600;

type Row = {
  id: string;
  business_id: string;
  user_id: string;
  data: Record<string, unknown>;
  image_url: string | null;
  image_status: string | null;
  image_error: string | null;
  generation: GenerationMeta | null;
  updated_at: string;
};

export interface PieceSummary {
  id: string;
  businessId: string;
  title: string;
  channel: string;
  format: string;
  aspect: string;
  imageUrl: string | null;
  imageStatus: string | null;
  imageError: string | null;
  useCase: string;
  family: string;
  variant?: string;
  purpose?: string;
  model: string;
  provider: string;
  attempts: number;
  attemptOutcomes: string[];
  overlayExpected: boolean;
  overlayApplied: boolean;
  /** Por qué llevó (o no) texto: regla + motivo (política de texto). */
  textRule: string | null;
  textReason: string | null;
  headlineSource: string | null;
  qaPassed: boolean | null;
  qaIssues: number;
  isMock: boolean;
  costUsd: number;
  warnings: number;
  createdAt: string;
}

export interface PieceDetail extends PieceSummary {
  copy: { hook: string; caption: string; cta: string; hashtags: string[]; visualConcept: string; designTextOverlay: string };
  overlay: ContentItem["overlay"] | null;
  generation: GenerationMeta;
}

export interface RunSummary {
  key: string;
  businessId: string;
  businessName: string;
  startedAt: string;
  endedAt: string;
  count: number;
  models: Record<string, number>;
  overlayExpected: number;
  overlayApplied: number;
  qaFailed: number;
  mock: number;
  errors: number;
  costUsd: number;
  pieces: PieceSummary[];
}

function summarize(row: Row): PieceSummary | null {
  const g = row.generation;
  if (!g) return null;
  const d = row.data as unknown as ContentItem;
  const imageUrl = d.imageUrl || row.image_url || null;
  return {
    id: row.id,
    businessId: row.business_id,
    title: d.title || "",
    channel: d.channel || "",
    format: d.format || "",
    aspect: g.aspect,
    imageUrl,
    imageStatus: row.image_status || d.imageStatus || null,
    imageError: row.image_error || d.imageError || null,
    useCase: g.useCase,
    family: g.family,
    variant: g.variant,
    purpose: g.purpose ?? d.purpose,
    model: g.model,
    provider: g.provider,
    attempts: g.attempts?.length ?? 0,
    attemptOutcomes: (g.attempts ?? []).map((a) => a.outcome),
    overlayExpected: !!d.overlay,
    overlayApplied: !!g.overlayApplied,
    textRule: (g.textDecision ?? d.textDecision)?.rule ?? null,
    textReason: (g.textDecision ?? d.textDecision)?.reason ?? null,
    headlineSource: (g.textDecision ?? d.textDecision)?.headlineSource ?? null,
    qaPassed: g.qa ? !!g.qa.passed : null,
    qaIssues: g.qa?.issues?.length ?? 0,
    isMock: !!g.isMock,
    costUsd: Number(g.costUsd) || 0,
    warnings: g.warnings?.length ?? 0,
    createdAt: g.createdAt || row.updated_at,
  };
}

function detail(row: Row): PieceDetail | null {
  const s = summarize(row);
  if (!s || !row.generation) return null;
  const d = row.data as unknown as ContentItem;
  return {
    ...s,
    copy: {
      hook: d.hook || "",
      caption: d.caption || "",
      cta: d.cta || "",
      hashtags: d.hashtags || [],
      visualConcept: d.visualConcept || "",
      designTextOverlay: d.designTextOverlay || "",
    },
    overlay: d.overlay ?? null,
    generation: row.generation,
  };
}

/** Agrupa por negocio y cercanía temporal; devuelve corridas ordenadas por la más reciente. */
function clusterRuns(pieces: PieceSummary[], names: Map<string, string>): RunSummary[] {
  const byBusiness = new Map<string, PieceSummary[]>();
  for (const p of pieces) {
    const list = byBusiness.get(p.businessId) ?? [];
    list.push(p);
    byBusiness.set(p.businessId, list);
  }
  const runs: RunSummary[] = [];
  for (const [businessId, list] of byBusiness) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let current: PieceSummary[] = [];
    const flush = () => {
      if (!current.length) return;
      const startedAt = current[0].createdAt;
      const endedAt = current[current.length - 1].createdAt;
      const models: Record<string, number> = {};
      for (const p of current) models[p.model] = (models[p.model] ?? 0) + 1;
      runs.push({
        key: `${businessId}|${startedAt}|${endedAt}`,
        businessId,
        businessName: names.get(businessId) || businessId,
        startedAt,
        endedAt,
        count: current.length,
        models,
        overlayExpected: current.filter((p) => p.overlayExpected).length,
        overlayApplied: current.filter((p) => p.overlayApplied).length,
        qaFailed: current.filter((p) => p.qaPassed === false).length,
        mock: current.filter((p) => p.isMock).length,
        errors: current.filter((p) => p.imageStatus === "error").length,
        costUsd: current.reduce((acc, p) => acc + p.costUsd, 0),
        // Dentro de la corrida, la última generada primero.
        pieces: [...current].reverse(),
      });
      current = [];
    };
    for (const p of list) {
      const prev = current[current.length - 1];
      if (prev && Date.parse(p.createdAt) - Date.parse(prev.createdAt) > RUN_GAP_MS) flush();
      current.push(p);
    }
    flush();
  }
  runs.sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  return runs;
}

async function businessNames(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (!ids.length) return names;
  const { data } = await getSupabaseAdmin().from("businesses").select("id, data").in("id", ids);
  for (const b of (data ?? []) as { id: string; data: { name?: string } }[]) {
    if (b.data?.name) names.set(b.id, b.data.name);
  }
  return names;
}

const SELECT = "id, business_id, user_id, data, image_url, image_status, image_error, generation, updated_at";

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return notFound();
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ runs: [] });

  const supabase = getSupabaseAdmin();
  const id = req.nextUrl.searchParams.get("id");
  const runKey = req.nextUrl.searchParams.get("run");

  if (id) {
    const { data, error } = await supabase.from("contents").select(SELECT).eq("id", id).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const piece = data ? detail(data as Row) : null;
    if (!piece) return NextResponse.json({ error: "No existe o no tiene generación" }, { status: 404 });
    return NextResponse.json({ piece });
  }

  let q = supabase.from("contents").select(SELECT).not("generation", "is", null);
  if (runKey) {
    const [businessId] = runKey.split("|");
    q = q.eq("business_id", businessId);
  }
  const { data, error } = await q.order("updated_at", { ascending: false }).limit(MAX_ROWS);
  if (error) {
    // Migración 0008 sin correr: lista vacía con aviso, no un error críptico.
    if (/generation/.test(error.message)) return NextResponse.json({ runs: [], migrationPending: true });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const rows = (data ?? []) as Row[];

  if (runKey) {
    const [, startedAt, endedAt] = runKey.split("|");
    const inRun = rows.filter((r) => {
      const t = r.generation?.createdAt || r.updated_at;
      return t >= startedAt && t <= endedAt;
    });
    const pieces = inRun.map(detail).filter((p): p is PieceDetail => !!p);
    pieces.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const names = await businessNames(pieces.length ? [pieces[0].businessId] : []);
    const run = clusterRuns(pieces, names).find((r) => r.key === runKey) ?? null;
    return NextResponse.json({ run, pieces });
  }

  const pieces = rows.map(summarize).filter((p): p is PieceSummary => !!p);
  const names = await businessNames([...new Set(pieces.map((p) => p.businessId))]);
  return NextResponse.json({ runs: clusterRuns(pieces, names), truncated: rows.length >= MAX_ROWS });
}
