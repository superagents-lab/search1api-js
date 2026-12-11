import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  AuthenticationError,
  BadRequestError,
  InternalServerError,
  NotFoundError,
  PaymentRequiredError,
  RateLimitError,
  Search1API,
  Search1APIConfigurationError,
} from '../src/index.js';
import type {
  EcommerceEndpoint,
  EcommerceParams,
  EcommercePlatform,
  Product,
  ProductSearchItem,
  SocialComment,
  SocialData,
  SocialEndpoint,
  SocialParams,
  SocialPlatform,
  SocialPost,
  SocialProfile,
  SocialResponse,
  VideoTranscript,
} from '../src/index.js';
import { ECOMMERCE_CATALOG, SOCIAL_CATALOG } from '../src/platforms.js';

function jsonResponse(body: unknown, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function envelope(
  platform: string,
  endpoint: string,
  data: unknown,
  extra = {}
) {
  return {
    success: true,
    platform,
    endpoint,
    data,
    credits_used: 1,
    request_id: 'req_1',
    ...extra,
  };
}

function mockClient(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const client = new Search1API({
    apiKey: 'test-key',
    fetch,
    maxRetries: 0,
  });
  const request = (index = 0) => {
    const [url, init] = fetch.mock.calls[index] as [URL, RequestInit];
    return { url, init };
  };
  return { client, fetch, request };
}

const camelCase = (name: string) =>
  name
    .split(/[/_]/)
    .map((part, index) =>
      index === 0 ? part : part[0].toUpperCase() + part.slice(1)
    )
    .join('');

describe('Social Media API and E-commerce API', () => {
  it('sends a generic call as GET with the params in the query string', async () => {
    const body = envelope(
      'x',
      'user/posts',
      {
        items: [{ id: '20', text: 'just setting up my twttr', like_count: 5 }],
      },
      { pagination: { next_cursor: 'abc', has_more: true } }
    );
    const { client, fetch, request } = mockClient(jsonResponse(body));

    const response = await client.social('x', 'user/posts', {
      handle: 'jack',
      cursor: undefined,
    });

    expect(response).toEqual(body);
    expect(response.data.items[0].like_count).toBe(5);
    expect(response.pagination?.next_cursor).toBe('abc');
    expect(fetch).toHaveBeenCalledOnce();
    const { url, init } = request();
    expect(url.toString()).toBe(
      'https://api.search1api.com/social/x/user/posts?handle=jack'
    );
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer test-key');
    expect(headers.has('content-type')).toBe(false);
  });

  it('reads X trends with a country or woeid', async () => {
    const body = envelope('x', 'trends', {
      location: { name: 'United States', woeid: 23424977 },
      as_of: '2026-12-11T15:56:39Z',
      items: [{ rank: 1, name: 'Punch', url: 'https://x.com/search?q=Punch', category: 'Trending' }],
    });
    const { client, request } = mockClient(jsonResponse(body));
    const response = await client.social('x', 'trends', { woeid: 23424977 });
    expect(response.data.items[0].rank).toBe(1);
    expect(request().url.toString()).toBe(
      'https://api.search1api.com/social/x/trends?woeid=23424977'
    );
  });

  it('sends namespace calls to the same paths', async () => {
    const { client, request } = mockClient(
      jsonResponse(envelope('x', 'profile', { profile: { handle: 'nasa' } })),
      jsonResponse(
        envelope('youtube', 'video/transcript', {
          transcript: { language: 'en', text: 'hi', items: [{ text: 'hi' }] },
        })
      ),
      jsonResponse(envelope('amazon', 'product', { product: { id: 'B0C' } })),
      jsonResponse(envelope('amazon', 'search', { items: [] })),
      jsonResponse(envelope('google_shopping', 'search', { items: [] })),
      jsonResponse(envelope('amazon', 'bestsellers', { items: [] }))
    );

    const profile = await client.social.x.profile({ handle: '@nasa' });
    expect(profile.data.profile.handle).toBe('nasa');
    expect(request(0).url.toString()).toBe(
      'https://api.search1api.com/social/x/profile?handle=%40nasa'
    );

    const transcript = await client.social.youtube.videoTranscript({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      language: 'en',
    });
    expect(transcript.data.transcript.text).toBe('hi');
    expect(request(1).url.pathname).toBe('/social/youtube/video/transcript');
    expect(request(1).url.searchParams.get('url')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    );
    expect(request(1).url.searchParams.get('language')).toBe('en');

    await client.ecommerce.amazon.product({ id: 'B0C', country: 'de' });
    expect(request(2).url.toString()).toBe(
      'https://api.search1api.com/ecommerce/amazon/product?id=B0C&country=de'
    );

    await client.ecommerce.amazon.search({ query: 'usb c hub', page: 2 });
    expect(request(3).url.toString()).toBe(
      'https://api.search1api.com/ecommerce/amazon/search?query=usb+c+hub&page=2'
    );

    await client.ecommerce.googleShopping.search({ query: 'desk lamp' });
    expect(request(4).url.pathname).toBe('/ecommerce/google_shopping/search');

    await client.ecommerce.amazon.bestsellers();
    expect(request(5).url.toString()).toBe(
      'https://api.search1api.com/ecommerce/amazon/bestsellers'
    );
  });

  it.each([
    ['social', SOCIAL_CATALOG],
    ['ecommerce', ECOMMERCE_CATALOG],
  ] as const)(
    'has one %s method per catalog entry',
    async (category, catalog) => {
      const fetch = vi.fn(async () => jsonResponse(envelope('p', 'e', {})));
      const client = new Search1API({ apiKey: 'test-key', fetch });
      const api = client[category] as unknown as Record<
        string,
        Record<string, (params: object) => Promise<unknown>>
      >;

      const paths: string[] = [];
      for (const [platform, endpoints] of Object.entries(catalog)) {
        expect(Object.keys(api[camelCase(platform)]).sort()).toEqual(
          Object.keys(endpoints).map(camelCase).sort()
        );
        for (const endpoint of Object.keys(endpoints)) {
          await api[camelCase(platform)][camelCase(endpoint)]({ url: 'u' });
          paths.push(`/${category}/${platform}/${endpoint}`);
        }
      }

      expect(Object.keys(api).sort()).toEqual(
        Object.keys(catalog).map(camelCase).sort()
      );
      expect(
        (fetch.mock.calls as unknown as [URL][]).map(([url]) => url.pathname)
      ).toEqual(paths);
    }
  );

  it('pages a list by sending pagination.next_cursor as cursor', async () => {
    const { client, request } = mockClient(
      jsonResponse(
        envelope(
          'reddit',
          'subreddit',
          { items: [{ id: 'a' }] },
          {
            pagination: { next_cursor: 'c2', has_more: true },
          }
        )
      ),
      jsonResponse(
        envelope(
          'reddit',
          'subreddit',
          { items: [{ id: 'b' }] },
          {
            pagination: { next_cursor: null, has_more: false },
          }
        )
      )
    );

    const ids: Array<string | undefined> = [];
    let cursor: string | undefined;
    do {
      const page = await client.social.reddit.subreddit({
        name: 'typescript',
        sort: 'top',
        time: 'week',
        cursor,
      });
      ids.push(...page.data.items.map((post) => post.id));
      cursor = page.pagination?.next_cursor ?? undefined;
    } while (cursor);

    expect(ids).toEqual(['a', 'b']);
    expect(request(0).url.search).toBe('?name=typescript&sort=top&time=week');
    expect(request(1).url.searchParams.get('cursor')).toBe('c2');
  });

  it('passes request options through', async () => {
    const { client, request } = mockClient(
      jsonResponse(envelope('x', 'post', { post: { id: '20' } }))
    );

    await client.social.x.post({ id: '20' }, { headers: { 'X-Trace': 't1' } });

    expect(new Headers(request().init.headers).get('x-trace')).toBe('t1');
  });

  it.each([
    ['x', '../usage'],
    ['x', 'profile?handle=a'],
    ['x', '/profile'],
    ['x', 'user//posts'],
    ['..', 'profile'],
    ['x/profile', ''],
    ['x', undefined],
  ])('refuses %j, %j as a path before sending', async (platform, endpoint) => {
    const { client, fetch } = mockClient();
    const untyped = client.social as unknown as (
      platform: unknown,
      endpoint: unknown,
      params: object
    ) => Promise<unknown>;

    await expect(untyped(platform, endpoint, { id: '20' })).rejects.toThrow(
      Search1APIConfigurationError
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'invalid_params', 'one of handle, url is required', BadRequestError],
    [404, 'not_found', 'account not found', NotFoundError],
    [404, 'unknown_endpoint', 'This endpoint does not exist.', NotFoundError],
    [
      502,
      'upstream_unavailable',
      'The data source did not answer. Credits were not charged.',
      InternalServerError,
    ],
  ] as const)(
    'maps a %i %s error',
    async (status, type, message, ErrorClass) => {
      const body = {
        success: false,
        error: { type, message },
        credits_used: 0,
      };
      const { client } = mockClient(jsonResponse(body, status));

      const error = await client
        .social('x', 'profile', { handle: 'nobody' })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ErrorClass);
      expect(error).toMatchObject({ status, type, message, body });
    }
  );

  it.each([
    [401, 'Unauthorized', 'Invalid API key', AuthenticationError],
    [402, 'Payment Required', 'Insufficient credits', PaymentRequiredError],
    [429, 'Too Many Requests', 'Rate limit exceeded', RateLimitError],
  ] as const)(
    'maps a %i gateway error',
    async (status, label, message, ErrorClass) => {
      const { client } = mockClient(
        jsonResponse({ error: label, message, ok: false }, status)
      );

      const error = await client.ecommerce.amazon
        .search({ query: 'usb c hub' })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ErrorClass);
      expect(error).toMatchObject({ status, message });
      expect((error as InstanceType<typeof ErrorClass>).type).toBeUndefined();
    }
  );

  it('uses the status label when a gateway error has no message', async () => {
    const { client } = mockClient(
      jsonResponse({ error: 'Not Found', ok: false }, 404)
    );
    await expect(client.usage()).rejects.toThrow('Not Found');
  });

  it('types platforms, endpoints, params and data from the catalog', () => {
    const client = new Search1API({ apiKey: 'test-key', fetch: vi.fn() });

    expectTypeOf<'x' | 'youtube'>().toMatchTypeOf<SocialPlatform>();
    expectTypeOf<'google_shopping'>().toMatchTypeOf<EcommercePlatform>();
    expectTypeOf<SocialEndpoint<'tiktok'>>().toEqualTypeOf<
      'profile' | 'video'
    >();
    expectTypeOf<'video/transcript'>().toMatchTypeOf<SocialEndpoint>();
    expectTypeOf<EcommerceEndpoint<'wayfair'>>().toEqualTypeOf<'product'>();

    expectTypeOf<{ handle: string }>().toMatchTypeOf<
      SocialParams<'x', 'user/posts'>
    >();
    expectTypeOf<{ url: string; cursor: string }>().toMatchTypeOf<
      SocialParams<'x', 'user/posts'>
    >();
    expectTypeOf<{ cursor: string }>().not.toMatchTypeOf<
      SocialParams<'x', 'user/posts'>
    >();
    expectTypeOf<{ query: string; page: number }>().toMatchTypeOf<
      EcommerceParams<'amazon', 'search'>
    >();

    expectTypeOf<SocialData<'x', 'profile'>>().toEqualTypeOf<{
      profile: SocialProfile;
    }>();
    expectTypeOf<SocialData<'youtube', 'channel'>>().toEqualTypeOf<{
      channel: SocialProfile;
    }>();
    expectTypeOf<SocialData<'reddit', 'post'>>().toEqualTypeOf<{
      post: SocialPost;
      comments: SocialComment[];
    }>();
    expectTypeOf<
      SocialData<'youtube', 'video/transcript'>['transcript']
    >().toEqualTypeOf<VideoTranscript>();

    expectTypeOf(client.social.x.userPosts).returns.resolves.toEqualTypeOf<
      SocialResponse<'x', 'user/posts'>
    >();
    expectTypeOf(client.ecommerce.etsy.search)
      .returns.resolves.toHaveProperty('data')
      .toHaveProperty('items')
      .toEqualTypeOf<ProductSearchItem[]>();
    expectTypeOf(client.ecommerce.amazon.bestsellers).toBeCallableWith();

    // Compiled, never run.
    const accepted = async () => {
      const comments = await client.social('instagram', 'post/comments', {
        id: 'Cabc',
      });
      expectTypeOf(comments.data.items).toEqualTypeOf<SocialComment[]>();
      expectTypeOf(comments.platform).toEqualTypeOf<'instagram'>();
      const product = await client.ecommerce('amazon', 'product', {
        id: 'B0C',
      });
      expectTypeOf(product.data).toEqualTypeOf<{ product: Product }>();
      await client.ecommerce('amazon', 'bestsellers');
    };
    expect(accepted).toBeTypeOf('function');

    const rejected = () => {
      // @ts-expect-error a lookup needs handle or url
      void client.social.x.profile({});
      // @ts-expect-error the platform has no such endpoint
      void client.social('tiktok', 'search', { query: 'q' });
      // @ts-expect-error unknown parameter
      void client.social.youtube.search({ query: 'q', cursor: 'c' });
      // @ts-expect-error sort is a fixed set of values
      void client.ecommerce.amazon.search({ query: 'q', sort: 'cheapest' });
      // @ts-expect-error params are required here
      void client.ecommerce.walmart.product();
    };
    expect(rejected).toBeTypeOf('function');
  });
});
