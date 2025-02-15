# Server Related Functions

This directory contains the async request handling functionality for the server. The following components are included:

- `async.js` which provides a wrapper for handling asynchronous API requests.

## Async Request Handler

## Overview

The async wrapper allows clients to execute requests asynchronously by setting the `x-firmly-async: true` header. When a request is made asynchronously, the server immediately returns a transaction ID and processes the request in the background. The results are then sent to a configured webhook URL.

## Key Features

- Asynchronous request processing
- Transaction tracking
- Webhook callback support
- Correlation ID tracking
- Device authentication requirement

## Usage

### Making an Async Request

To make an async request, include the following header:

```
x-firmly-async: true
```

The server will then return a transaction ID and process the request in the background.

```
{
    "transaction_id": "<device_id>-<ray-id>"
}
```

The transaction ID can be used to track the request and get the results later.
