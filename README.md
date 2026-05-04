# DevLog

Task tracker for an engineering team with four built-in AI agents (prioritize, decompose, status update, free-form bulk-edit).

## Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The board auto-seeds on first boot.

For the AI features, copy `.env.example` to `.env` and set `OPENAI_API_KEY`. The board, CRUD, filters, kanban, and search all work without a key — only the agent buttons gate on it.

| Var | Purpose |
|---|---|
| `OPENAI_API_KEY` | Required for AI features. Without it, agent buttons are disabled with an inline notice. |
| `OPENAI_MODEL` | Chat model. Defaults to `gpt-5.4-nano`. |
| `DATABASE_URL` | SQLite path. Defaults to `file:./devlog.db`. |
| `DEVLOG_DISABLE_AUTOSEED` | Set to `true` to skip auto-seed (used by tests). |

## What's in it

- Tasks: title, description, status (`todo` / `in-progress` / `done`), priority (`low` / `medium` / `high`), assignee, subtasks, timestamps. Full CRUD.
- Two views (table + kanban), status/priority/assignee filters, sort, search, multi-select with bulk mark-done / delete, keyboard shortcuts.
- Four AI agents, all button-driven (no chat UI):
  - **Prioritize** — "Plan my day": picks 3–5 tasks to start with, each with a typed signal (`stuck` / `aging` / `momentum` / `unblocking` / `high-prio`) and a one-sentence rationale.
  - **Decompose** — breaks a task into 3–6 subtasks. If the task is too vague, it asks 2–3 clarifying questions first; user answers are replayed on a second call to ground the result.
  - **Status update** — drafts a Slack-style update for the current user with sections (shipped / in-flight / blocked / next) and a tone tag.
  - **Organize** — "Bulk-edit by plain English": free-form prompt → typed proposals (status / priority / title / append-to-description) → user reviews/unticks rows in a diff modal → deterministic apply.

## Architecture

Layered, with constructor injection. No DI container.

- **Routes** under `app/api/v1/` are thin: parse, call a service or agent, return JSON. A single `handle()` wrapper owns try/catch, error→status mapping (`NotFoundError → 404`, `ValidationError`/`ZodError → 400`, `LLMError → 502`, else `500`), correlation ID, and JSON serialization. Every error response includes a `requestId` (also logged server-side).
- **`lib/server/`** holds everything server-only behind a `'server-only'` import barrier — services and repositories under `tasks/`, the `LLMClient` wrapper under `llm/`, the agents and their runtime under `agents/`, and the Drizzle setup under `db/`.
- **`lib/client/`** is the browser-safe side: typed HTTP wrappers (`TaskClient`, `AgentClient`, `SeedClient`) over a shared `HttpClient` base.
- **`lib/shared/`** holds types, Zod schemas, and error classes that are safe on either side of the boundary.
- **Services** own business logic and never write SQL. **Repositories** own Drizzle queries.
- **Agents** depend on the `LLMClient` interface only; provider swap is a one-line change in the factory.
- **Zod** at every boundary: HTTP request body, LLM final output, tool-call arguments.
- **Migrations** live in `drizzle/`, generated via `npm run db:generate` and applied automatically on first DB access.

### Agent runtime

Three of the four agents (Prioritize, Status update, Organize) and the loop variant of Decompose all extend a shared `LoopAgent<TInput, TResult>` base class. Adding a new agent = a system prompt + an output Zod schema + a tool whitelist (~30 LOC of feature-specific code). The runtime:

1. Calls the LLM with messages + tool definitions + a strict JSON-schema response format.
2. If the LLM emits `tool_calls`, runs them in parallel against a typed registry, appends pair-ordered events to the trace, and feeds tool results back as `role: 'tool'` messages.
3. Loops up to 10 turns, then validates the final JSON output against the agent's Zod schema.
4. Tools today: `list_tasks` (status / priority / assigneeId / `since` / `staleFor` filters), `get_task`, `list_users`.

The OpenAI client uses the **Responses API** (`responses.create`) and runs in strict json-schema mode. Provider errors are mapped to user-friendly messages (401 → "key rejected", 429 → "rate-limited", `APIConnectionTimeoutError` → "timed out after 60s", etc.).

## Storage

SQLite (`./devlog.db`) via `better-sqlite3` + Drizzle ORM. WAL journal mode, foreign keys on.

- **Why:** real schema, real query language; file-based, so `npm install && npm run dev` just works with no external setup; synchronous driver keeps the code clean for a single-user demo.
- **Limits:**
  - not multi-process safe
  - not networked
  - subtasks are stored as a JSON column on the task row (simpler queries; harder to ask "tasks with N+ subtasks"); user list is hardcoded in `lib/shared/models/user.ts` (no users table).

The board auto-seeds when the `tasks` table is empty, 60 tasks, main user is `u1` (Anna K.), has around 20 tasks.

## Decisions, tradeoffs, dev notes

### Architecture & code structure
- Runtime: picked Next.js API routes, Express would require more setup and friction (not worth here), skipped server Actions because using routes is a common approach among a lot of programming languages, so I went with something standard and what I am used to. Additionally routes should be more flexible in terms of splitting the app into 2 separate ones. Also I like explicit route management defined in code.
  - Added explicit request handling wrapper that also acts as an error handler with centralized logic.
  - Defined server error structure for easier processing on client side.
  - Added `lib/client` classes in order to easily manage request to server from client side
- Mix between OOP and functional paradigm.
  - OOP provides structural and organizational benefits, for ex. inheritance for agents, common 3 layer architecture, dependencies in constructor, etc.
  - Functional approach for simplicity in some cases.
- Split `/lib` into 3 folders, `/client`, `/server`, `/shared`, for clear distinction between application layers.
- `@` path alias for more convenient imports.
- `/api` folder has versioning (currently at `/v1`), follows best practices, allows convenient extendibility in the future, base path is in `lib/client/index.ts`.
- `app/page.tsx` uses task service directly, since it's in RSC context, otherwise it would have been doing HTTP call through clients.
- Tailwind 4 with CSS-first config (`@theme` in `globals.css`, no `tailwind.config.ts`). Didn't pull in a component library, just wrote my own CSS classes (`.btn`, `.input`, `.badge`, etc.) in `globals.css`. Tailwind utilities used for layout and spacing inside components.
- Added toast for silent failures, avoid library for simplicity.
  - Bulk operations use `Promise.allSettled` with a single aggregated toast, instead of N stacked red toasts.

### AI agent design
- Chat UI would be overcomplication, so I decided to just go with simple buttons and forms.
- `LoopAgent` as a base class for other agents planning to use function calling loop, easy to follow for new agents.
- Reuse `zod` schemas to create separate JSON schemas for OpenAI, avoid code duplication, more safety.
- A tool failure doesn't fail the entire loop, it's up to model to decide what happens when it sees an error.
  - Potentially this should be reviewed and might be changed to insta return from loop in case of specific errors (like some Auth error, which is not going to magically fix itself on retry).
- Added tool events collecting, in order to make it more obvious on UI that the agent was using tools. Tool call request / result are paired on UI for better UX (though they are delivered at the end of agentic run, not in real time, implemented this way for simplicity purpose).
- Agents
  - (A) Prioritize
      - Agentic, picks the tasks it wants to see with different params in order to prioritize, based on different criteria, provides user with steps and results.
  - (B) Decompose
     - Weak agentic, it's agentic in a sense of having multiple steps that might require more input from user. Added `get_task` tool for the sake of having tool, realistically it's easier to just get task info and add it to prompt. Didn't really find a good way to use tools in this case, as a single LLM prompt should literally be enough here.
  - (C) Status update 
    - Agentic, has a tool and variations for the calls it can make with it, decides itself what kinds of task groups it needs in order to create status, currently works on weekly basis.
    - Potential improvement - generate status based on time period (daily, weekly, etc.).
  - (D) Organize tasks
    - Partial success on edits by design, one problematic operation should not impact the rest, also results are reflected to UI.
    - Description edits - only addition allowed for safety, avoids potential description destruction.
    - Max 20 proposals, keeping it reasonable for now.
    - Two steps agent, after confirmation, edits are executed directly, there is no point in launching the agent, this would just add potential inconsistency and just waste tokens, instead of giving real benefit.
    - Reassign is not allowed, would require additional changes which are complicating.
- List tasks returns full task data. We can return not all data (for example avoid returning description, subtasks), and then make agent retrieve these details by `get_task` separate call. Technically this will make our agents more "agentic", but I decided to keep it simple since in current scope we can retrieve everything needed by one call (`list_tasks`), and splitting it would likely just be "showing off", instead giving actual benefits. In a real system, we would likely split these because subtasks would be bigger items, and they would not be just listed as json in the main task, so in a real system I would consider something like `get_subtasks` info tool, which would retrieve subtasks by task 1.
- Added a max steps option into agentic loops to avoid hallucination into an infinite loop.
- Mock LLM was added to simply let UI load the main dashboard and singal to user that AI features are disabled, basically avoid blocking CRUD functionality. Failing fast without key would be better in a real system (if it would even store key in `.env`). 
- Get current user never became a tool call, because there is no point in it pretty much. Current user can be derived from the app context and provided to agent with initial prompt (as it's done with some agents), so it just easier to give it by default where needed.

### Tradeoffs, known limitations, concerns
- Tasks have string as id, intially planned to make it user friendly like `DEV-123`, but realistically it's inconvenient to generate new ids. UUID is likely not the way to go, because it would be inconvenient for users, same as simply making id as integer, if we would have 2 projects, the ids might sound complicating without prefix. Likely fix is to have both prefix and id as different fields and then concat them when needed for UX.
  - As temporary solution added `nextId()`, which is ugly but works for this scope.
- Subtasks live inside a single field in the task entity. In a real system we would likely just be able to attach one task entity to another, and link via FKs, but in this scope creates more problems (circular dependency, etc.).
- Static users list for simplicity, no FK constraint between tasks and users.
- Skipped `OpenAIClient` retry layer, SDK already retries in some cases, more on top of this would be overengineering at this scope
- No streaming responses, they would give better UX but also more complications at this scope.
- Some updates in `TaskService` require read first, then update, for example we need to check if status changed, before bumping `statusChangedAt`. Has potential problems with two similar operations done at the same time or within some milliseconds. Acceptable in current local only scope. In real project would need a better solution, maybe having a different table for change logs, depends on actual requirements.
- Organize tasks can potentially hallucinate with non existing users, would require tuning in real world scenarios.
- Organize tasks agent should also be regulated by permissions in real life scenarios, not applicable in this context.
- Forgot to add `/src` folder to root during refactoring, decided to keep this way, but in real project I would move code there, so the project is more organized and we have `/tests` folder that mirrors src.
- List task in a real app would probably need to be more sophisticated, and either retrieve only limited number of fields, or have params that allow description retrieval and things like this. With description specifically, it can be very long, meaning unnecessary load for database if we retrieve every time without need. 

### Out of scope (deliberate)
- `vitest` was added but no test were created
- Deletes are permanent.
- Skipped subtasks editing, since it competes with decompose agent for reviewers attention, and it's likely irrelevant here
- Logging
