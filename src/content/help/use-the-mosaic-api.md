---
title: "Use the Mosaic API"
description: "Get an OG image for any page with one GET request to /use."
category: "Guides"
publishedAt: "2025-06-20T12:10:00.000Z"
---

Send a `GET` request with the encoded page URL:

```bash
curl -i "https://mosaic.praveenjuge.com/use?url=https%3A%2F%2Fexample.com"
```

The hostname must be saved in a Mosaic account. No API key is needed.

## Responses

- **`307`** to the image at `/i/global/<hash>.jpeg`. The first request takes
  the screenshot. Later ones reuse it for 30 days.
- **`307`** to an older or fallback image if a limit is reached or the
  screenshot fails.
- **`400`** if `url` is missing or not a public HTTP(S) address.
- **`404`** if no account has saved the hostname.
- **`503`** if the page is being captured right now and has no older image.
  Retry in a few seconds.

Errors are JSON with an `error` message.

## Rate limits

- 30 requests a minute per client IP that start a new screenshot. A page
  that already has an image answers without that limit.
- 50 fresh screenshots a day per client IP, 100 a day per website, and 500 a day
  across the service.
- The home page demo: 5 requests a minute and 10 screenshots a day.

Every answer carries `RateLimit-Policy` for the daily budget. When a limit
is what sent the placeholder image, `RateLimit-Remaining` is `0` and
`Retry-After` says how many seconds to wait.
