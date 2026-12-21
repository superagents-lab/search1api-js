import { readFile } from 'node:fs/promises';
import { ECOMMERCE_CATALOG, SOCIAL_CATALOG } from '../src/platforms.js';
import { describe, expect, it, vi } from 'vitest';
import {
  AuthenticationError,
  Search1API,
  Search1APIConfigurationError,
} from '../src/index.js';
import type {
  DeepcrawlPage,
  DeepcrawlStats,
  DeepcrawlStatusResponse,
  OpenAPIComponents,
} from '../src/index.js';

function jsonResponse(body: unknown, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('Search1API TypeScript client', () => {
  it.each(['search', 'news'] as const)('preserves nested metadata from %s', async (method) => {
    const body = {
      searchParameters: { query: 'q' },
      results: [{
        title: 'Thread',
        link: 'https://example.com/thread',
        snippet: 'Discussion',
        published_date: '2026-10-12',
        metadata: { num_comments: 0 },
      }],
    };
    const fetch = vi.fn().mockResolvedValue(jsonResponse(body));
    const client = new Search1API({ apiKey: 'test-key', fetch });
    const response = await client[method]('q');
    expect(response).toEqual(body);
    expect(response.results[0].metadata?.num_comments).toBe(0);
    expect(response.results[0]).not.toHaveProperty('num_comments');
  });

  it('requires an API key', () => {
    vi.stubEnv('SEARCH1API_KEY', '');
    vi.stubEnv('SEARCH1API_API_KEY', '');
    try {
      expect(() => new Search1API({ apiKey: '' })).toThrow(
        Search1APIConfigurationError
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each([
    [{ SEARCH1API_KEY: 'new-name', SEARCH1API_API_KEY: '' }, 'new-name'],
    [{ SEARCH1API_KEY: '', SEARCH1API_API_KEY: 'old-name' }, 'old-name'],
    [{ SEARCH1API_KEY: 'new-name', SEARCH1API_API_KEY: 'old-name' }, 'new-name'],
  ])('reads the key from the environment (%o)', async (env, expected) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    try {
      const fetch = vi.fn().mockResolvedValue(jsonResponse({ results: [] }));
      await new Search1API({ fetch }).search('q');
      const [, init] = fetch.mock.calls[0];
      expect(new Headers(init.headers).get('Authorization')).toBe(
        `Bearer ${expected}`
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('rejects invalid retry and timeout settings before sending a request', async () => {
    expect(
      () => new Search1API({ apiKey: 'test-key', maxRetries: -1 })
    ).toThrow('maxRetries must be a non-negative integer');
    expect(() => new Search1API({ apiKey: 'test-key', timeoutMs: 0 })).toThrow(
      'timeoutMs must be positive'
    );

    const client = new Search1API({ apiKey: 'test-key' });
    await expect(client.health({ maxRetries: -1 })).rejects.toThrow(
      'maxRetries must be a non-negative integer'
    );
  });

  it('maps idiomatic search options to the API request', async () => {
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        searchParameters: {
          query: 'agent sdk',
          max_results: 3,
          crawl_results: 0,
          image: false,
          include_sites: [],
          exclude_sites: [],
        },
        results: [],
      })
    );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    await client.search('agent sdk', {
      searchService: 'google',
      maxResults: 3,
      includeSites: ['search1api.com'],
    });

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/search');
    expect(new Headers(init.headers).get('authorization')).toBe(
      'Bearer test-key'
    );
    expect(JSON.parse(String(init.body))).toEqual({
      query: 'agent sdk',
      search_service: 'google',
      max_results: 3,
      include_sites: ['search1api.com'],
    });
  });

  it('returns screenshot bytes and response metadata', async () => {
    const image = new Uint8Array([137, 80, 78, 71]);
    const fetch = vi.fn().mockResolvedValue(
      new Response(image, {
        headers: {
          'Content-Type': 'image/png',
          'X-Request-Id': 'req_screenshot_1',
        },
      })
    );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    const result = await client.screenshot('https://example.com', {
      fullPage: true,
      viewport: { width: 1280, height: 720, deviceScaleFactor: 2 },
      waitUntil: 'networkidle',
    });

    expect(result).toEqual({
      data: image,
      contentType: 'image/png',
      requestId: 'req_screenshot_1',
    });
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/screenshot');
    expect(new Headers(init.headers).get('accept')).toBe('image/png');
    expect(JSON.parse(String(init.body))).toEqual({
      url: 'https://example.com',
      full_page: true,
      viewport: {
        width: 1280,
        height: 720,
        device_scale_factor: 2,
      },
      wait_until: 'networkidle',
    });
  });

  it('sends X post card options with a screenshot', async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'image/png' } })
    );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    await client.screenshot('https://x.com/jack/status/20', {
      colorScheme: 'dark',
      tweet: { background: 'ocean', showMetrics: false, scale: 1 },
    });

    const [, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      url: 'https://x.com/jack/status/20',
      color_scheme: 'dark',
      tweet: { scale: 1, background: 'ocean', show_metrics: false },
    });
  });

  it('queries and lists verified datasets', async () => {
    const answer = {
      dataset: 'gta6',
      query: 'how to lose a wanted level',
      found: true,
      results: [],
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(answer))
      .mockResolvedValueOnce(jsonResponse({ datasets: [] }));
    const client = new Search1API({ apiKey: 'test-key', fetch });

    expect(
      await client.queryDataset('gta6', 'how to lose a wanted level', { maxResults: 3 })
    ).toEqual(answer);
    expect(await client.listDatasets()).toEqual({ datasets: [] });

    const [postUrl, postInit] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(postUrl.toString()).toBe('https://api.search1api.com/dataset');
    expect(postInit.method).toBe('POST');
    expect(JSON.parse(String(postInit.body))).toEqual({
      dataset: 'gta6',
      query: 'how to lose a wanted level',
      max_results: 3,
    });
    const [getUrl, getInit] = fetch.mock.calls[1] as [URL, RequestInit];
    expect(getUrl.toString()).toBe('https://api.search1api.com/dataset');
    expect(getInit.method ?? 'GET').toBe('GET');
  });

  it('sends pagination and the new search engines', async () => {
    const fetch = vi.fn(async (_url: URL | RequestInfo, _init?: RequestInit) =>
      jsonResponse({ results: [] })
    );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    await client.search('kubernetes', { searchService: 'bingcn', page: 2 });
    await client.search('Alan Turing', { searchService: 'grokipedia' });

    expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body))).toEqual({
      query: 'kubernetes',
      search_service: 'bingcn',
      page: 2,
    });
    expect(JSON.parse(String(fetch.mock.calls[1]![1]!.body))).toEqual({
      query: 'Alan Turing',
      search_service: 'grokipedia',
    });
  });

  it('sends only the query to ask with a longer default timeout', async () => {
    const body = {
      query: 'What are developers saying about Bun 1.3 this month?',
      intent: {
        search_query: 'Bun 1.3',
        sources: ['reddit', 'hackernews'],
        time_range: 'month',
      },
      results: [
        {
          title: 'Bun 1.3 thoughts',
          link: 'https://news.ycombinator.com/item?id=1',
          snippet: 'Discussion',
          source: 'hackernews',
          relevance: 0.91,
        },
      ],
      errors: [],
    };
    const fetch = vi.fn().mockResolvedValue(jsonResponse(body));
    const client = new Search1API({ apiKey: 'test-key', fetch });
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

    const result = await client.ask(body.query);

    expect(result).toEqual(body);
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/ask');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ query: body.query });
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 45_000);
    setTimeoutSpy.mockRestore();
  });

  it('sends the extract prompt and response_format', async () => {
    const body = {
      success: true,
      extractParameters: { url: 'https://example.com' },
      results: { title: 'Example Domain' },
    };
    const fetch = vi.fn().mockResolvedValue(jsonResponse(body));
    const client = new Search1API({ apiKey: 'test-key', fetch });
    const responseFormat = {
      type: 'json_schema',
      json_schema: {
        type: 'object',
        properties: { title: { type: 'string' } },
      },
    } as const;

    const result = await client.extract<{ title: string }>(
      'https://example.com',
      { prompt: 'Extract the page title.', responseFormat }
    );

    expect(result.results.title).toBe('Example Domain');
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/extract');
    expect(JSON.parse(String(init.body))).toEqual({
      url: 'https://example.com',
      prompt: 'Extract the page title.',
      response_format: responseFormat,
    });
  });

  it('sends maps options in snake_case', async () => {
    const body = {
      searchParameters: {
        query: 'coffee shops',
        country: 'us',
        language: 'en',
        location: { latitude: 40.7455, longitude: -74.0083, zoom: 15 },
        page: 2,
        max_results: 5,
      },
      results: [
        {
          position: 21,
          name: 'Example Coffee',
          place_id: 'ChIJ123',
          maps_url:
            'https://www.google.com/maps/search/?api=1&query=Example&query_place_id=ChIJ123',
          rating: 4.6,
          review_count: 822,
          coordinates: { latitude: 40.72, longitude: -74.0 },
        },
      ],
    };
    const fetch = vi.fn().mockResolvedValue(jsonResponse(body));
    const client = new Search1API({ apiKey: 'test-key', fetch });

    const result = await client.maps('coffee shops', {
      location: { latitude: 40.7455, longitude: -74.0083, zoom: 15 },
      page: 2,
      maxResults: 5,
    });

    expect(result).toEqual(body);
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/maps');
    expect(JSON.parse(String(init.body))).toEqual({
      query: 'coffee shops',
      location: { latitude: 40.7455, longitude: -74.0083, zoom: 15 },
      page: 2,
      max_results: 5,
    });
  });

  it('submits feedback once without automatic retries', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ ok: false, message: 'Feedback unavailable' }, 503)
      );
    const client = new Search1API({ apiKey: 'test-key', fetch, maxRetries: 2 });

    await expect(
      client.feedback('Need publication dates', {
        category: 'feature_request',
        requestId: 'req_1',
        agent: { name: 'codex' },
      })
    ).rejects.toThrow('Feedback unavailable');
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/feedback');
    expect(JSON.parse(String(init.body))).toEqual({
      message: 'Need publication dates',
      category: 'feature_request',
      request_id: 'req_1',
      agent: { name: 'codex' },
    });
  });

  it('does not retry authentication errors', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: 'Invalid API key' }, 401));
    const client = new Search1API({ apiKey: 'bad-key', fetch, maxRetries: 2 });

    await expect(client.usage()).rejects.toBeInstanceOf(AuthenticationError);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('retries rate limits and transient server failures', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'slow down' }, 429))
      .mockResolvedValueOnce(
        jsonResponse({
          usage: 99,
          user_id: 'user_1',
          credential_type: 'api_key',
          client_id: null,
        })
      );
    const client = new Search1API({
      apiKey: 'test-key',
      fetch,
      maxRetries: 1,
      retryDelayMs: 0,
    });

    await expect(client.usage()).resolves.toMatchObject({ usage: 99 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('sends crawl highlights in snake_case, single and batch', async () => {
    const result = {
      crawlParameters: { url: 'https://example.com/a' },
      results: {
        title: 'A',
        link: 'https://example.com/a',
        highlights: ['The answer is 42.'],
      },
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(result))
      .mockResolvedValueOnce(jsonResponse([result]));
    const client = new Search1API({ apiKey: 'test-key', fetch });

    const single = await client.crawl('https://example.com/a', {
      highlights: { query: 'what is the answer', includeContent: true },
    });
    expect(single.results.highlights).toEqual(['The answer is 42.']);
    const body = JSON.parse(String(fetch.mock.calls[0][1].body));
    expect(body).toEqual({
      url: 'https://example.com/a',
      highlights: { query: 'what is the answer', include_content: true },
    });
    const wireBody: OpenAPIComponents['schemas']['CrawlRequest'] = body;
    expect(wireBody.highlights?.include_content).toBe(true);

    await client.crawlBatch([
      { url: 'https://example.com/a', highlights: { query: 'answer' } },
      { url: 'https://example.com/b', enableFallback: false },
    ]);
    expect(JSON.parse(String(fetch.mock.calls[1][1].body))).toEqual([
      { url: 'https://example.com/a', highlights: { query: 'answer' } },
      { url: 'https://example.com/b', enableFallback: false },
    ]);
  });

  it('sends crawl summary in snake_case', async () => {
    const result = {
      crawlParameters: { url: 'https://example.com/a' },
      results: { title: 'A', link: 'https://example.com/a', summary: 'Short.' },
    };
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(result));
    const client = new Search1API({ apiKey: 'test-key', fetch });
    const page = await client.crawl('https://example.com/a', {
      summary: { prompt: 'key points', includeContent: true },
    });
    expect(page.results.summary).toBe('Short.');
    const body = JSON.parse(String(fetch.mock.calls[0][1].body));
    expect(body).toEqual({
      url: 'https://example.com/a',
      summary: { prompt: 'key points', include_content: true },
    });
    const wireBody: OpenAPIComponents['schemas']['CrawlRequest'] = body;
    expect(wireBody.summary?.include_content).toBe(true);
  });

  it('starts and polls a deepcrawl task', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ taskId: 'task_1', status: 'queued' }, 202)
      )
      .mockResolvedValueOnce(
        jsonResponse({ taskId: 'task_1', status: 'processing' })
      )
      .mockResolvedValueOnce(
        jsonResponse({
          taskId: 'task_1',
          status: 'completed',
          success: true,
          zipUrl: 'https://example.com/result.zip',
        })
      );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    const result = await client.deepcrawl(
      'https://example.com',
      { type: 'all' },
      { pollIntervalMs: 0, timeoutMs: 100 }
    );

    expect(result.success).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('maps deepcrawl scope and format options to the API request', async () => {
    const completed = {
      taskId: 'task_2',
      status: 'completed',
      success: true,
      format: 'json',
      stats: {
        discovered: 120,
        matched: 30,
        skipped: 10,
        crawled: 19,
        failed: 1,
      },
      failed: [{ url: 'https://example.com/docs/broken', error: 'HTTP 404' }],
      resultUrl: 'https://example.com/result.json',
      pages: [
        {
          url: 'https://example.com/docs/intro',
          title: 'Intro',
          content: '# Intro',
        },
        { url: 'https://example.com/docs/untitled', title: null, content: '' },
      ],
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ taskId: 'task_2', status: 'queued' }, 202)
      )
      .mockResolvedValueOnce(jsonResponse(completed));
    const client = new Search1API({ apiKey: 'test-key', fetch });

    const result: DeepcrawlStatusResponse = await client.deepcrawl(
      'https://example.com/docs/',
      {
        type: 'sitemap',
        maxPages: 20,
        includePaths: ['/docs', '/guides/*'],
        excludePaths: ['/docs/changelog'],
        format: 'json',
      },
      { pollIntervalMs: 0, timeoutMs: 100 }
    );

    const [url, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('https://api.search1api.com/deepcrawl');
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({
      url: 'https://example.com/docs/',
      type: 'sitemap',
      max_pages: 20,
      include_paths: ['/docs', '/guides/*'],
      exclude_paths: ['/docs/changelog'],
      format: 'json',
    });
    const wireBody: OpenAPIComponents['schemas']['DeepcrawlRequest'] = body;
    expect(wireBody.max_pages).toBe(20);
    expect(String(fetch.mock.calls[1][0])).toBe(
      'https://api.search1api.com/deepcrawl/status/task_2'
    );

    expect(result).toEqual(completed);
    expect(result.format).toBe('json');
    const stats: DeepcrawlStats | undefined = result.stats;
    expect(stats?.skipped).toBe(10);
    expect(result.failed?.[0]).toEqual({
      url: 'https://example.com/docs/broken',
      error: 'HTTP 404',
    });
    expect(result.resultUrl).toBe('https://example.com/result.json');
    const pages: DeepcrawlPage[] = result.pages ?? [];
    expect(pages.map((page) => page.title)).toEqual(['Intro', null]);
    expect(pages[0].content).toBe('# Intro');
  });

  it('sends only the url when no deepcrawl options are given', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ taskId: 'task_3', status: 'queued' }, 202)
      );
    const client = new Search1API({ apiKey: 'test-key', fetch });

    await client.startDeepcrawl('https://example.com');

    const [, init] = fetch.mock.calls[0] as [URL, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      url: 'https://example.com',
    });
  });

  it('does not retry deepcrawl task creation by default', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: 'temporary failure' }, 502));
    const client = new Search1API({
      apiKey: 'test-key',
      fetch,
      maxRetries: 2,
      retryDelayMs: 0,
    });

    await expect(client.startDeepcrawl('https://example.com')).rejects.toThrow(
      'temporary failure'
    );
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('covers every public OpenAPI operation', async () => {
    const contractUrl = new URL(
      '../openapi/search1api.openapi.json',
      import.meta.url
    );
    const contract = JSON.parse(await readFile(contractUrl, 'utf8')) as {
      paths: Record<string, Record<string, { operationId: string }>>;
    };
    const platformPaths = Object.keys(contract.paths)
      .filter((path) => /^\/(social|ecommerce)\//.test(path))
      .sort();
    const catalogPaths = [
      ...Object.entries(SOCIAL_CATALOG).flatMap(([platform, endpoints]) =>
        Object.keys(endpoints as object).map((e) => `/social/${platform}/${e}`)
      ),
      ...Object.entries(ECOMMERCE_CATALOG).flatMap(([platform, endpoints]) =>
        Object.keys(endpoints as object).map((e) => `/ecommerce/${platform}/${e}`)
      ),
    ].sort();
    expect(platformPaths).toEqual(catalogPaths);

    const operationIds = Object.entries(contract.paths)
      .filter(([path]) => !platformPaths.includes(path))
      .flatMap(([, path]) => Object.values(path))
      .map((operation) => operation.operationId)
      .sort();

    const operationMethods = {
      ask: 'ask',
      crawl: 'crawl',
      deepcrawl: 'startDeepcrawl',
      deepcrawlStatus: 'getDeepcrawlStatus',
      extract: 'extract',
      feedback: 'feedback',
      health: 'health',
      listDatasets: 'listDatasets',
      maps: 'maps',
      news: 'news',
      queryDataset: 'queryDataset',
      search: 'search',
      screenshot: 'screenshot',
      sitemap: 'sitemap',
      trending: 'trending',
      usage: 'usage',
    } as const;

    expect(operationIds).toEqual(Object.keys(operationMethods).sort());

    const client = new Search1API({ apiKey: 'test-key' });
    for (const method of Object.values(operationMethods)) {
      expect(typeof client[method]).toBe('function');
    }
  });
});
