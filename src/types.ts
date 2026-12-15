export type JsonPrimitive = boolean | number | string | null;
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export type TimeRange = 'day' | 'week' | 'month' | 'year';

export type SearchEngine =
  | 'google'
  | 'bing'
  | 'bingcn'
  | 'duckduckgo'
  | 'yahoo'
  | 'yandex'
  | 'youtube'
  | 'x'
  | 'reddit'
  | 'github'
  | 'arxiv'
  | 'wechat'
  | 'bilibili'
  | 'imdb'
  | 'wikipedia'
  | 'grokipedia'
  | 'baidu'
  | '360'
  | 'quark';

export type NewsEngine =
  | 'google'
  | 'bing'
  | 'duckduckgo'
  | 'yahoo'
  | 'hackernews'
  | 'reuters';

export interface SearchOptions {
  searchService?: SearchEngine;
  maxResults?: number;
  /** Native SERP page (1-100). Only `bing`, `bingcn`, `baidu`, and `grokipedia` paginate; other engines ignore it. */
  page?: number;
  crawlResults?: number;
  image?: boolean;
  includeSites?: string[];
  excludeSites?: string[];
  language?: string;
  timeRange?: TimeRange;
}

export interface SearchRequest extends SearchOptions {
  query: string;
}

export interface NewsOptions {
  searchService?: NewsEngine;
  maxResults?: number;
  crawlResults?: number;
  image?: boolean;
  includeSites?: string[];
  excludeSites?: string[];
  language?: string;
  timeRange?: TimeRange;
}

export interface NewsRequest extends NewsOptions {
  query: string;
}

export interface SearchParameters {
  query: string;
  search_service?: SearchEngine;
  max_results: number;
  page?: number;
  crawl_results: number;
  image: boolean;
  include_sites: string[];
  exclude_sites: string[];
  language?: string;
  time_range?: TimeRange;
}

export interface NewsParameters
  extends Omit<SearchParameters, 'search_service' | 'page'> {
  search_service?: NewsEngine;
}

export interface SearchResultMetadata {
  /** GitHub: result type, repository stars/language, or thread comments. */
  kind?: 'repo' | 'issue' | 'pr' | 'discussion';
  stars?: number;
  language?: string;
  /** GitHub threads and Hacker News news results. */
  num_comments?: number;
  /** Hacker News: votes and submitted article URL; link is the discussion. */
  points?: number;
  story_url?: string;
  [key: string]: unknown;
}

export interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  content?: string;
  /** ISO 8601 (`YYYY-MM-DD` or `YYYY-MM-DDTHH:MM:SSZ`); omitted when the source exposes no date. */
  published_date?: string;
  metadata?: SearchResultMetadata;
  [key: string]: unknown;
}

export interface SearchResponse {
  searchParameters: SearchParameters;
  results: SearchResult[];
  images?: string[];
}

export interface NewsResponse {
  searchParameters: NewsParameters;
  results: SearchResult[];
  images?: string[];
}

export interface AskIntent {
  /** Keywords sent to the engines, with platform and time phrases removed. */
  search_query: string;
  /** Engines searched. */
  sources: string[];
  time_range: TimeRange | null;
}

export interface AskResult {
  title: string;
  link: string;
  snippet: string;
  published_date?: string;
  /** Engine that returned the result. */
  source: string;
  /** Relevance to the query, 0.5-1 with two decimals. */
  relevance: number;
}

export interface AskResponse {
  query: string;
  intent: AskIntent;
  results: AskResult[];
  /** Engines that failed while others completed. The request is still charged. */
  errors: Array<{ source: string; message: string }>;
}

export interface MapsLocation {
  latitude: number;
  longitude: number;
  /** Map zoom, 3-30. The API defaults to 14. */
  zoom?: number;
}

export interface MapsOptions {
  /** Two-letter country code. The API defaults to `us`. */
  country?: string;
  /** Result language, such as `en`, `de` or `zh-CN`. The API defaults to `en`. */
  language?: string;
  /** Search around this point. Required when `page` is greater than 1. */
  location?: MapsLocation;
  /** Google Maps page, 1-6. Each page is a separate, separately billed request. */
  page?: number;
  /** Places to return from the page, 1-20. Fewer places do not lower the price. */
  maxResults?: number;
}

export interface MapsParameters {
  query: string;
  country: string;
  language: string;
  location?: Required<MapsLocation>;
  page: number;
  max_results: number;
}

export interface MapsPlace {
  /** Position in the requested Google Maps page. Gaps can remain after filtering. */
  position: number;
  name: string;
  place_id: string;
  maps_url: string;
  address?: string;
  phone?: string;
  website?: string;
  thumbnail?: string;
  category?: string;
  categories?: string[];
  rating?: number;
  review_count?: number;
  coordinates?: { latitude: number; longitude: number };
  opening_hours?: Partial<
    Record<
      | 'monday'
      | 'tuesday'
      | 'wednesday'
      | 'thursday'
      | 'friday'
      | 'saturday'
      | 'sunday',
      string
    >
  >;
  /** Source display text for the current opening state. */
  open_state?: string;
  /** Source display text for the price range. */
  price?: string;
  description?: string;
}

export interface MapsResponse {
  searchParameters: MapsParameters;
  results: MapsPlace[];
}

export type FeedbackCategory = 'bug' | 'feature_request' | 'docs' | 'other';

export interface FeedbackOptions {
  /** The task you were trying to complete. */
  intent?: string;
  category?: FeedbackCategory;
  /** The original problem request's `x-search1api-request-id`, if available. */
  requestId?: string;
  agent?: {
    name?: string;
    model?: string;
  };
}

export interface FeedbackResponse {
  id: string;
  status: 'new';
}

export interface BatchItem<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    statusCode: number;
  };
  cost: number;
}

export interface BatchSummary {
  total: number;
  successful: number;
  failed: number;
  totalCost: number;
}

export interface BatchResponse<T> {
  results: BatchItem<T>[];
  summary: BatchSummary;
}

export interface CrawlHighlightsOptions {
  /** What to look for on the page, 1-1000 characters. */
  query: string;
  /** Also return the whole page in `content`. Defaults to false. Sent as `include_content`. */
  includeContent?: boolean;
}

export interface CrawlSummaryOptions {
  /**
   * What the summary should focus on and how it should read (length,
   * format, language), up to 4000 characters. Without it: an overview
   * sentence and up to 6 key points.
   */
  prompt?: string;
  /** Also return the whole page in `content`. Defaults to false. Sent as `include_content`. */
  includeContent?: boolean;
}

export interface CrawlOptions {
  enableFallback?: boolean;
  /**
   * Return only the passages of the page that answer `highlights.query`,
   * copied verbatim in page order, in `results.highlights`. 2 extra credits
   * per page, charged only when highlights are returned.
   */
  highlights?: CrawlHighlightsOptions;
  /**
   * Return a short model-written summary of the page in `results.summary`.
   * Pass `{}` for the default summary. 2 extra credits per page, charged
   * only when the summary is returned.
   */
  summary?: CrawlSummaryOptions;
}

export interface CrawlRequest extends CrawlOptions {
  url: string;
}

export interface CrawlResult {
  title: string;
  link: string;
  /** The page as Markdown. Left out when `highlights` or `summary` was requested, unless that option's `includeContent` is true. */
  content?: string;
  /** With `highlights`: the relevant passages, verbatim, in page order. Empty when nothing is relevant. */
  highlights?: string[];
  /** Set when highlights could not be built; `content` then carries the full page and highlights are not charged. */
  highlights_error?: string;
  /** With `summary`: a short summary of the page. */
  summary?: string;
  /** Set when the summary could not be written; `content` then carries the full page and the summary is not charged. */
  summary_error?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface CrawlResponse {
  crawlParameters: { url: string };
  results: CrawlResult;
}

export type ScreenshotFormat = 'png' | 'jpeg' | 'webp';
export type ScreenshotWaitUntil =
  | 'domcontentloaded'
  | 'load'
  | 'networkidle';

export interface ScreenshotViewport {
  width?: number;
  height?: number;
  deviceScaleFactor?: number;
}

export type TweetBackground =
  | 'none'
  | 'light'
  | 'dark'
  | 'sunset'
  | 'ocean'
  | 'forest'
  | 'candy';

/** Options for X (Twitter) post URLs, which are drawn as a post card. */
export interface TweetCardOptions {
  /** `false` captures x.com in the browser instead of drawing a card. */
  enabled?: boolean;
  /** Card theme; defaults to `colorScheme`. */
  theme?: 'light' | 'dark';
  /** Card width in CSS pixels, 300-1000 (default 550). */
  width?: number;
  /** Pixel density, 1-3 (default 2). */
  scale?: number;
  /** Background around the card (default `none`). */
  background?: TweetBackground;
  /** Show reply, repost, like and view counts (default true). */
  showMetrics?: boolean;
}

export interface ScreenshotOptions {
  format?: ScreenshotFormat;
  fullPage?: boolean;
  viewport?: ScreenshotViewport;
  waitUntil?: ScreenshotWaitUntil;
  waitForSelector?: string;
  selector?: string;
  delayMs?: number;
  timeoutMs?: number;
  quality?: number;
  omitBackground?: boolean;
  colorScheme?: 'light' | 'dark';
  animations?: 'disabled' | 'allow';
  /** Card options used when `url` is an X post (x.com or twitter.com /status/ link). */
  tweet?: TweetCardOptions;
}

export interface ScreenshotResponse {
  data: Uint8Array;
  contentType: string;
  requestId?: string;
}

export interface SitemapOptions {
  type?: 'sitemap' | 'all';
}

export interface SitemapResponse {
  links: string[];
}

export interface TrendingOptions {
  maxResults?: number;
  /** `x` only: two-letter country code such as `US`; worldwide when omitted. */
  country?: string;
  /** `x` only: Yahoo WOEID of a country or city; wins over `country`. */
  woeid?: number;
}

export interface TrendingResult {
  title: string;
  url: string;
  description?: string | null;
}

export interface TrendingResponse {
  trendingParameters: {
    search_service: string;
    max_results?: number;
    country?: string;
    woeid?: number;
  };
  results: TrendingResult[];
}

/** Shape of the extract result: your JSON Schema, wrapped. */
export interface ExtractResponseFormat {
  type: 'json_schema';
  /** The JSON Schema the result must follow (the schema itself, not `{ name, schema }`). */
  json_schema: Record<string, JsonValue>;
}

export interface ExtractOptions {
  /** What to extract from the page, in natural language. Must not be blank. */
  prompt: string;
  /** Sent as `response_format`. */
  responseFormat: ExtractResponseFormat;
}

export interface ExtractResponse<T = JsonValue> {
  success: true;
  extractParameters: { url: string };
  results: T;
}

export type DeepcrawlFormat = 'zip' | 'json';

export interface DeepcrawlOptions {
  type?: 'sitemap' | 'all';
  /** Pages to crawl, 1-1000. The API defaults to 1000. Applied after the path rules, in discovery order. */
  maxPages?: number;
  /**
   * Only crawl URLs whose path matches one of these rules (up to 20, each 1-200
   * characters). A rule without `*` is a path prefix on segment boundaries:
   * `/docs` matches `/docs/api` but not `/docsearch`. A rule with `*` must match
   * the whole path, and `*` matches any characters including `/`.
   */
  includePaths?: string[];
  /** Skip URLs whose path matches one of these rules, same syntax as `includePaths`. Exclusion wins. */
  excludePaths?: string[];
  /** `zip` (the API default) returns `zipUrl`; `json` returns `pages` and `resultUrl`. */
  format?: DeepcrawlFormat;
}

export interface DeepcrawlAcceptedResponse {
  taskId: string;
  status: 'queued' | string;
}

export type DeepcrawlStatus =
  | 'queued'
  | 'waiting'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'not_found';

export interface DeepcrawlStats {
  /** Links found on the site. */
  discovered: number;
  /** Links that passed `includePaths` / `excludePaths`. */
  matched: number;
  /** Matched links left out by `maxPages`. */
  skipped: number;
  crawled: number;
  failed: number;
}

export interface DeepcrawlFailedPage {
  url: string;
  error: string;
}

export interface DeepcrawlPage {
  url: string;
  title: string | null;
  /** Page body as Markdown. */
  content: string;
}

export interface DeepcrawlStatusResponse {
  taskId: string;
  status?: DeepcrawlStatus | string;
  success?: boolean;
  message?: string;
  error?: string | null;
  r2Key?: string;
  /** `format: 'zip'` result. */
  zipUrl?: string | null;
  format?: DeepcrawlFormat;
  /** Page counts once the task has finished. */
  stats?: DeepcrawlStats;
  /** Pages that could not be crawled. */
  failed?: DeepcrawlFailedPage[];
  /** `format: 'json'` only: URL of the JSON file `{ pages, failed }`. */
  resultUrl?: string | null;
  /** `format: 'json'` only, in discovery order. Omitted when the result exceeds 5 MB; download `resultUrl` instead. */
  pages?: DeepcrawlPage[];
  [key: string]: unknown;
}

export interface WaitForDeepcrawlOptions {
  pollIntervalMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface UsageResponse {
  usage: number;
  user_id: string | null;
  credential_type: 'api_key' | 'oauth' | string;
  client_id: string | null;
}

export interface HealthResponse {
  status: string;
  timestamp?: string;
  version?: string;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  maxRetries?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface Search1APIOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export interface ApiErrorBody {
  ok?: false;
  /**
   * A short label of the status, or `{ type, message }` on errors answered by
   * the Social Media API and the E-commerce API.
   */
  error?: string | { type?: string; message?: string };
  message?: string;
  errors?: Array<{
    field?: string;
    message: string;
    code?: string;
  }>;
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  [key: string]: unknown;
}

export interface DatasetQueryOptions {
  /** Maximum facts to return, 1-10 (default 5). */
  maxResults?: number;
}

export interface DatasetSource {
  /** Source family, for example guide, reddit or x. */
  source: string;
  site: string | null;
  url: string;
}

export interface DatasetFact {
  id: string;
  /** The verified fact, as one short statement. */
  fact: string;
  /** The question this fact answers. */
  question: string;
  /** Probability, 0-1, that this fact answers the query. */
  relevance: number;
  /** How well the sources support the fact, 0-1. */
  confidence: number;
  /** Number of independent sources that state this fact. */
  corroborated_by: number;
  contested: boolean;
  conflicting_claims: string[];
  sources: DatasetSource[];
  attributes: Record<string, unknown>;
  updated_at: string;
}

export interface DatasetQueryResponse {
  dataset: string;
  query: string;
  /** English translation used for matching, for non-English queries. */
  query_en?: string;
  /** Whether the best fact answers the query; only answered queries are charged. */
  found: boolean;
  results: DatasetFact[];
}

export interface DatasetInfo {
  dataset: string;
  title: string;
  description: string;
  fact_count: number;
  updated_at: string;
  stats?: {
    by_type: Record<string, number>;
    by_source: Record<string, number>;
    multi_source_facts: number;
    contested_facts: number;
  };
}

export interface DatasetListResponse {
  datasets: DatasetInfo[];
}
