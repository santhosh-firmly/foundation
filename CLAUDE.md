# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Summary

**Foundation Edge** is a shared JavaScript library that provides a comprehensive set of utilities, services, and abstractions for building Cloudflare Workers-based applications. It serves as the foundational layer for Firmly's ecommerce integration platform, offering reusable components for authentication, data management, HTTP clients, cryptography, and server-side request handling.

**Repository**: goyalu/foundation-edge
**Type**: Node.js Library (ES Modules)
**Package Manager**: npm
**Current Version**: 1.11.19
**Node Runtime**: Cloudflare Workers (ES Module compatible)

## Architecture Overview

Foundation is designed as a modular, multi-layer library with clear separation of concerns:

```
foundation/
├── Server Layer (server/)          - Request handling, routing, async operations
├── Platform Abstractions (platforms/) - Cloudflare-specific implementations
├── Core Services:
│   ├── auth/                       - Authentication strategies & JWT handling
│   ├── clients/                    - HTTP, GraphQL, HTML, Cookie management
│   ├── crypto/                     - Encryption/decryption, key management
│   └── data-management/            - Multi-strategy data persistence (KV, D1, R2, Local)
├── Utilities (utils/)              - Logging, currency, strings, debugging
├── Schema (schema/)                - Data validation & sanitization
├── Mappings (mappings/)            - Country/state/region data
├── Business Logic:
│   ├── alerts/                     - Alerting to Teams/OpsGenie
│   ├── managers/                   - Cookie management
│   ├── durable-objects/            - Cloudflare Durable Object base classes
│   └── client-facing configs       - For consumer integrations
└── Testing & Config               - Vitest, ESLint, Prettier configs
```

## Key Technologies & Frameworks

### Core Dependencies
- **itty-router** (^5.0.4) - Lightweight HTTP routing for Cloudflare Workers
- **jose** (^6.0.11) - JWT signing/verification with multi-algorithm support
- **superstruct** (^1.0.3) - Schema validation and data coercion
- **html-entities** (^2.4.0) - HTML entity encoding/decoding
- **xss** (^1.0.15) - XSS protection and sanitization

### Development Stack
- **Vitest** (=3.1.3) - Fast unit testing framework with watch mode
- **@cloudflare/vitest-pool-workers** (^0.8.35) - Cloudflare Workers testing environment
- **ESLint** (^9.28.0) - Code linting with custom rules
- **Prettier** (^3.0.0) - Code formatting (180 char line width, 4-space tabs)
- **Husky** (^9.1.6) - Git hooks for pre-commit validation
- **Knip** (^5.55.0) - Unused dependency/export detection

### Observability
- **Honeycomb** - Distributed tracing integration with request/resource wrappers
- **SonarQube** - Code quality and security scanning
- **Coverage Reports** - Istanbul-based coverage tracking

## Main Directories and Their Purposes

### `/server` - Request Handling & Routing
Central hub for HTTP request processing in Cloudflare Workers with built-in schema validation, async processing, and comprehensive Honeycomb tracing. The router supports middleware pipelines, CORS, caching, and provides auto-instrumentation wrappers for all Cloudflare services (KV, D1, R2, Durable Objects).

### `/auth` - Authentication & Authorization
Flexible multi-strategy authentication system supporting device tokens, app auth, JWT (multiple algorithms), Azure AD/Entra ID, API tokens, and composite strategies. Includes JWT signing/verification with RS256, EdDSA, ES256/384/512, PS256/384/512, and remote JWKS support.

### `/clients` - External Communication
Advanced HTTP client with proxy support (egress, home proxy rotation), automatic retry, cookie jar, request/response interceptors, and header redaction. Includes specialized clients for GraphQL, HTML extraction, Airtable integration, and browser automation (Puppeteer) with session management.

### `/crypto` - Encryption & Key Management
Cryptographic operations for data encryption/decryption with key derivation, generation, and rotation.

### `/data-management` - Data Persistence
Multi-strategy data access with automatic fallback chain (local → D1 → KV → R2). Provides unified interface across all Cloudflare storage backends.

### `/schema` - Data Validation & Sanitization
Superstruct-based validation with XSS protection, HTML sanitization, and comprehensive ecommerce schemas (ShoppingCart, ShippingInfo, AddressInfo, Amount, Merchant).

### `/utils` - Utility Functions
Common utilities including structured logging, currency handling, object manipulation (dash.js), debugging helpers, stream handling, URL/zipcode utilities, and async helpers.

### `/mappings` - Reference Data
Geographic mappings for country codes (ISO 2/3 letter) and US state abbreviations.

### `/alerts` - Alerting System
Multi-channel alerting via Microsoft Teams and OpsGenie webhooks with error classification.

### `/durable-objects` - Stateful Compute
Base classes for Cloudflare Durable Objects with TTL-based expiration, automatic cleanup, and D1 integration.

### `/platforms` - Platform Abstractions
Cloudflare Workers specific abstractions for routing, caching, and error handling.

## Build System & Dependencies

### Package Configuration
- **Type**: ES Module (`"type": "module"`)
- **Main Export**: Library (no main field - imported as `foundation/...`)
- **Published Files**: Directories and files listed in `package.json`'s `files` array
- **Peer Dependencies**: `@cloudflare/puppeteer` (required for browser automation features)

### Common Commands

```bash
# Development
npm install                     # Install dependencies
npm run format-code            # Format code with Prettier/ESLint
npm run depcheck              # Check for unused dependencies
npm run outdated              # List outdated packages

# Testing
npm test                       # Run full test suite with coverage
npm run test:worker           # Run unit tests only
npm run test:worker-watch     # Run tests in watch mode
npm run test:cli              # Run CLI tests only

# Run a single test file
npm test path/to/test.spec.js

# Versioning
npm run update-version        # Bump version with git commit
```

### Configuration

- **Testing**: Vitest with Cloudflare Workers compatibility, Miniflare emulation, Istanbul coverage
- **Code Quality**: ESLint v9 with Prettier, 180 char lines, 4-space tabs, SonarQube integration
- **Git Hooks**: Pre-commit runs dependency check, formatting, and full test suite via Husky

## Testing

Tests are organized in `tests/unit-tests/` by module with comprehensive mocking of Cloudflare services (KV, D1, R2, fetch). The testing stack uses Vitest with Cloudflare's vitest-pool-workers for accurate Worker environment emulation. All tests run in isolation with no real network calls, using strict mock validation to catch unmocked requests.

## Development Workflow

1. Create feature branch from main
2. Make changes with tests in `tests/unit-tests/`
3. Commit triggers pre-commit hooks (formatting, tests)
4. Push to trigger GitHub Actions CI with SonarQube analysis
5. Version updates via `npm run update-version`

## Module Usage Patterns

### Request Handling Pattern
```javascript
import { router, createContext } from 'foundation/server/router.js';

// Define routes with schema validation
router.post('/endpoint', async (req, res, context) => {
    // Input validation happens automatically
    // Use context.req.body, context.req.query, context.req.params
    return result; // Output validation happens automatically
}, { body: MySchema, query: QuerySchema });
```

### Error Handling Pattern
```javascript
import { FirmlyError, ErrorProductNotFound } from 'foundation/errors.js';

// Throw domain-specific errors
if (!product) {
    throw ErrorProductNotFound.extend({
        description: `Product ${id} not found in store`
    });
}
```

### HTTP Client Pattern
```javascript
import { post } from 'foundation/clients/http-client.js';

// Make requests with automatic proxy/retry handling
const result = await post(context, 'https://api.example.com/endpoint', {
    json: { /* data */ },
    proxyV2: true,
    maxRetryCount: 3
});
```

### Browser Client Pattern
```javascript
import { 
    launchBrowser, 
    createPage, 
    closeBrowser, 
    createBrowserAndPage,
    getBrowserSessions,
    getBrowserLimits,
    getBrowserHistory
} from 'foundation/clients/browser-client.js';

// Basic usage (manual cleanup)
const browser = await launchBrowser(context.env, {
    retries: 3,                    // Number of retry attempts (default: 0, no retries)
    retryDelay: 1000,              // Fixed delay in ms, or function(attempt) => delay
    keepAlive: 300000              // Browser keep-alive time in ms (optional)
});
const page = await createPage(browser, { 
    defaultTimeout: 30000          // Page operation timeout in ms (optional)
});
try {
    await page.goto('https://example.com');
    const result = await page.evaluate(() => document.title);
} finally {
    await closeBrowser(browser, {
        throwOnError: false        // Whether to throw on close errors (default: false)
    });
}

// Using helper (auto cleanup)
const result = await createBrowserAndPage(
    context.env,
    {
        launchOptions: { 
            retries: 3, 
            keepAlive: 600000,
            retryDelay: (attempt) => Math.pow(2, attempt) * 1000  // Exponential backoff (default)
        },
        pageOptions: { 
            defaultTimeout: 45000 
        },
        closeOptions: { 
            throwOnError: false 
        }
    },
    async (page, browser) => {
        await page.goto('https://example.com');
        return await page.evaluate(() => document.title);
    }
);

// Session management utilities
const sessions = await getBrowserSessions(context.env);
// Returns: [{ connectionId, sessionId, startTime }, ...]

const limits = await getBrowserLimits(context.env);
// Returns: { 
//   activeSessions: [{ id: string }],
//   allowedBrowserAcquisitions: number,
//   maxConcurrentSessions: number,
//   timeUntilNextAllowedBrowserAcquisition: number
// }
if (limits.allowedBrowserAcquisitions === 0) {
    // Rate limited, wait before launching
}

const history = await getBrowserHistory(context.env);
// Returns: [{ sessionId, startTime, endTime, closeReason, closeReasonText }, ...]
```

**Browser Client Options:**
- `launchBrowser(env, options)`:
  - `retries` (number, default: 0) - Number of retry attempts on failure (0 = no retries, fail fast)
  - `retryDelay` (number | function, default: exponential backoff) - Delay between retries in ms, or function(attempt) => delay
  - `keepAlive` (number, optional) - Browser keep-alive time in milliseconds
- `createPage(browser, options)`:
  - `defaultTimeout` (number, optional) - Default timeout for page operations in ms
- `closeBrowser(browser, options)`:
  - `throwOnError` (boolean, default: false) - Whether to throw errors on close failure
- `createBrowserAndPage(env, options, callback)`:
  - `launchOptions` - Options passed to `launchBrowser`
  - `pageOptions` - Options passed to `createPage`
  - `closeOptions` - Options passed to `closeBrowser`

**Error Handling:**
- Throws `ErrorStoreUnavailable` if browser binding is missing or launch fails after all retries
- Retry uses exponential backoff by default: 1s, 2s, 4s, 8s, etc. (2^attempt * 1000ms)
- Custom retry delay can be a number (fixed delay) or function(attempt) => delay

**Note**: Browser client requires `@cloudflare/puppeteer` as a peer dependency. Services using browser features must install it in their `package.json`. Browser binding must be configured in `wrangler.json`.

### Data Access Pattern
```javascript
import { accessData } from 'foundation/data-management/data-accessor.js';

// Access data with automatic strategy fallback
const data = await accessData(context, 'products', 'productId');
```

### Authentication Pattern
```javascript
import { verifyDeviceToken } from 'foundation/auth/device-auth.js';

// Verify requests based on configured strategy
const deviceId = await verifyDeviceToken(context);
```

## Key Features & Capabilities

### Multi-Strategy Data Persistence
- Configurable via `DATA_ACCESS_STRATEGY` env var
- Default chain: local → d1 → kv → r2
- Automatic fallback with no code changes

### Comprehensive HTTP Client
- Multiple proxy types (egress, home proxy with rotation)
- Automatic retry with exponential backoff
- Cookie jar persistence
- Request/response interceptors
- Secret header injection

### Browser Automation
- Cloudflare Puppeteer integration with lazy loading (dynamic import)
- Browser launch with configurable retry logic and exponential backoff (default: 2^attempt * 1000ms)
- Custom retry delay support (fixed number or function-based)
- Page creation with optional timeout configuration
- Automatic browser cleanup with error handling (configurable throwOnError)
- Session management utilities: `getBrowserSessions()`, `getBrowserLimits()`, `getBrowserHistory()`
- Helper function `createBrowserAndPage()` for automatic resource cleanup
- All options configurable from caller (retries, retryDelay, timeouts, keepAlive, throwOnError)
- Comprehensive error messages with available bindings when browser binding is missing
- Requires `@cloudflare/puppeteer` peer dependency and browser binding in wrangler.json

### Flexible Authentication
- Multiple strategies with composition support
- JWT signing/verification with multiple algorithms
- Azure AD/Entra ID support
- Device token management
- API token validation

### Honeycomb Observability
- Automatic request tracing
- Resource instrumentation (KV, D1, R2, Durable Objects)
- Distributed tracing context propagation
- Configurable header redaction

### Schema Validation & Sanitization
- Superstruct-based schemas
- Automatic XSS protection
- HTML entity handling
- Flexible schema definitions (static or dynamic)

### Alerting System
- Multiple channels (Teams, OpsGenie)
- Error classification (alertable vs non-alertable)
- Structured alert payloads

## Common Patterns & Best Practices

### Error Handling
1. Throw `FirmlyError` or specific error types
2. Use `.extend()` to add context
3. Return appropriate HTTP status codes
4. Log unmapped errors via logger

### Logging
1. Create scoped logger: `getLogger('ModuleName')`
2. Use appropriate levels: debug, info, warn, error
3. Use `logger.unmappedError()` for unknown errors
4. Include method names as first parameter

### Input Validation
1. Define schema with superstruct
2. Let router validate automatically
3. Catch validation errors in error handlers
4. Provide detailed error messages

### Async Operations
1. Use `asyncWrapper` for background processing
2. Return transaction ID immediately
3. Process in background with webhook callbacks
4. Track with correlation IDs

## Environment Variables Reference

### Network & Proxy
- `PROXY_KEY` - API key for egress proxy
- `HOME_PROXY_KEY` - Home proxy authentication
- `HOME_PROXY_*` - Home proxy endpoints
- `EGRESS_URL` - Egress service URL
- `FIRMLY_ENV` - Environment identifier

### Observability
- `HONEYCOMB_DATASET` - Honeycomb dataset name
- `HONEYCOMB_API_KEY` - Honeycomb API key
- `VALIDATE_OUTPUT_SCHEMA` - Enable output validation

### Data Access
- `DATA_ACCESS_STRATEGY` - Comma-separated strategy names

### Authentication
- `SECRET_*` - Signing keys for JWT
- `SECRET_HEADERS_*` - Per-host secret headers
- `SONAR_TOKEN`, `SONAR_HOST_URL` - SonarQube integration


## Performance Considerations

- **Request Timeout**: 60 seconds (test default)
- **Retry Strategy**: Exponential backoff (configurable)
- **Cookie Jar**: Session persistence across requests
- **Caching**: Cloudflare Workers Cache API integration
- **Compression**: Automatic via HTTP layer
- **Tracing Overhead**: Optional via environment detection

## Security Features

- **XSS Protection**: html-entities and xss libraries
- **CORS**: Configurable policy enforcement
- **Header Redaction**: Automatic for sensitive headers
- **JWT Validation**: Multiple algorithm support
- **Secret Header Injection**: Per-host configuration
- **Request Sanitization**: Automatic HTML entity decoding
