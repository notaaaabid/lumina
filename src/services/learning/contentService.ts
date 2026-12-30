// ============================================================================
// LUMINA DYNAMIC CONTENT SERVICE
// Offline-first lesson & activity catalog:
//   cached server content (AsyncStorage, namespaced) -> bundled static fallback.
// Syncs via GET /content/manifest + GET /content/lessons?since=<version>
// on app start, foreground (throttled 30s), reconnect, and pull-to-refresh.
// ============================================================================

import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  Activity,
  ActivityType,
  LearningLevel,
  LearningPathNode,
  Lesson,
  SubjectId,
} from '../../types';
import { getItem, setItem } from '../../lib/storage';
import { isDeviceOnline, request } from '../../lib/apiClient';
import {
  CURRICULUM_LESSONS,
  LEVELED_PATH_NODES,
} from './curriculumCatalog';
import {
  BackendLearningLevel,
  BackendSubject,
  fromBackendLearningLevel,
  fromBackendSubject,
  LEGACY_LESSON_ID_ALIASES,
  registerCanonicalLessonResolver,
  toBackendLearningLevel,
  toBackendSubject,
} from '../../utils/learningMappings';

const CONTENT_CACHE_STORAGE_KEY = '@lumina_content_cache_v1';
const FOREGROUND_THROTTLE_MS = 30 * 1000;
const DEFAULT_NAMESPACE = 'global';
const SUBJECT_IDS: SubjectId[] = ['math', 'english', 'general', 'lifeskills'];
const LEVELS: LearningLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

export interface ContentManifestDto {
  contentVersion: number;
  lessonCount: number;
}

export interface ContentActivityDto {
  id: string;
  lessonId: string;
  orderIndex: number;
  type: ActivityType;
  prompt: string;
  topic: string;
  hint: string | null;
  explanation: string | null;
  tip: string | null;
  payload: Record<string, unknown>;
  optionOrder: 'FIXED' | 'RANDOM';
  isActive: boolean;
  version: number;
}

export interface ContentLessonDto {
  id: string;
  subject: BackendSubject;
  level: BackendLearningLevel;
  orderIndex: number;
  title: string;
  description: string | null;
  topic: string | null;
  estimatedMinutes: number;
  isActive: boolean;
  version: number;
  activities: ContentActivityDto[];
}

export interface ContentCountsDto {
  totalActive: number;
  bySubject: Record<BackendSubject, number>;
  bySubjectAndLevel: Record<BackendSubject, Record<BackendLearningLevel, number>>;
}

export interface ContentLessonsResponseDto {
  contentVersion: number;
  since: number | null;
  unchanged: boolean;
  lessons: ContentLessonDto[];
  archivedLessonIds: string[];
  removedIds?: string[];
  counts: ContentCountsDto;
}

export type ContentSource = 'cache' | 'fallback';

export type ContentSyncReason =
  | 'app_start'
  | 'foreground'
  | 'reconnect'
  | 'pull_to_refresh';

export interface ContentChangeEvent {
  reason: ContentSyncReason | 'cache_load';
  contentVersion: number;
  source: ContentSource;
  changed: boolean;
  userId?: string | null;
  removedIds?: string[];
}

interface PersistedContentCache {
  contentVersion: number;
  etag?: string;
  lessonsById: Record<string, Lesson>;
  archivedLessonIds: string[];
  counts?: ContentCountsDto;
  syncedAt?: string;
}

type NamespacedContentCacheStore = Record<string, PersistedContentCache>;

function extractOrderNumber(lessonId: string, nodeOrder?: number): number {
  if (typeof nodeOrder === 'number' && Number.isFinite(nodeOrder) && nodeOrder > 0) {
    return nodeOrder;
  }
  const m = lessonId.match(/_(\d+)$/);
  if (m) {
    const parsed = Number(m[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 1;
}

function buildBundledLessonsMap(): Record<string, Lesson> {
  const nodeByLessonId = new Map<string, LearningPathNode>();
  for (const subId of SUBJECT_IDS) {
    for (const node of LEVELED_PATH_NODES[subId] || []) {
      nodeByLessonId.set(node.lessonId, node);
    }
  }

  const map: Record<string, Lesson> = {};
  for (const [id, lesson] of Object.entries(CURRICULUM_LESSONS)) {
    const node = nodeByLessonId.get(id);
    map[id] = {
      ...lesson,
      orderIndex: lesson.orderIndex ?? extractOrderNumber(id, node?.order),
      isActive: lesson.isActive !== false,
      version: lesson.version ?? 0,
      activities: lesson.activities.map((act, idx) => ({
        ...act,
        orderIndex: act.orderIndex ?? idx + 1,
        optionOrder: act.optionOrder || 'FIXED',
        isActive: act.isActive !== false,
        version: act.version ?? 0,
      })),
    };
  }
  return map;
}

function cloneLesson(lesson: Lesson): Lesson {
  return {
    ...lesson,
    activities: (lesson.activities || []).map((act) => ({
      ...act,
      options: act.options ? act.options.map((o) => ({ ...o })) : undefined,
      matchingPairs: act.matchingPairs ? act.matchingPairs.map((p) => ({ ...p })) : undefined,
      orderItems: act.orderItems ? act.orderItems.map((i) => ({ ...i })) : undefined,
      fillInBlank: act.fillInBlank
        ? {
            ...act.fillInBlank,
            options: [...act.fillInBlank.options],
            optionItems: act.fillInBlank.optionItems
              ? act.fillInBlank.optionItems.map((o) => ({ ...o }))
              : undefined,
            acceptedAnswers: act.fillInBlank.acceptedAnswers
              ? [...act.fillInBlank.acceptedAnswers]
              : undefined,
          }
        : undefined,
    })),
  };
}

function mapServerActivityToApp(dto: ContentActivityDto): Activity {
  const payload = dto.payload && typeof dto.payload === 'object' ? dto.payload : {};
  const optionOrder: 'FIXED' | 'RANDOM' = dto.optionOrder === 'RANDOM' ? 'RANDOM' : 'FIXED';
  const base: Activity = {
    id: String(dto.id),
    type: dto.type,
    question: String(dto.prompt || ''),
    promptAudioText: String(dto.prompt || ''),
    explanation: String(dto.explanation || dto.tip || ''),
    optionOrder,
    orderIndex: typeof dto.orderIndex === 'number' ? dto.orderIndex : 1,
    isActive: dto.isActive !== false,
    version: typeof dto.version === 'number' ? dto.version : 1,
    hint: String(dto.hint || dto.tip || ''),
    xpValue: 15,
  };

  if (dto.type === 'MULTIPLE_CHOICE') {
    const rawOpts = Array.isArray(payload.options) ? payload.options : [];
    base.options = rawOpts
      .filter((o): o is { id?: unknown; text?: unknown } => Boolean(o && typeof o === 'object'))
      .map((o, idx) => ({
        id: String(o.id ?? `opt_${idx}`),
        text: String(o.text ?? ''),
      }));
    base.correctOptionId =
      typeof payload.correctOptionId === 'string' ? payload.correctOptionId : undefined;
    return base;
  }

  if (dto.type === 'TRUE_FALSE') {
    const isTrue = payload.correct === true;
    base.options = [
      { id: 'true', text: 'True', iconName: 'checkmark-circle-outline' },
      { id: 'false', text: 'False', iconName: 'close-circle-outline' },
    ];
    base.correctOptionId = isTrue ? 'true' : 'false';
    return base;
  }

  if (dto.type === 'FILL_IN') {
    const acceptedAnswers = Array.isArray(payload.acceptedAnswers)
      ? payload.acceptedAnswers.map((a) => String(a))
      : [];
    const rawOptions = Array.isArray(payload.options) ? payload.options : acceptedAnswers;
    const optionItems = rawOptions.map((item, idx) => {
      if (item && typeof item === 'object') {
        const rec = item as { id?: unknown; text?: unknown };
        return {
          id: String(rec.id ?? `opt_${idx}`),
          text: String(rec.text ?? ''),
        };
      }
      return {
        id: `opt_${idx}`,
        text: String(item ?? ''),
      };
    });
    base.fillInBlank = {
      sentenceWithBlank: String(payload.sentenceWithBlank || dto.prompt || ''),
      correctWord: acceptedAnswers[0] || optionItems[0]?.text || '',
      options: optionItems.map((o) => o.text),
      optionItems,
      acceptedAnswers,
    };
    return base;
  }

  if (dto.type === 'MATCH') {
    const rawPairs = Array.isArray(payload.pairs) ? payload.pairs : [];
    base.matchingPairs = rawPairs
      .filter(
        (p): p is { id?: unknown; left?: unknown; right?: unknown } =>
          Boolean(p && typeof p === 'object')
      )
      .map((p, idx) => ({
        id: String(p.id ?? `pair_${idx}`),
        left: String(p.left ?? ''),
        right: String(p.right ?? ''),
      }));
    return base;
  }

  if (dto.type === 'ORDER') {
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    base.orderItems = rawItems
      .filter((it): it is { id?: unknown; text?: unknown; correctOrder?: unknown } =>
        Boolean(it && typeof it === 'object')
      )
      .map((it, idx) => ({
        id: String(it.id ?? `ord_${idx}`),
        text: String(it.text ?? ''),
        correctOrder:
          typeof it.correctOrder === 'number' && Number.isFinite(it.correctOrder)
            ? it.correctOrder
            : idx + 1,
      }));
    return base;
  }

  return base;
}

function mapServerLessonToApp(dto: ContentLessonDto): Lesson {
  const level = fromBackendLearningLevel(dto.level);
  const subjectId = fromBackendSubject(dto.subject);
  const activeActivities = (Array.isArray(dto.activities) ? dto.activities : [])
    .filter((a) => a && a.isActive !== false)
    .slice()
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0) || a.id.localeCompare(b.id));

  return {
    id: String(dto.id),
    nodeId: `node_${dto.id}`,
    subjectId,
    level,
    orderIndex: typeof dto.orderIndex === 'number' ? dto.orderIndex : 1,
    title: String(dto.title || ''),
    topic: String(dto.topic || dto.title || ''),
    description: String(dto.description || ''),
    instructionsAudioText: String(dto.description || dto.title || ''),
    difficulty:
      level === 'ADVANCED' ? 'CHALLENGING' : level === 'INTERMEDIATE' ? 'MEDIUM' : 'EASY',
    estimatedMinutes:
      typeof dto.estimatedMinutes === 'number' && dto.estimatedMinutes > 0
        ? dto.estimatedMinutes
        : 5,
    xpReward: 50,
    isActive: dto.isActive !== false,
    version: typeof dto.version === 'number' ? dto.version : 1,
    activities: activeActivities.map(mapServerActivityToApp),
  };
}

function computeCountsFromMap(lessonsById: Record<string, Lesson>): ContentCountsDto {
  const bySubject: Record<BackendSubject, number> = {
    MATH: 0,
    ENGLISH: 0,
    GENERAL_KNOWLEDGE: 0,
    LIFE_SKILLS: 0,
  };
  const bySubjectAndLevel: Record<BackendSubject, Record<BackendLearningLevel, number>> = {
    MATH: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
    ENGLISH: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
    GENERAL_KNOWLEDGE: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
    LIFE_SKILLS: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
  };
  let totalActive = 0;

  for (const lesson of Object.values(lessonsById)) {
    if (lesson.isActive === false) continue;
    totalActive += 1;
    const bSub = toBackendSubject(lesson.subjectId);
    const bLvl = toBackendLearningLevel(lesson.level);
    bySubject[bSub] += 1;
    bySubjectAndLevel[bSub][bLvl] += 1;
  }

  return { totalActive, bySubject, bySubjectAndLevel };
}

function sortLessons(lessons: Lesson[]): Lesson[] {
  return lessons.slice().sort((a, b) => {
    const lvlDiff = LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);
    if (lvlDiff !== 0) return lvlDiff;
    const oa = a.orderIndex ?? extractOrderNumber(a.id);
    const ob = b.orderIndex ?? extractOrderNumber(b.id);
    if (oa !== ob) return oa - ob;
    return a.id.localeCompare(b.id);
  });
}

class ContentService {
  private bundledLessons: Record<string, Lesson> = buildBundledLessonsMap();
  private activeNamespace: string = DEFAULT_NAMESPACE;
  private activeUserId: string | null = null;
  private source: ContentSource = 'fallback';
  private contentVersion: number = 0;
  private etag: string | undefined = undefined;
  private cachedLessonsById: Record<string, Lesson> | null = null;
  private archivedLessonIds = new Set<string>();
  private counts: ContentCountsDto | null = null;
  private loadedNamespaces = new Set<string>();
  private loadPromise: Promise<void> | null = null;
  private syncPromise: Promise<ContentChangeEvent> | null = null;
  private lastForegroundCheckMs = 0;
  private listeners = new Set<(event: ContentChangeEvent) => void>();
  private postMergeHooks = new Set<(event: ContentChangeEvent) => Promise<void>>();
  private listenersInitialized = false;
  private lastAppState: AppStateStatus = AppState.currentState;
  private netInfoUnsubscribe: (() => void) | null = null;
  private appStateSub: { remove: () => void } | null = null;
  private isOffline = false;

  constructor() {
    registerCanonicalLessonResolver((id) => this.resolveKnownLessonIdSync(id));
  }

  private getNamespaceForUser(userId?: string | null): string {
    return userId && userId.trim() ? userId.trim() : DEFAULT_NAMESPACE;
  }

  private resolveKnownLessonIdSync(id: string): string | undefined {
    const activeMap = this.getWorkingLessonsMapSync();
    if (activeMap[id]) return activeMap[id].id;
    const alias = LEGACY_LESSON_ID_ALIASES[id];
    if (alias && activeMap[alias]) return activeMap[alias].id;
    if (this.bundledLessons[id]) return this.bundledLessons[id].id;
    return undefined;
  }

  private getWorkingLessonsMapSync(): Record<string, Lesson> {
    if (this.source === 'cache' && this.cachedLessonsById) {
      return this.cachedLessonsById;
    }
    return this.bundledLessons;
  }

  private logDevState(stage: string): void {
    if (typeof __DEV__ === 'undefined' || !__DEV__) return;
    const map = this.getWorkingLessonsMapSync();
    const counts = this.counts || computeCountsFromMap(map);
    console.warn(`[contentService] ${stage}`, {
      namespace: this.activeNamespace,
      contentVersion: this.contentVersion,
      source: this.source,
      archivedCount: this.archivedLessonIds.size,
      counts,
    });
  }

  subscribe(listener: (event: ContentChangeEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  registerPostMergeHook(hook: (event: ContentChangeEvent) => Promise<void>): () => void {
    this.postMergeHooks.add(hook);
    return () => {
      this.postMergeHooks.delete(hook);
    };
  }

  private emit(event: ContentChangeEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private async readCacheStore(): Promise<NamespacedContentCacheStore> {
    const raw = await getItem<NamespacedContentCacheStore | null>(
      CONTENT_CACHE_STORAGE_KEY,
      null
    );
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  private async writeNamespaceCache(
    namespace: string,
    entry: PersistedContentCache
  ): Promise<void> {
    const store = await this.readCacheStore();
    await setItem(CONTENT_CACHE_STORAGE_KEY, {
      ...store,
      [namespace]: entry,
    });
  }

  /**
   * Loads cached server content for the namespace if present, otherwise uses bundled fallback.
   */
  async ensureLoaded(userId?: string | null): Promise<void> {
    const ns = this.getNamespaceForUser(userId ?? this.activeUserId);
    if (userId && userId.trim()) {
      this.activeUserId = userId.trim();
      this.ensureGlobalListeners();
    }
    if (this.loadedNamespaces.has(ns) && this.activeNamespace === ns) {
      return;
    }
    if (this.loadPromise && this.activeNamespace === ns) {
      return this.loadPromise;
    }

    this.activeNamespace = ns;
    const run = (async () => {
      const store = await this.readCacheStore();
      const cached = store[ns] || (ns !== DEFAULT_NAMESPACE ? store[DEFAULT_NAMESPACE] : undefined);

      if (
        cached &&
        typeof cached === 'object' &&
        cached.lessonsById &&
        Object.keys(cached.lessonsById).length > 0
      ) {
        const archivedSet = new Set(
          Array.isArray(cached.archivedLessonIds) ? cached.archivedLessonIds : []
        );
        const normalizedLessons: Record<string, Lesson> = {};
        for (const [id, lesson] of Object.entries(cached.lessonsById)) {
          if (!lesson || !lesson.id) continue;
          const isArchived = archivedSet.has(id) || lesson.isActive === false;
          if (isArchived) archivedSet.add(id);
          normalizedLessons[id] = {
            ...lesson,
            isActive: !isArchived,
          };
        }

        this.cachedLessonsById = normalizedLessons;
        this.archivedLessonIds = archivedSet;
        this.contentVersion = typeof cached.contentVersion === 'number' ? cached.contentVersion : 0;
        this.etag = typeof cached.etag === 'string' ? cached.etag : undefined;
        this.counts = cached.counts || computeCountsFromMap(normalizedLessons);
        this.source = 'cache';
      } else {
        this.cachedLessonsById = null;
        this.archivedLessonIds = new Set<string>();
        this.contentVersion = 0;
        this.etag = undefined;
        this.counts = computeCountsFromMap(this.bundledLessons);
        this.source = 'fallback';
      }

      this.loadedNamespaces.add(ns);
      this.logDevState('loaded');
    })();

    this.loadPromise = run;
    try {
      await run;
    } finally {
      if (this.loadPromise === run) {
        this.loadPromise = null;
      }
    }
  }

  private ensureGlobalListeners(): void {
    if (this.listenersInitialized) return;
    this.listenersInitialized = true;

    this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      const offlineNow = state.isConnected === false || state.isInternetReachable === false;
      const wasOffline = this.isOffline;
      this.isOffline = offlineNow;
      if (wasOffline && !offlineNow && this.activeUserId) {
        void this.syncIfNeeded('reconnect');
      }
    });

    this.appStateSub = AppState.addEventListener('change', (nextState) => {
      const prevState = this.lastAppState;
      this.lastAppState = nextState;
      if (prevState !== 'active' && nextState === 'active' && this.activeUserId) {
        void this.syncIfNeeded('foreground');
      }
    });
  }

  async startForUser(userId: string): Promise<void> {
    if (!userId) return;
    this.activeUserId = userId;
    this.ensureGlobalListeners();
    await this.ensureLoaded(userId);
    const online = await isDeviceOnline();
    this.isOffline = !online;
    if (online) {
      await this.syncIfNeeded('app_start', { bypassThrottle: true });
    }
  }

  stopSessionOnly(): void {
    this.activeUserId = null;
    this.lastForegroundCheckMs = 0;
  }

  async syncIfNeeded(
    reason: ContentSyncReason,
    options?: { bypassThrottle?: boolean; userId?: string }
  ): Promise<ContentChangeEvent> {
    const uid = options?.userId ?? this.activeUserId;
    await this.ensureLoaded(uid);

    if (reason === 'foreground' && !options?.bypassThrottle) {
      const nowMs = Date.now();
      if (nowMs - this.lastForegroundCheckMs < FOREGROUND_THROTTLE_MS) {
        return {
          reason,
          contentVersion: this.contentVersion,
          source: this.source,
          changed: false,
        };
      }
      this.lastForegroundCheckMs = nowMs;
    } else if (reason === 'foreground') {
      this.lastForegroundCheckMs = Date.now();
    }

    if (this.syncPromise) {
      return this.syncPromise;
    }

    const run = (async (): Promise<ContentChangeEvent> => {
      try {
        const cachedVersionBefore = this.contentVersion;
        let serverVersion: number | null = null;
        let calledLessonsEndpoint = false;
        let sinceParamUsed: number | null = null;
        let lessonsReturnedCount = 0;
        let archivedReturnedCount = 0;
        let removedReturnedCount = 0;
        let cacheUpdated = false;

        const logRefresh = () => {
          if (typeof __DEV__ === 'undefined' || !__DEV__) return;
          console.warn(`[contentService] refresh (${reason})`, {
            cachedContentVersion: cachedVersionBefore,
            serverContentVersion: serverVersion,
            calledLessonsSince: sinceParamUsed !== null,
            sinceParamUsed,
            calledLessonsEndpoint,
            lessonsReturnedCount,
            archivedReturnedCount,
            removedReturnedCount,
            cacheUpdated,
            resultingVersion: this.contentVersion,
            source: this.source,
          });
        };

        const online = await isDeviceOnline();
        this.isOffline = !online;
        if (!online) {
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        const manifestRes = await request<ContentManifestDto>('/content/manifest', {
          method: 'GET',
          timeoutMs: 8000,
        });

        if (manifestRes.error || !manifestRes.data) {
          // Silent failure: keep existing cache/fallback
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        serverVersion = Number(manifestRes.data.contentVersion || 0);
        let needsFullReset = this.source !== 'cache' || !this.cachedLessonsById;

        // If server version is lower than cached version (e.g. database reset), discard cache and refetch everything
        if (!needsFullReset && serverVersion < this.contentVersion) {
          this.cachedLessonsById = null;
          this.archivedLessonIds = new Set<string>();
          this.contentVersion = 0;
          this.etag = undefined;
          this.counts = computeCountsFromMap(this.bundledLessons);
          this.source = 'fallback';
          const ns = this.getNamespaceForUser(uid);
          const store = await this.readCacheStore();
          if (store[ns]) {
            const nextStore = { ...store };
            delete nextStore[ns];
            await setItem(CONTENT_CACHE_STORAGE_KEY, nextStore);
          }
          needsFullReset = true;
        }

        if (!needsFullReset && serverVersion === this.contentVersion) {
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        const useIncremental =
          !needsFullReset && this.contentVersion > 0 && serverVersion > this.contentVersion;
        sinceParamUsed = useIncremental ? this.contentVersion : null;
        const endpoint = useIncremental
          ? `/content/lessons?since=${encodeURIComponent(String(this.contentVersion))}`
          : '/content/lessons';

        calledLessonsEndpoint = true;
        const lessonsRes = await request<ContentLessonsResponseDto>(endpoint, {
          method: 'GET',
          timeoutMs: 15000,
        });

        if (lessonsRes.status === 304) {
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        if (lessonsRes.error || !lessonsRes.data) {
          // Silent failure: keep existing cache
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        const payload = lessonsRes.data;
        lessonsReturnedCount = Array.isArray(payload.lessons) ? payload.lessons.length : 0;
        archivedReturnedCount = Array.isArray(payload.archivedLessonIds)
          ? payload.archivedLessonIds.length
          : 0;
        removedReturnedCount = Array.isArray(payload.removedIds)
          ? payload.removedIds.length
          : archivedReturnedCount;

        if (payload.unchanged && !needsFullReset) {
          logRefresh();
          return {
            reason,
            contentVersion: this.contentVersion,
            source: this.source,
            changed: false,
          };
        }

        const baseMap: Record<string, Lesson> = {};
        const nextArchivedSet = new Set<string>();
        const removedIdSet = new Set<string>();
        let didIncremental = useIncremental;

        const applyRemovedIds = (ids: string[]) => {
          for (const rawId of ids) {
            const rid = String(rawId || '').trim();
            if (!rid) continue;
            removedIdSet.add(rid);
            delete baseMap[rid];
            nextArchivedSet.delete(rid);
          }
        };

        if (didIncremental && this.cachedLessonsById) {
          for (const [id, lesson] of Object.entries(this.cachedLessonsById)) {
            baseMap[id] = cloneLesson(lesson);
            if (lesson.isActive === false || this.archivedLessonIds.has(id)) {
              nextArchivedSet.add(id);
            }
          }

          // Replace cached items by id (title, order, activities, options, correct answer, optionOrder)
          for (const dto of payload.lessons || []) {
            const mapped = mapServerLessonToApp(dto);
            if (mapped.isActive === false) {
              removedIdSet.add(mapped.id);
              delete baseMap[mapped.id];
            } else {
              nextArchivedSet.delete(mapped.id);
              baseMap[mapped.id] = mapped;
            }
          }

          // Remove archived / deleted IDs returned by server from cache & lists
          applyRemovedIds([
            ...(Array.isArray(payload.archivedLessonIds) ? payload.archivedLessonIds : []),
            ...(Array.isArray(payload.removedIds) ? payload.removedIds : []),
          ]);

          // Safety check: if active count still diverges from server counts, refetch full active catalog
          const mergedActiveCount = Object.values(baseMap).filter(
            (l) => l.isActive !== false && !nextArchivedSet.has(l.id)
          ).length;
          if (
            typeof payload.counts?.totalActive === 'number' &&
            mergedActiveCount !== payload.counts.totalActive
          ) {
            const fullRes = await request<ContentLessonsResponseDto>('/content/lessons', {
              method: 'GET',
              timeoutMs: 15000,
            });
            if (!fullRes.error && fullRes.data && Array.isArray(fullRes.data.lessons)) {
              didIncremental = false;
              sinceParamUsed = null;
              lessonsReturnedCount = fullRes.data.lessons.length;
              archivedReturnedCount = Array.isArray(fullRes.data.archivedLessonIds)
                ? fullRes.data.archivedLessonIds.length
                : 0;
              removedReturnedCount = Array.isArray(fullRes.data.removedIds)
                ? fullRes.data.removedIds.length
                : archivedReturnedCount;
              const prevActiveIds = Object.keys(this.cachedLessonsById);
              for (const k of Object.keys(baseMap)) {
                delete baseMap[k];
              }
              nextArchivedSet.clear();
              for (const dto of fullRes.data.lessons) {
                const mapped = mapServerLessonToApp(dto);
                if (mapped.isActive !== false) {
                  baseMap[mapped.id] = mapped;
                } else {
                  removedIdSet.add(mapped.id);
                }
              }
              for (const prevId of prevActiveIds) {
                if (!baseMap[prevId]) {
                  removedIdSet.add(prevId);
                }
              }
              applyRemovedIds([
                ...(Array.isArray(fullRes.data.archivedLessonIds)
                  ? fullRes.data.archivedLessonIds
                  : []),
                ...(Array.isArray(fullRes.data.removedIds) ? fullRes.data.removedIds : []),
              ]);
            }
          }
        } else {
          // Full fetch replaces cached catalog cleanly with active server lessons only
          const prevIds = Object.keys(this.cachedLessonsById || {});
          for (const dto of payload.lessons || []) {
            const mapped = mapServerLessonToApp(dto);
            if (mapped.isActive !== false) {
              baseMap[mapped.id] = mapped;
            } else {
              removedIdSet.add(mapped.id);
            }
          }
          for (const prevId of prevIds) {
            if (!baseMap[prevId]) {
              removedIdSet.add(prevId);
            }
          }
          applyRemovedIds([
            ...(Array.isArray(payload.archivedLessonIds) ? payload.archivedLessonIds : []),
            ...(Array.isArray(payload.removedIds) ? payload.removedIds : []),
          ]);
        }

        const nextEtag = lessonsRes.etag || `"v${payload.contentVersion}"`;
        const nextCounts = payload.counts || computeCountsFromMap(baseMap);
        const nextVersion = payload.contentVersion;

        // Save cached contentVersion only after a successful merge & storage write
        const ns = this.getNamespaceForUser(uid);
        await this.writeNamespaceCache(ns, {
          contentVersion: nextVersion,
          etag: nextEtag,
          lessonsById: baseMap,
          archivedLessonIds: Array.from(nextArchivedSet),
          counts: nextCounts,
          syncedAt: new Date().toISOString(),
        });

        this.cachedLessonsById = baseMap;
        this.archivedLessonIds = nextArchivedSet;
        this.contentVersion = nextVersion;
        this.etag = nextEtag;
        this.counts = nextCounts;
        this.source = 'cache';
        cacheUpdated = true;

        logRefresh();

        const changed =
          needsFullReset ||
          cachedVersionBefore !== this.contentVersion ||
          removedIdSet.size > 0;
        const event: ContentChangeEvent = {
          reason,
          contentVersion: this.contentVersion,
          source: this.source,
          changed,
          userId: uid,
          removedIds: Array.from(removedIdSet),
        };
        if (changed) {
          for (const hook of this.postMergeHooks) {
            await hook(event).catch(() => {});
          }
          this.emit(event);
        }
        return event;
      } catch {
        // Silent failure: keep existing cache
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn(`[contentService] refresh (${reason}) failed silently; keeping cache`, {
            cachedContentVersion: this.contentVersion,
            source: this.source,
          });
        }
        return {
          reason,
          contentVersion: this.contentVersion,
          source: this.source,
          changed: false,
        };
      }
    })();

    this.syncPromise = run;
    try {
      return await run;
    } finally {
      if (this.syncPromise === run) {
        this.syncPromise = null;
      }
    }
  }

  getContentMeta(): { contentVersion: number; source: ContentSource } {
    return {
      contentVersion: this.contentVersion,
      source: this.source,
    };
  }

  /**
   * Synchronous read from the currently loaded map (cache if loaded, otherwise bundled fallback).
   * When server cache is active, removed/deleted IDs return null rather than falling back to bundled lessons.
   */
  getLessonSync(lessonId: string): Lesson | null {
    const map = this.getWorkingLessonsMapSync();
    const aliasResolved = LEGACY_LESSON_ID_ALIASES[lessonId] || lessonId;
    const found =
      map[aliasResolved] ||
      map[lessonId] ||
      (this.source === 'fallback' ? this.bundledLessons[aliasResolved] : undefined);
    return found ? cloneLesson(found) : null;
  }

  async getLesson(lessonId: string, userId?: string): Promise<Lesson | null> {
    await this.ensureLoaded(userId);
    return this.getLessonSync(lessonId);
  }

  async isLessonArchived(lessonId: string, userId?: string): Promise<boolean> {
    await this.ensureLoaded(userId);
    const aliasResolved = LEGACY_LESSON_ID_ALIASES[lessonId] || lessonId;
    const map = this.getWorkingLessonsMapSync();
    const found = map[aliasResolved] || map[lessonId];
    if (!found) {
      return this.source === 'cache' || this.archivedLessonIds.has(aliasResolved);
    }
    return found.isActive === false || this.archivedLessonIds.has(found.id);
  }

  async getActiveLessons(
    filters?: { subjectId?: SubjectId; level?: LearningLevel },
    userId?: string
  ): Promise<Lesson[]> {
    await this.ensureLoaded(userId);
    const map = this.getWorkingLessonsMapSync();
    const filtered = Object.values(map).filter((lesson) => {
      if (lesson.isActive === false || this.archivedLessonIds.has(lesson.id)) {
        return false;
      }
      if (filters?.subjectId && lesson.subjectId !== filters.subjectId) {
        return false;
      }
      if (filters?.level && lesson.level !== filters.level) {
        return false;
      }
      return true;
    });
    return sortLessons(filtered).map(cloneLesson);
  }

  async getActiveLessonsCountBySubjectLevel(
    userId?: string
  ): Promise<Record<SubjectId, Record<LearningLevel, number>>> {
    const active = await this.getActiveLessons(undefined, userId);
    const res: Record<SubjectId, Record<LearningLevel, number>> = {
      math: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
      english: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
      general: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
      lifeskills: { BEGINNER: 0, INTERMEDIATE: 0, ADVANCED: 0 },
    };
    for (const l of active) {
      res[l.subjectId][l.level] += 1;
    }
    return res;
  }
}

export const contentService = new ContentService();
