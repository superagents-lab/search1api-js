import type { RequestOptions } from './types.js';

/**
 * The Social Media API (`/social`) and the E-commerce API (`/ecommerce`):
 * `GET /{category}/{platform}/{endpoint}` with the parameters in the query
 * string.
 *
 * `SOCIAL_CATALOG` and `ECOMMERCE_CATALOG` below are the one list of what
 * exists. The platform and endpoint unions, the parameter and `data` types,
 * and the `client.social.*` / `client.ecommerce.*` methods are all derived
 * from them: to add or change an endpoint, edit its catalog line.
 */

// ── Response ────────────────────────────────────────────────────────────────

export type PlatformCategory = 'social' | 'ecommerce';

export interface PlatformPagination {
  /** Send as `cursor` for the next page; null on the last page. */
  next_cursor: string | null;
  has_more: boolean;
}

/** Answer of every Social Media API and E-commerce API endpoint. */
export interface PlatformDataResponse<
  Data = Record<string, unknown>,
  Platform extends string = string,
  Endpoint extends string = string,
> {
  success: true;
  platform: Platform;
  endpoint: Endpoint;
  /** One object under a key such as `profile` or `product`, or a list in `items`. */
  data: Data;
  /** List endpoints only. */
  pagination?: PlatformPagination;
  /** Credits charged for this request; 0 for an empty list. */
  credits_used: number;
  request_id: string;
}

/**
 * `APIStatusError.type` of an error answered by one of these endpoints:
 * `invalid_params` (400), `not_found` (404: the account, post or product does
 * not exist or is private), `unknown_endpoint` (404) or
 * `upstream_unavailable` (502: retry later). Errors are never charged.
 */
export type PlatformErrorType =
  | 'invalid_params'
  | 'not_found'
  | 'unknown_endpoint'
  | 'upstream_unavailable';

/** `data` of a list endpoint. Some lists add fields that describe the list. */
export interface PlatformList<Item> {
  items: Item[];
  [key: string]: unknown;
}

// ── Standard shapes ─────────────────────────────────────────────────────────
// Fields without a value are left out, never null. Timestamps are ISO 8601
// UTC and counts are integers. Platform-specific extras arrive as additional
// snake_case keys.

/** One X trending topic (GET /social/x/trends). */
export interface XTrend {
  rank: number;
  name: string;
  /** X search for the topic. */
  url?: string;
  /** Such as "Sports · Trending", when X gives one. */
  category?: string;
  post_count?: number;
}

export interface PlatformAuthor {
  id?: string;
  handle?: string;
  name?: string;
  avatar?: string;
  verified?: boolean;
  [key: string]: unknown;
}

export interface PlatformMedia {
  type?: 'image' | 'video' | 'audio';
  url?: string;
  thumbnail?: string;
  width?: number;
  height?: number;
  duration_seconds?: number;
  [key: string]: unknown;
}

/** An account, page or channel. */
export interface SocialProfile {
  id?: string;
  handle?: string;
  name?: string;
  bio?: string;
  url?: string;
  avatar?: string;
  verified?: boolean;
  private?: boolean;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
  likes_count?: number;
  external_links?: string[];
  location?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface SocialPost {
  id?: string;
  url?: string;
  /** Platforms with titled posts, such as Reddit. */
  title?: string;
  text?: string;
  created_at?: string;
  author?: PlatformAuthor;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
  view_count?: number;
  media?: PlatformMedia[];
  hashtags?: string[];
  language?: string;
  [key: string]: unknown;
}

export interface SocialVideo {
  id?: string;
  url?: string;
  title?: string;
  description?: string;
  created_at?: string;
  author?: PlatformAuthor;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
  view_count?: number;
  duration_seconds?: number;
  thumbnail?: string;
  media?: PlatformMedia[];
  hashtags?: string[];
  language?: string;
  [key: string]: unknown;
}

export interface SocialComment {
  id?: string;
  text?: string;
  created_at?: string;
  author?: PlatformAuthor;
  like_count?: number;
  reply_count?: number;
  [key: string]: unknown;
}

export interface VideoTranscriptItem {
  start_seconds?: number;
  duration_seconds?: number;
  text: string;
}

export interface VideoTranscript {
  language: string;
  /** The whole transcript as one string. */
  text: string;
  items: VideoTranscriptItem[];
  [key: string]: unknown;
}

export interface ProductPrice {
  amount?: number;
  /** ISO 4217 code, such as `USD`. */
  currency?: string;
  /** The price as the store shows it, such as `$19.99`. */
  raw?: string;
  [key: string]: unknown;
}

export interface ProductSeller {
  name?: string;
  url?: string;
  rating?: number;
  [key: string]: unknown;
}

export interface Product {
  id?: string;
  url?: string;
  title?: string;
  brand?: string;
  price?: ProductPrice;
  original_price?: ProductPrice;
  rating?: number;
  reviews_count?: number;
  images?: string[];
  availability?: string;
  seller?: ProductSeller;
  description?: string;
  features?: string[];
  specifications?: Record<string, unknown>;
  variants?: unknown[];
  categories?: string[];
  [key: string]: unknown;
}

/** One row of a product search or of a product list. */
export interface ProductSearchItem {
  position?: number;
  id?: string;
  url?: string;
  title?: string;
  price?: ProductPrice;
  original_price?: ProductPrice;
  rating?: number;
  reviews_count?: number;
  image?: string;
  sponsored?: boolean;
  badges?: string[];
  [key: string]: unknown;
}

export interface ProductReview {
  id?: string;
  title?: string;
  text?: string;
  rating?: number;
  /** The reviewer's display name. */
  author?: string;
  created_at?: string;
  verified?: boolean;
  [key: string]: unknown;
}

/** One seller's offer for a product. */
export interface ProductOffer {
  position?: number;
  price?: ProductPrice;
  condition?: string;
  seller?: ProductSeller;
  [key: string]: unknown;
}

export interface SearchSuggestion {
  query: string;
}

// ── Parameters ──────────────────────────────────────────────────────────────

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** `T` with at least one of its keys present. */
type AtLeastOne<T> = {
  [K in keyof T]-?: Simplify<Required<Pick<T, K>> & Partial<Omit<T, K>>>;
}[keyof T];

interface Lookup {
  /** Account handle, with or without a leading `@`. */
  handle: string;
  /** Public URL of the object on the platform. */
  url: string;
  /** The platform's own ID, such as a post ID, video ID or ASIN. */
  id: string;
  /** Search phrase. */
  query: string;
  /** Subreddit name, with or without the `r/` prefix. */
  name: string;
}

/** Send `handle` or `url`. */
export type HandleOrUrl = AtLeastOne<Pick<Lookup, 'handle' | 'url'>>;
/** Send `url` or `id`. */
export type UrlOrId = AtLeastOne<Pick<Lookup, 'url' | 'id'>>;
/** Send `handle`, `url` or `id`. */
export type HandleUrlOrId = AtLeastOne<Pick<Lookup, 'handle' | 'url' | 'id'>>;
/** Send `query`, or the `url` of a search results page. */
export type QueryOrUrl = AtLeastOne<Pick<Lookup, 'query' | 'url'>>;
/** Send `name` or `url`. */
export type NameOrUrl = AtLeastOne<Pick<Lookup, 'name' | 'url'>>;

export interface CursorParams {
  /** `pagination.next_cursor` of the previous page. */
  cursor?: string;
}

export interface PageParams {
  /** Page number, starting at 1. */
  page?: number;
  /** Alias of `page`: `pagination.next_cursor` of the previous page. */
  cursor?: string;
}

export interface CountryParams {
  /** Two-letter country code of the store's marketplace. Defaults to `us`. */
  country?: string;
}

export type RedditTime = 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';

// ── Catalog ─────────────────────────────────────────────────────────────────

/**
 * One catalog entry. It carries types only (the query parameters the endpoint
 * takes and the `data` it answers); nothing is stored at runtime.
 */
export interface PlatformEndpoint<Params, Data> {
  readonly params?: Params;
  readonly data?: Data;
}

const endpoint = <Params, Data = Record<string, unknown>>(): PlatformEndpoint<
  Params,
  Data
> => ({});

export const SOCIAL_CATALOG = {
  x: {
    search: endpoint<
      { query: string; sort?: 'latest' | 'top' } & CursorParams,
      PlatformList<SocialPost>
    >(),
    profile: endpoint<HandleOrUrl, { profile: SocialProfile }>(),
    'user/posts': endpoint<
      HandleOrUrl & CursorParams,
      PlatformList<SocialPost>
    >(),
    post: endpoint<UrlOrId, { post: SocialPost }>(),
    'post/replies': endpoint<
      UrlOrId & CursorParams,
      PlatformList<SocialPost>
    >(),
    /** The author's own chain of posts through the given one, oldest first. */
    'post/thread': endpoint<UrlOrId, PlatformList<SocialPost>>(),
    /** X's current trending topics; worldwide when neither param is given. */
    trends: endpoint<
      { country?: string; woeid?: number },
      PlatformList<XTrend> & {
        location?: { name?: string; woeid?: number };
        as_of?: string;
      }
    >(),
  },
  instagram: {
    /** Accounts by name or username: one page of up to 20, no cursor. */
    search: endpoint<{ query: string }, PlatformList<SocialProfile>>(),
    /** Public reels by keyword. */
    'reels/search': endpoint<
      { query: string } & CursorParams,
      PlatformList<SocialPost>
    >(),
    profile: endpoint<HandleOrUrl, { profile: SocialProfile }>(),
    'user/posts': endpoint<
      HandleOrUrl & CursorParams,
      PlatformList<SocialPost>
    >(),
    /** `id` is the post shortcode. Media URLs are not included. */
    post: endpoint<UrlOrId, { post: SocialPost }>(),
    /** One page of comments; there is no cursor. */
    'post/comments': endpoint<UrlOrId, PlatformList<SocialComment>>(),
  },
  facebook: {
    profile: endpoint<HandleUrlOrId, { profile: SocialProfile }>(),
    'profile/posts': endpoint<
      HandleUrlOrId & CursorParams,
      PlatformList<SocialPost>
    >(),
  },
  tiktok: {
    profile: endpoint<HandleOrUrl, { profile: SocialProfile }>(),
    /** With `id`, the author's `handle` may be sent too. */
    video: endpoint<UrlOrId & { handle?: string }, { video: SocialVideo }>(),
  },
  youtube: {
    /** One page of results; there is no cursor. */
    search: endpoint<
      { query: string; time?: 'day' | 'week' | 'month' | 'year' },
      PlatformList<SocialVideo>
    >(),
    channel: endpoint<HandleUrlOrId, { channel: SocialProfile }>(),
    video: endpoint<UrlOrId, { video: SocialVideo }>(),
    'video/transcript': endpoint<
      UrlOrId & {
        /** Transcript language code. Defaults to `en`. */
        language?: string;
      },
      { transcript: VideoTranscript }
    >(),
    /** A comment's `replies_cursor` also goes in `cursor`. */
    'video/comments': endpoint<
      UrlOrId & CursorParams,
      PlatformList<SocialComment>
    >(),
  },
  reddit: {
    search: endpoint<
      {
        query: string;
        sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
        /** Implies `sort: 'top'`. */
        time?: RedditTime;
      } & CursorParams,
      PlatformList<SocialPost>
    >(),
    subreddit: endpoint<
      NameOrUrl & {
        sort?: 'hot' | 'new' | 'top' | 'rising';
        time?: RedditTime;
      } & CursorParams,
      PlatformList<SocialPost>
    >(),
    /** The post with its comments in Reddit's default order. */
    post: endpoint<
      { url: string },
      { post: SocialPost; comments: SocialComment[] }
    >(),
    'post/comments': endpoint<
      {
        url: string;
        sort?: 'best' | 'top' | 'new' | 'controversial' | 'old' | 'qa';
      } & CursorParams,
      PlatformList<SocialComment>
    >(),
  },
};

export const ECOMMERCE_CATALOG = {
  amazon: {
    search: endpoint<
      {
        query: string;
        sort?:
          | 'relevance'
          | 'price_asc'
          | 'price_desc'
          | 'rating'
          | 'newest'
          | 'best_sellers';
      } & CountryParams &
        PageParams,
      PlatformList<ProductSearchItem>
    >(),
    /** United States marketplace only. */
    'search/suggestions': endpoint<
      { query: string },
      PlatformList<SearchSuggestion>
    >(),
    /** `id` is the ASIN. */
    product: endpoint<UrlOrId & CountryParams, { product: Product }>(),
    'product/offers': endpoint<
      UrlOrId & CountryParams,
      PlatformList<ProductOffer>
    >(),
    /** Without `category` or `url`, the store-wide list. */
    bestsellers: endpoint<
      {
        /** Department ID such as `electronics`, a node ID, or `department/node`. */
        category?: string;
        /** URL of a Best Sellers page. */
        url?: string;
        type?:
          | 'bestsellers'
          | 'new_releases'
          | 'movers_and_shakers'
          | 'most_wished_for'
          | 'most_gifted';
      } & CountryParams &
        PageParams,
      PlatformList<ProductSearchItem>
    >(),
  },
  walmart: {
    search: endpoint<
      QueryOrUrl & PageParams,
      PlatformList<ProductSearchItem>
    >(),
    product: endpoint<UrlOrId, { product: Product }>(),
    'product/reviews': endpoint<
      UrlOrId & { sort?: 'relevance' | 'newest' } & PageParams,
      PlatformList<ProductReview>
    >(),
  },
  ebay: {
    search: endpoint<
      QueryOrUrl & CountryParams & PageParams,
      PlatformList<ProductSearchItem>
    >(),
    product: endpoint<UrlOrId & CountryParams, { product: Product }>(),
  },
  etsy: {
    search: endpoint<
      { query: string } & PageParams,
      PlatformList<ProductSearchItem>
    >(),
    product: endpoint<UrlOrId, { product: Product }>(),
  },
  flipkart: {
    search: endpoint<
      QueryOrUrl & PageParams,
      PlatformList<ProductSearchItem>
    >(),
    product: endpoint<{ url: string }, { product: Product }>(),
  },
  myntra: {
    search: endpoint<QueryOrUrl, PlatformList<ProductSearchItem>>(),
    product: endpoint<{ url: string }, { product: Product }>(),
  },
  google_shopping: {
    search: endpoint<
      {
        query: string;
        /** Language code, such as `en` or `de`. */
        language?: string;
      } & CountryParams &
        PageParams,
      PlatformList<ProductSearchItem>
    >(),
  },
  wayfair: {
    product: endpoint<{ url: string }, { product: Product }>(),
  },
};

// ── Types derived from the catalog ──────────────────────────────────────────

export type SocialCatalog = typeof SOCIAL_CATALOG;
export type EcommerceCatalog = typeof ECOMMERCE_CATALOG;

export type SocialPlatform = keyof SocialCatalog;
export type EcommercePlatform = keyof EcommerceCatalog;

/** The endpoints of one social platform, or of all of them. */
export type SocialEndpoint<P extends SocialPlatform = SocialPlatform> =
  P extends SocialPlatform ? keyof SocialCatalog[P] : never;
/** The endpoints of one store, or of all of them. */
export type EcommerceEndpoint<P extends EcommercePlatform = EcommercePlatform> =
  P extends EcommercePlatform ? keyof EcommerceCatalog[P] : never;

type ParamsOf<Entry> =
  Entry extends PlatformEndpoint<infer Params, unknown> ? Params : never;
type DataOf<Entry> =
  Entry extends PlatformEndpoint<unknown, infer Data> ? Data : never;

/** Query parameters of `/social/{P}/{E}`. */
export type SocialParams<
  P extends SocialPlatform,
  E extends keyof SocialCatalog[P],
> = ParamsOf<SocialCatalog[P][E]>;
/** `data` of `/social/{P}/{E}`. */
export type SocialData<
  P extends SocialPlatform,
  E extends keyof SocialCatalog[P],
> = DataOf<SocialCatalog[P][E]>;
export type SocialResponse<
  P extends SocialPlatform,
  E extends keyof SocialCatalog[P] & string,
> = PlatformDataResponse<SocialData<P, E>, P, E>;

/** Query parameters of `/ecommerce/{P}/{E}`. */
export type EcommerceParams<
  P extends EcommercePlatform,
  E extends keyof EcommerceCatalog[P],
> = ParamsOf<EcommerceCatalog[P][E]>;
/** `data` of `/ecommerce/{P}/{E}`. */
export type EcommerceData<
  P extends EcommercePlatform,
  E extends keyof EcommerceCatalog[P],
> = DataOf<EcommerceCatalog[P][E]>;
export type EcommerceResponse<
  P extends EcommercePlatform,
  E extends keyof EcommerceCatalog[P] & string,
> = PlatformDataResponse<EcommerceData<P, E>, P, E>;

/** `params` is optional only when the endpoint requires none. */
type EndpointArgs<Entry> =
  {} extends ParamsOf<Entry>
    ? [params?: ParamsOf<Entry>, requestOptions?: RequestOptions]
    : [params: ParamsOf<Entry>, requestOptions?: RequestOptions];

/** `user/posts` -> `userPosts`, `google_shopping` -> `googleShopping`. */
type CamelCase<Name extends string> = Name extends `${infer Head}/${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : Name extends `${infer Head}_${infer Tail}`
    ? `${Head}${Capitalize<CamelCase<Tail>>}`
    : Name;

type AnyCatalog = Record<
  string,
  Record<string, PlatformEndpoint<unknown, unknown>>
>;

/** `client.social(platform, endpoint, params)`. */
export interface PlatformCall<Catalog> {
  <P extends keyof Catalog & string, E extends keyof Catalog[P] & string>(
    platform: P,
    endpoint: E,
    ...args: EndpointArgs<Catalog[P][E]>
  ): Promise<PlatformDataResponse<DataOf<Catalog[P][E]>, P, E>>;
}

/** `client.social.x.userPosts(params)`: one method per catalog entry. */
export type PlatformNamespaces<Catalog> = {
  readonly [P in keyof Catalog & string as CamelCase<P>]: {
    readonly [E in keyof Catalog[P] & string as CamelCase<E>]: (
      ...args: EndpointArgs<Catalog[P][E]>
    ) => Promise<PlatformDataResponse<DataOf<Catalog[P][E]>, P, E>>;
  };
};

export type SocialAPI = PlatformCall<SocialCatalog> &
  PlatformNamespaces<SocialCatalog>;
export type EcommerceAPI = PlatformCall<EcommerceCatalog> &
  PlatformNamespaces<EcommerceCatalog>;

// ── Runtime ─────────────────────────────────────────────────────────────────

export type PlatformQuery = Record<
  string,
  string | number | boolean | null | undefined
>;

/** Sends one request; supplied by the client. */
export type PlatformRequest = (
  platform: string,
  endpoint: string,
  params?: PlatformQuery,
  requestOptions?: RequestOptions
) => Promise<unknown>;

function camelCase(name: string): string {
  return name.replace(/[/_]+(.)/g, (_match, letter: string) =>
    letter.toUpperCase()
  );
}

/**
 * The callable `client.social` / `client.ecommerce` object: the generic call
 * itself, with one namespace per platform and one method per endpoint of the
 * catalog.
 */
export function createPlatformApi<Catalog extends AnyCatalog>(
  catalog: Catalog,
  request: PlatformRequest
): PlatformCall<Catalog> & PlatformNamespaces<Catalog> {
  const call: PlatformRequest = (platform, endpoint, params, requestOptions) =>
    request(platform, endpoint, params, requestOptions);
  const namespaces = Object.fromEntries(
    Object.entries(catalog).map(([platform, endpoints]) => [
      camelCase(platform),
      Object.fromEntries(
        Object.keys(endpoints).map((name) => [
          camelCase(name),
          (params?: PlatformQuery, requestOptions?: RequestOptions) =>
            request(platform, name, params, requestOptions),
        ])
      ),
    ])
  );
  return Object.assign(call, namespaces) as unknown as PlatformCall<Catalog> &
    PlatformNamespaces<Catalog>;
}
