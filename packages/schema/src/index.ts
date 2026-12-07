import { z } from 'zod';

export const WorldIdSchema = z.enum(['sky', 'sea']);
export type WorldId = z.infer<typeof WorldIdSchema>;

export const IsmStatusSchema = z.enum(['ready', 'coming_soon']);
export type IsmStatus = z.infer<typeof IsmStatusSchema>;

export const NodeTypeSchema = z.enum(['concept', 'figure', 'book', 'article']);
export type NodeType = z.infer<typeof NodeTypeSchema>;

export const DepthLayerSchema = z.enum(['shallow', 'sunlight', 'abyss']);
export type DepthLayer = z.infer<typeof DepthLayerSchema>;

export const VisualConfigSchema = z.object({
  world: WorldIdSchema,
  titleAnchor: z.enum(['left', 'right']).default('left'),
  scrim: z.string().min(1),
  palette: z.object({
    primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  video: z
    .object({
      mp4: z.string().min(1),
      poster: z.string().min(1),
      caption: z.string().optional(),
    })
    .nullable(),
  videoFilter: z.string().min(1).optional(),
  depthLayer: DepthLayerSchema.optional(),
  depthMeters: z.string().optional(),
  starCoord: z
    .object({
      xPct: z.number().min(5).max(95),
      yPct: z.number().min(5).max(95),
    })
    .optional(),
});
export type VisualConfig = z.infer<typeof VisualConfigSchema>;

export const VideoAttachmentSchema = z
  .object({
    title: z.string().min(1),
    channel: z.string().min(1),
    channelType: z.enum(['university', 'public_media', 'education_nonprofit']),
    youtubeId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{11}$/)
      .optional(),
    bilibiliBvid: z
      .string()
      .regex(/^BV[0-9A-Za-z]{8,12}$/)
      .optional(),
    bilibiliPage: z.number().int().min(1).optional(),
    bilibiliSearchKeyword: z.string().min(1).optional(),
    duration: z.string().optional(),
  })
  .refine((v) => Boolean(v.youtubeId || v.bilibiliBvid), {
    message: 'Video attachment must include a verified youtubeId or bilibiliBvid',
  });
export type VideoAttachment = z.infer<typeof VideoAttachmentSchema>;

export const SourceSchema = z.object({
  citation: z.string().min(3),
  url: z.string().url().optional(),
  year: z.union([z.number().int(), z.string()]).optional(),
});
export type SourceRef = z.infer<typeof SourceSchema>;

export function countBodyCharacters(definition: string, points: readonly string[]): number {
  return [definition, ...points].join('').replace(/\s+/g, '').length;
}

export function getNodeLengthBounds(
  ismId: string,
  nodeType: NodeType,
): { min: number; max: number } {
  if (ismId === 'existentialism') {
    return { min: 1200, max: 1500 };
  }
  switch (nodeType) {
    case 'concept':
      return { min: 600, max: 800 };
    case 'book':
      return { min: 600, max: 900 };
    case 'figure':
    case 'article':
    default:
      return { min: 500, max: 800 };
  }
}

export function countExpandedNodeCharacters(node: {
  definition: string;
  body?: {
    explain?: string[];
    context?: string;
    example?: string;
    misconceptions?: Array<{ wrong: string; right: string }>;
    counterpart?: { text: string; nodeIds?: string[] };
  };
}): number {
  if (!node.body) {
    return node.definition.replace(/\s+/g, '').length;
  }
  const parts: string[] = [
    node.definition,
    ...(node.body.explain ?? []),
    node.body.context ?? '',
    node.body.example ?? '',
    ...(node.body.misconceptions ?? []).flatMap((m) => [m.wrong, m.right]),
    node.body.counterpart?.text ?? '',
  ];
  return parts.join('').replace(/\s+/g, '').length;
}

export const NodeSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+:(concept|figure|book|article):[a-z0-9-]+$/),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1),
    enTitle: z.string().min(1),
    type: NodeTypeSchema,
    ring: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    angleDeg: z.number().min(-180).max(180),
    definition: z.string().min(8),
    points: z.array(z.string().min(4)).min(1).max(3),
    quote: z.object({
      text: z.string().min(3),
      attribution: z.string().min(3),
      translator: z.string().min(1).optional(),
      edition: z.string().min(1).optional(),
      page: z.string().min(1).optional(),
      paraphrase: z.boolean().optional(),
    }),
    review: z
      .object({
        status: z.enum(['ai_draft', 'human_reviewed']),
        reviewer: z.string().optional(),
        date: z.string().optional(),
        reviewedAt: z.string().optional(),
        notes: z.string().optional(),
      })
      .optional(),
    body: z
      .object({
        explain: z.array(z.string()).optional(),
        context: z.string().optional(),
        example: z.string().optional(),
        misconceptions: z
          .array(
            z.object({
              wrong: z.string(),
              right: z.string(),
            }),
          )
          .optional(),
        counterpart: z
          .object({
            text: z.string(),
            nodeIds: z.array(z.string()).default([]),
          })
          .optional(),
      })
      .optional(),
    reading: z
      .array(
        z.object({
          title: z.string(),
          author: z.string(),
          translator: z.string().optional(),
          publisher: z.string().optional(),
          year: z.union([z.number().int(), z.string()]).optional(),
          level: z.enum(['入门', '进阶', '专业']),
        }),
      )
      .optional(),
    relatedFilms: z.array(z.string().min(1)).optional(),
    videos: z.array(VideoAttachmentSchema).max(2).default([]),
    sources: z.array(SourceSchema).min(1),
    tags: z.array(z.string()).default([]),
  })
  .superRefine((node, ctx) => {
    const len = countBodyCharacters(node.definition, node.points);
    if (len > 200) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['definition'],
        message: `Node ${node.id} body exceeds 200 characters (${len})`,
      });
    }
  });
export type KnowledgeNode = z.infer<typeof NodeSchema>;

export const EdgeSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  kind: z.enum(['belong', 'related']),
  label: z.string().optional(),
});
export type GraphEdge = z.infer<typeof EdgeSchema>;

export const CrossWorldLinkSchema = z.object({
  fromNodeId: z.string().min(1),
  targetWorld: WorldIdSchema,
  targetIsmId: z.string().min(1),
  targetNodeId: z.string().min(1),
  targetLabel: z.string().min(1),
  relation: z.string().min(1),
});
export type CrossWorldLink = z.infer<typeof CrossWorldLinkSchema>;

export const ReadingPathSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  steps: z.array(z.string().min(1)).min(1),
});
export type ReadingPath = z.infer<typeof ReadingPathSchema>;

export const IsmFileSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1),
    enTitle: z.string().min(1),
    world: WorldIdSchema,
    status: IsmStatusSchema,
    order: z.number().int().min(1),
    estimatedMinutes: z.number().int().min(1).optional(),
    epigraph: z.string().min(4),
    summary: z.string().min(4),
    visual: VisualConfigSchema,
    readingPath: ReadingPathSchema.optional(),
    nodes: z.array(NodeSchema).default([]),
    edges: z.array(EdgeSchema).default([]),
    crossWorldLinks: z.array(CrossWorldLinkSchema).default([]),
  })
  .superRefine((ism, ctx) => {
    if (ism.status === 'ready' && ism.nodes.length < 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['nodes'],
        message: `Ready ism ${ism.id} must have at least 20 nodes (got ${ism.nodes.length})`,
      });
    }

    const centerId = `ism:${ism.id}`;
    const idSet = new Set<string>([centerId]);
    const slugSet = new Set<string>();

    for (const n of ism.nodes) {
      if (idSet.has(n.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nodes'],
          message: `Duplicate node id: ${n.id}`,
        });
      }
      if (slugSet.has(n.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nodes'],
          message: `Duplicate node slug: ${n.slug}`,
        });
      }
      idSet.add(n.id);
      slugSet.add(n.slug);

      // P4 structured deep/standard tier validation when node.body is present
      if (n.body) {
        if (!n.body.explain || n.body.explain.length !== 3 || n.body.explain.some((p) => !p.trim())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} must have 3 non-empty body.explain paragraphs`,
          });
        }
        if (!n.body.context || !n.body.context.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} missing body.context`,
          });
        }
        if (!n.body.example || !n.body.example.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} missing body.example`,
          });
        }
        if (
          !n.body.misconceptions ||
          n.body.misconceptions.length < 1 ||
          n.body.misconceptions.length > 2 ||
          n.body.misconceptions.some((m) => !m.wrong.trim() || !m.right.trim())
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} must have 1-2 valid body.misconceptions entries`,
          });
        }
        if (
          !n.body.counterpart ||
          !n.body.counterpart.text.trim() ||
          !n.body.counterpart.nodeIds ||
          n.body.counterpart.nodeIds.length < 1
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} must have body.counterpart text and at least 1 nodeId`,
          });
        }
        if (!n.reading || n.reading.length < 2 || n.reading.length > 3) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} must have 2-3 reading recommendations`,
          });
        } else if (
          n.reading.some((r) => !r.title.trim() || !r.author.trim() || !r.publisher?.trim() || r.year === undefined)
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} reading entries must include title, author, publisher, and year`,
          });
        }

        const bounds = getNodeLengthBounds(ism.id, n.type);
        const expandedChars = countExpandedNodeCharacters(n);
        if (expandedChars < bounds.min) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes'],
            message: `Expanded node ${n.id} has ${expandedChars} chars (< tier min ${bounds.min})`,
          });
        }
      }
    }

    for (const edge of ism.edges) {
      if (!idSet.has(edge.from) || !idSet.has(edge.to)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['edges'],
          message: `Dangling edge ${edge.from} -> ${edge.to} in ism ${ism.id}`,
        });
      }
    }

    if (ism.readingPath) {
      for (const stepId of ism.readingPath.steps) {
        if (!idSet.has(stepId) || stepId === centerId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['readingPath'],
            message: `Invalid reading path step ${stepId} in ism ${ism.id}`,
          });
        }
      }
    }

    for (const link of ism.crossWorldLinks) {
      if (!idSet.has(link.fromNodeId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['crossWorldLinks'],
          message: `Invalid cross-world source node ${link.fromNodeId} in ism ${ism.id}`,
        });
      }
    }
  });
export type IsmData = z.infer<typeof IsmFileSchema>;

export const ManifestIsmSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  enTitle: z.string(),
  world: WorldIdSchema,
  status: IsmStatusSchema,
  order: z.number(),
  estimatedMinutes: z.number().optional(),
  epigraph: z.string(),
  summary: z.string(),
  nodeCount: z.number(),
  videoCount: z.number(),
  visual: VisualConfigSchema,
});
export type ManifestIsmSummary = z.infer<typeof ManifestIsmSummarySchema>;

export const ManifestSchema = z.object({
  generatedAt: z.string(),
  isms: z.array(ManifestIsmSummarySchema),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const UniverseBundleSchema = z.object({
  generatedAt: z.string(),
  isms: z.array(IsmFileSchema),
});
export type UniverseBundle = z.infer<typeof UniverseBundleSchema>;

export const SearchEntrySchema = z.object({
  id: z.string(),
  slug: z.string(),
  ismId: z.string(),
  ismTitle: z.string(),
  world: WorldIdSchema,
  type: NodeTypeSchema,
  title: z.string(),
  enTitle: z.string(),
  definition: z.string(),
  pointsText: z.string(),
  tags: z.array(z.string()),
  hasVideo: z.boolean(),
});
export type SearchEntry = z.infer<typeof SearchEntrySchema>;

export interface RelatedNodeSummary {
  node: KnowledgeNode;
  relationKind: 'belong' | 'related';
  label?: string;
}

export const ResolvedVideoResultSchema = z.object({
  provider: z.enum(['youtube', 'bilibili']),
  id: z.string().min(1),
  status: z.enum(['ok', 'fallback']),
  embedUrl: z.string().url().optional(),
  watchUrl: z.string().url(),
  title: z.string().optional(),
  authorName: z.string().optional(),
  thumbnailUrl: z.string().url().optional(),
  cachedAt: z.string(),
  cacheHit: z.boolean().optional(),
  reason: z.string().optional(),
});
export type ResolvedVideoResult = z.infer<typeof ResolvedVideoResultSchema>;

export interface DataProvider {
  getManifest(): Promise<Manifest>;
  getUniverse(): Promise<UniverseBundle>;
  getIsm(ismId: string): Promise<IsmData>;
  getNode(ismId: string, nodeIdOrSlug: string): Promise<KnowledgeNode | null>;
  search(query: string, opts?: { world?: WorldId; limit?: number }): Promise<SearchEntry[]>;
  getRelatedNodes(ismId: string, nodeId: string): Promise<RelatedNodeSummary[]>;
  resolveVideo(provider: 'youtube' | 'bilibili', id: string, page?: number): Promise<ResolvedVideoResult>;
}
