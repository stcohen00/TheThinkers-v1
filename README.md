# TheThinkers MCP

A Model Context Protocol (MCP) server that exposes a **council of thinkers** —
historical and contemporary figures with distinctive styles for addressing
questions, issues, and challenges. Clients (VS Code, web, mobile, voice) can:

- list / get / add / update / delete thinkers
- ask the server to **pair an opposing duo** for a topic
- **convene the council** to produce a multi-turn discourse, optionally with a
  neutral moderator synthesis

## Individual web experience

Run `npm ci --prefix web` then `npm run build --prefix web`. For local HTTP use,
set `$env:WEB_DIST = (Resolve-Path .\web\dist).Path` before starting the server.
Use `LLM_PROVIDER=stub` for a scripted preview only.

Ask a question directly or expand the optional cast settings. The default pair
offers independent positions, tests them in rebuttals and gives one reasoned
answer. Select a speaker for their own answer, or ask everyone to revisit the
question. A direct reply replaces the previous conclusion; **Refresh answer**
weighs the whole transcript again.

Enable **Let thinkers pause** to allow one request for context per exchange.
Answer as yourself or skip to finish. Sessions, including pending questions,
are stored in this browser and can be exported as Markdown.

## Production release

See [Deploy to Azure](docs/DEPLOY.md) for the subscription bootstrap and the
manual GitHub Actions preview/deploy workflow. Production uses Azure OpenAI,
not the offline preview. No release is triggered by a push.

## Quick start

```pwsh
npm install
copy .env.example .env   # then edit values
npm run build

# stdio (for local clients like VS Code MCP)
npm run start:stdio

# HTTP (Streamable HTTP transport, for cloud / remote clients)
npm run start:http
```

## Configuration

See [.env.example](.env.example). Highlights:

- `STORAGE_DRIVER` — `json` (default, file-backed) or `cosmos` (Azure Cosmos DB NoSQL)
- `LLM_PROVIDER` — `azure-openai` (default), `openai`, or `stub` (offline / tests)
- Auth: when an API key env var is unset, the server falls back to
  `DefaultAzureCredential` (Managed Identity in Azure, `az login` locally).

## MCP tools

| Tool              | Purpose                                                   |
| ----------------- | --------------------------------------------------------- |
| `list_thinkers`   | List all thinkers                                         |
| `get_thinker`     | Fetch one by id                                           |
| `add_thinker`     | Create a new thinker (id auto-derived from name if omitted) |
| `update_thinker`  | Partial update                                            |
| `delete_thinker`  | Remove a thinker                                          |
| `pair_thinkers`   | Suggest the most opposed pair for a topic                 |
| `convene_council` | Run a discourse between an opposed pair on a topic        |

## Thinker shape

```jsonc
{
  "id": "marcus-aurelius",
  "name": "Marcus Aurelius",
  "era": "121–180 CE",
  "domain": ["philosophy", "leadership"],
  "tagline": "Stoic emperor; duty before self.",
  "style": "Terse, second-person reminders to oneself; cosmic perspective; emphasis on virtue and impermanence.",
  "characteristics": [
    "Reframes setbacks as raw material for virtue.",
    "Asks what is in your control vs. not.",
    "Speaks plainly; distrusts rhetoric."
  ],
  "axes": {
    "individual_vs_collective":  0.3,
    "tradition_vs_progress":    -0.6,
    "empirical_vs_intuitive":    0.0,
    "optimist_vs_skeptic":      -0.2
  }
}
```

The **opposing-pair** algorithm scores root-mean-square distance over the
union of axis keys plus one point per speaker whose domain shares a word
with the topic. With no domain matches it chooses by contrast alone.
You can use any axis names you like — pairing degrades gracefully when
thinkers don't share axes.

## Connecting from VS Code (stdio)

Add to your VS Code MCP config:

```jsonc
{
  "mcpServers": {
    "thethinkers": {
      "command": "node",
      "args": ["${workspaceFolder}/dist/bin/stdio.js"]
    }
  }
}
```

## Connecting from a remote client (HTTP)

Endpoint: `POST /mcp` (initialize), then `GET /mcp` for SSE stream and
`DELETE /mcp` to terminate. Health: `GET /healthz`.

## Container

```pwsh
docker build -t thethinkers-mcp:0.1.0 .
docker run --rm -p 8080:8080 --env-file .env thethinkers-mcp:0.1.0
```
