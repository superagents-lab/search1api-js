# Changelog

## 0.11.2 - 2026-12-22

- `client.social.instagram.search({ query })` finds accounts by name or username, and `client.social.instagram.reelsSearch({ query, cursor })` finds reels by keyword. The bundled OpenAPI snapshot includes both paths, and Reddit `search` takes `time` with any `sort`.

## 0.11.1 - 2026-12-21

- The client reads the API key from `SEARCH1API_KEY`, the name the CLI, the MCP server, the docs and `s1 keys create --env` use. `SEARCH1API_API_KEY` still works as a fallback; when both are set, `SEARCH1API_KEY` wins.
- The bundled OpenAPI snapshot is synced with the API (search and news descriptions now state per-10-results pricing).

## 0.11.0 - 2026-12-15

- `crawl` and `crawlBatch` take `summary: { prompt, includeContent }` (`{}` for the default summary): the response's `results.summary` holds a short model-written summary of the page, following `prompt` when given. `content` is left out unless `includeContent` is true; `summary_error` is set (with the full `content`) when the summary can't be written. 2 extra credits per page, only when a summary is returned. Combines with `highlights`.
- The bundled OpenAPI snapshot and generated types are synced with the API.

## 0.10.0 - 2026-12-11

- New `client.social`, the Social Media API: public profiles, posts, comments, videos and transcripts on X, Instagram, Facebook, TikTok, YouTube and Reddit, plus search on X, YouTube and Reddit. One namespace per platform and one method per endpoint, for example `client.social.x.userPosts({ handle })` and `client.social.youtube.videoTranscript({ url })`.
- New `client.ecommerce`, the E-commerce API: product search, product pages, seller offers and reviews on Amazon, Walmart, eBay, Etsy, Flipkart, Myntra, Google Shopping and Wayfair, for example `client.ecommerce.amazon.search({ query })` and `client.ecommerce.amazon.product({ id, country })`.
- Both are also functions that take the platform and endpoint path: `client.social('x', 'user/posts', { handle })`, `client.ecommerce('google_shopping', 'search', { query })`. Requests are `GET /{social|ecommerce}/{platform}/{endpoint}` with the parameters in the query string.
- Every response is a `PlatformDataResponse`: `success`, `platform`, `endpoint`, `data`, `credits_used`, `request_id`, and `pagination` on lists (send `pagination.next_cursor` back as `cursor` for the next page). Parameters and `data` are typed per endpoint (`SocialParams`, `SocialData`, `SocialResponse`, `EcommerceParams`, `EcommerceData`, `EcommerceResponse`, with the `SocialPlatform`, `SocialEndpoint`, `EcommercePlatform` and `EcommerceEndpoint` unions), using the shared shapes `SocialProfile`, `SocialPost`, `SocialVideo`, `SocialComment`, `VideoTranscript`, `Product`, `ProductSearchItem`, `ProductOffer` and `ProductReview`.
- An Instagram request costs 3 credits, a Google Shopping search 2, and every other request 1. Errors and empty lists are free.
- `APIStatusError` gains `type`, set from error bodies of the form `{ success: false, error: { type, message } }`: `invalid_params` (`BadRequestError`), `not_found` and `unknown_endpoint` (`NotFoundError`), `upstream_unavailable` (`InternalServerError`). `ApiErrorBody.error` is typed as a string or that object accordingly.

## 0.9.0 - 2026-12-10

- `crawl` and `crawlBatch` take `highlights: { query, includeContent }`: the response's `results.highlights` holds only the passages that answer the query, verbatim and in page order. `content` is left out unless `includeContent` is true; `highlights_error` is set (with the full `content`) when highlights can't be built. 2 extra credits per page, only when highlights are returned.
- `CrawlResult.content` is now optional.
- The bundled OpenAPI snapshot and generated types are synced with the API.

## 0.8.0 - 2026-12-04

- `screenshot` takes a `tweet` option for X (Twitter) post URLs, which the API now draws as a post card: `theme`, `width`, `scale`, `background` (`none`, `light`, `dark`, `sunset`, `ocean`, `forest`, `candy`), `showMetrics`, and `enabled: false` to capture x.com in the browser instead.
- New `queryDataset(dataset, query, { maxResults })` for `POST /dataset` (verified fact datasets, starting with `gta6`; 1 credit only when `found` is true) and `listDatasets()` for `GET /dataset`, with `DatasetQueryResponse`, `DatasetFact` and `DatasetListResponse` types.
- The bundled OpenAPI snapshot and generated types are synced with the API.

## 0.7.0 - 2026-11-09

Breaking: `extract(url, options)` requires `options.prompt` and `options.responseFormat`, matching the API. `responseFormat` is typed as `ExtractResponseFormat`: `{ type: 'json_schema', json_schema: <your JSON Schema> }`. The API never accepted a request without them; it now rejects one with `422` and an `errors` array instead of `400`, which the client raises as `UnprocessableEntityError`. The bundled OpenAPI snapshot records the required fields, the request example and `TARGET_BAD_REQUEST` in `failureCategory`.

## 0.6.1 - 2026-11-05

The `X-Search1API-Client` request header now reports the installed version (`typescript/0.6.1`). Since 0.3.0 it had always said `typescript/0.3.0`. The version lives in `src/version.ts` and a test keeps it equal to `package.json`. No API changes.

## 0.6.0 - 2026-11-05

Adds `DeepcrawlOptions` for `deepcrawl()` and `startDeepcrawl()`: `maxPages` (1-1000, default 1000; sent as `max_pages`), `includePaths` / `excludePaths` (up to 20 path rules each; sent as `include_paths` / `exclude_paths`) and `format` (`'zip'` by default, or `'json'`). `DeepcrawlStatusResponse` gains `format`, `stats` (`discovered`, `matched`, `skipped`, `crawled`, `failed`), `failed` (`{ url, error }[]`), and for `format: 'json'` `resultUrl` plus `pages` (`{ url, title, content }[]`, omitted above 5 MB). Still 20 credits per task. The bundled OpenAPI snapshot also records the X search metadata fields, `failureCategory` / `upstreamStatus` on crawl and extract errors, and the 404/410 responses of `POST /extract`.

## 0.5.0 - 2026-11-03

Adds `maps(query, options)` for `POST /maps`: one Google Maps page of up to 20 places with name, place ID and Maps link, plus address, phone, website, rating, review count, coordinates and opening hours when available. Options: `country`, `language`, `location` (`latitude`, `longitude`, `zoom`), `page` (1-6, pages after the first need `location`) and `maxResults`. 3 credits per completed page; API key or OAuth only. The bundled OpenAPI snapshot also records the 50-item batch limit for search, news and crawl.

## 0.4.0 - 2026-10-12

Breaking: search/news engine-specific fields move from each result's top level to optional `metadata` (`kind`, `stars`, `language`, `num_comments`, `points`, `story_url`). Read e.g. `result.metadata.stars` instead of `result.stars`. `published_date` stays at the top level. No legacy field aliases.
