# Local HTTP synthesis

From the repository root with Node.js 20+ and npm, run the following in a terminal.

```sh
npm run service
```

The service listens at **http://127.0.0.1:4174/api/v1**. Leave the process running while making requests. Stop it with Ctrl+C. For background operation use `node scripts/service.js &` and save its PID with `pid=$!` in the same shell. Stop with `kill -TERM "$pid"` followed by `wait "$pid"`.

To choose a different port, run `VOXMACHINA_SERVICE_PORT=4180 npm run service`. Only decimal integers 1–65535 without leading zeros are accepted. Invalid settings or a busy port cause a nonzero exit. The workbench uses a separate command and port (4173). The service requires neither a GUI nor downloaded assets.

## Local client example

Run these commands in a second terminal. Use a fresh output filename. The client chooses the file location.

```sh
base=http://127.0.0.1:4174/api/v1
curl -fsS "$base"
curl -fsS "$base/health"
curl -fsS "$base/version"
curl -fsS "$base/presets"
curl -fsS "$base/parameters"
curl -fsS "$base/synthesize" -H 'Content-Type: application/json' \
  --data-binary '{"text":"Fünf Grüße aus Köln!","presetId":"basalt","parameters":{"pitch":110.5,"rate":1.2},"format":"wav"}' \
  --output gruesse.wav
```

| Request | Successful response |
|---|---|
| GET /api/v1 (base itself) | Service name, API version, methods and routes, audio formats and health path |
| GET /health | `{"ready":true}` while serving, including when synthesis capacity is full |
| GET /version | apiVersion 1, engineVersion and the current resource fingerprint |
| GET /presets | presets array with IDs, names, categories, descriptions and full settings |
| GET /parameters | parameters array with numeric descriptors and inclusive bounds |
| POST /synthesize | HTTP 200, Content-Type audio/wav, Content-Length in bytes, binary RIFF/WAVE |

The example returned 78122 bytes with 39039 mono frames at 24000 Hz, signed 16-bit little-endian PCM. Check the [v1 reference](api-v1.md) for all fields and statuses. Sending `{"text":"Ja","parameters":{"pitch":800}}` returns HTTP 400 with this JSON envelope.

```json
{"error":{"code":"INVALID_PARAMETER","message":"Expected a finite number within the parameter bounds."}}
```

## Boundaries and lifecycle

- Use the literal IPv4 address and matching Host. Origin, if present, must equal the service origin. Cross-site browser fetches are denied. No CORS grants, authentication or TLS. Any local process with loopback access can submit requests.
- Use uncompressed application/json with optional UTF-8 charset. Limit 131072 bytes including JSON overhead, checked during upload even for chunked bodies. Body deadline 10 seconds. Text limit 20000 UTF-16 units. The planner permits 180000 ms plus a 28 ms tail, up to 8641388 WAV bytes. The service buffers the complete output in memory and writes no speech files.
- At most 32 connections, two active jobs and eight FIFO waiters. Excess synthesis receives 503 OVERLOADED. The 30-second job deadline includes queue time and worker startup after validation. A 504 TIMEOUT discards the result. Long valid utterances can exceed this budget.
- Disconnect removes waiting jobs and aborts active ones. Workers get 100 ms to cooperate before forced termination. Capacity returns on worker exit. A late WAV is discarded. Clients receive no response on a closed socket.
- SIGINT and SIGTERM stop admission and return 503 UNAVAILABLE for pending jobs where possible. Shutdown waits for workers and closes remaining HTTP connections after one second. A stopped service refuses new connections. HTTP parser failures, connection limits and broken sockets can prevent application-level JSON responses.
- Only German text and built-in IDs are supported over HTTP. IPA, direct frames and custom browser voices remain available through the existing application. No playback, persistent cache or integration runs in this process.

## Completed audio cache

Each service instance stores up to 64 successful WAVs and 16 MiB of WAV payloads in RAM. The first limit reached triggers least-recently-used eviction. Every hit refreshes recency. Oversized results bypass insertion. There is no disk storage, TTL or external dependency. Private audio can remain in memory until eviction or shutdown. HTTP Cache-Control stays no-store.

After validation the server hashes a JSON array containing API version, engine version, resource fingerprint, exact input text, format and the full effective settings in engine definition order. Equivalent patches and materialized voices share audio. Case, whitespace and Unicode differences remain significant. The default seed is fixed. Include seed, renderer and encoding choices in the identity if they become configurable.

Hits bypass the queue, even when full. Concurrent misses run independently with separate cancellation and deadline semantics. Only a successful worker exit with a live response can populate the cache. Disconnect after synthesis can still leave completed audio cached. Failures, timeouts and abandoned jobs never insert late results.

Restart the service after engine or preset changes. A new process starts empty. A running process serves its startup catalog and can still return hits for that revision. New workers verify the resource fingerprint before rendering. Mismatches return ENGINE_FAILURE until the original resources are restored or the process is restarted. Readiness reports transport availability. It does not probe every source file on every request.

## Timeouts and cancellation

Start the abort timer before fetch and leave it active through body consumption. With Node 20+, use the following in a module after starting the service. In an application bind cancel to a user action.

```js
const cancel = new AbortController();
const timer = setTimeout(() => cancel.abort(), 35000);
try {
  const response = await fetch('http://127.0.0.1:4174/api/v1/synthesize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Guten Morgen!' }),
    signal: cancel.signal, redirect: 'error'
  });
  if (!response.ok) throw new Error((await response.json()).error.code);
  console.log((await response.arrayBuffer()).byteLength);
} finally {
  clearTimeout(timer);
}
```

A client abort rejects the outstanding fetch or body read locally. A completed response can already be in the server cache. There is no remote cancellation ID. Close the backend request when the caller goes away, track request ownership through decode and suppress late delivery. A 504 is a server-side deadline. Retry only after checking whether speech is still wanted.

## Independent Node example

With the listener running, use `node scripts/speech-client.js preview.wav` from the project root. Supply an optional second argument from the preset catalog, for example `node scripts/speech-client.js low.wav basalt`. Both examples require a fresh filename. If the port changes, set the same VOXMACHINA_SERVICE_PORT in both terminals.

The [script](../../scripts/speech-client.js) imports only Node file-writing support. It reads discovery, readiness, version and both catalogs concurrently, chooses a live preset, applies a descriptor-bounded pitch adjustment, sends one request and saves the binary response exclusively. It rejects redirects and uses 3 s metadata and 35 s synthesis deadlines. It is a trusted local example. For a long-running backend, also enforce the [size and queue budgets](GameMachine-6e.md) before buffering data.

## Troubleshooting

| Observation | Check |
|---|---|
| Connection refused or port busy | Read the listener startup line. Confirm the same port on both sides. The workbench port serves static files. Check /health before resuming speech. |
| 403 in a browser | Use a trusted loopback backend. The service checks Host, Origin and cross-site browser headers. Avoid a wildcard relay. |
| 400 or 415 | Check the JSON error code, content type, preset ID and numeric bounds. Fetch current catalogs after restart. Remove extra fields. |
| 413 or 504 | Split at sentence boundaries. A 504 can occur during upload, waiting or rendering. Discard stale work. |
| 503 with ready true | Limit outstanding misses and back off on OVERLOADED. UNAVAILABLE indicates shutdown. Reconnect after readiness returns. |
| ENGINE_FAILURE after deployment | Restart from one consistent project revision. Workers verify the synthesis fingerprint. Missing resources can prevent startup. |
| Aborted client or failed decode | Cancel the HTTP operation and ignore late completions. A lost connection may have no JSON. Check status and audio/wav before reading the entire binary response. A JSON error body cannot be decoded as speech. |
| File already exists | Choose another output name. The sample uses exclusive creation. |

## Verification

Run `node --test tests/service.test.js` with local socket permissions. Tests use ephemeral loopback ports and compare WAV bytes with synthesizeWav. They cover discovery, Unicode, typed overrides, malformed JSON and UTF-8, upload limits, worker errors, timeout, overload, disconnect recovery, port validation and shutdown. Run `npm test` for the whole suite and `npm run test:browser` for the independent workbench.

See [VS-03 measurements](VS-03.md) for reproduction, memory observations and concurrency results.

See [VS-04 verification](VS-04.md) for isolated memory measurements and browser decoding.
