# Fix Query SQL tool's SAP RFC SDK resolution

## Context

The `query_sql` tool (`pi_agent/agent/tools.ts:165`) shells out to `python cli.py rfcquery …` (tools.ts:247). The Python side (`pi_agent/commands/rfcquery_cmd.py`) imports `sap.rfc` (pyrfc 3.4) and calls `RFC_READ_TABLE`. Today the tool fails frequently with errors like:

- `DLL load failed while importing _cyrfc: 找不到指定的模块`
- `module 'pyrfc' has no attribute 'Connection'`

Root cause: pyrfc's native extension `_cyrfc` cannot locate `sapnwrfc.dll` at import time, because:

1. **`SAPNWRFC_HOME` is never set by the project.** The system env may point elsewhere, but the project never pins it to the project-local SDK at `E:\code\prd_agent\nwrfcsdk\nwrfcsdk`. pyrfc reads `SAPNWRFC_HOME` first.
2. **PATH is set too late and to the wrong thing.** `rfcquery_cmd.py:13` only prepends `…\lib` to `PATH`. It does not set `SAPNWRFC_HOME`, and the prepended path is computed from `Path(__file__).parent.parent.parent / "nwrfcsdk" / "nwrfcsdk" / "lib"` — a relative computation that breaks if the file is moved or imported from a different CWD.
3. **`sap` namespace collision.** A stray `sap` package from another project is importable from site-packages, so `import sap.rfc` does not necessarily bind to pyrfc — it binds to whatever `sap` namespace entry wins. The error `module 'pyrfc' has no attribute 'Connection'` is the symptom of `_cyrfc` failing to load.

Goal: make the Query SQL tool reliably use **only** the project-local SDK at `E:\code\prd_agent\nwrfcsdk\nwrfcsdk` (no system fallback) and import pyrfc unambiguously, so the test case (`KNA1` where `KUNNR = '0000900287'` → `NAME1 = (冻结)北京凯普梭科技有限公司`) passes. The SDK path is pinned in `.env` so it is explicit and editable per-deployment.

## Plan

### 1. Fix SDK resolution in `pi_agent/commands/rfcquery_cmd.py`

Replace the current lines 12–15:

```python
_sdk_lib_path = Path(__file__).parent.parent.parent / "nwrfcsdk" / "nwrfcsdk" / "lib"
if _sdk_lib_path.exists():
    os.environ['PATH'] = str(_sdk_lib_path) + os.pathsep + os.environ.get('PATH', '')
```

with a robust resolver that:

- Computes candidate SDK roots in priority order:
  1. `SAP_NWRFCSDK_HOME` env var (loaded from `.env` via `cli.py`'s `load_env_file()`). If relative, resolved against the project root.
  2. Project-local default: `Path(__file__).resolve().parent.parent.parent.parent / "nwrfcsdk" / "nwrfcsdk"` (absolute, immune to CWD changes).
- For the first candidate whose `lib/sapnwrfc.dll` exists:
  - **Force-set** `os.environ['SAPNWRFC_HOME'] = <root>` (override any system value, so the project-local SDK always wins).
  - Prepend `<root>/lib` to `PATH` (idempotent).
- If none validates, print a JSON error result (`success: false, error: "SAP RFC SDK not found"`) and exit 1 — fail loudly instead of letting `import sap.rfc` produce confusing `pyrfc has no attribute` errors.

No system fallback (`E:\code\sapSdk\…` is deliberately ignored). The path is pinned via `.env`'s `SAP_NWRFCSDK_HOME`; users who relocate the SDK only edit `.env`.

### 2. Use pyrfc's canonical API instead of the `sap.rfc` namespace

In `execute()` (rfcquery_cmd.py:40+), replace:

```python
import sap.rfc
if not sap.rfc.rfc_is_available(): …
rfc_conn = sap.rfc.connect(ashost=…, sysnr='00', client=…, user=…, passwd=…)
```

with:

```python
from pyrfc import Connection, rfc_is_available
if not rfc_is_available():
    # JSON error: "RFC SDK 未安装"
    return 1
rfc_conn = Connection(ashost=connection._host, sysnr=os.getenv('SAP_SYSNR', '00'),
                      client=connection._client, user=connection._user,
                      passwd=connection._password)
```

Reason: pyrfc 3.4 exposes `Connection` directly from `pyrfc`. The `sap.rfc` namespace is a separate package layout that collides with the other project's `sap` package. Importing from `pyrfc` avoids the namespace collision entirely.

### 3. Make `sysnr` configurable & pin SDK path in `.env`

Currently hard-coded to `'00'` (rfcquery_cmd.py:56). Read from `SAP_SYSNR` env var, default `'00'`. Add to `pi_agent/.env.example`:

```
# SAP RFC SDK 根目录（包含 lib/sapnwrfc.dll 的 nwrfcsdk 目录，仅使用项目本地 SDK）
SAP_NWRFCSDK_HOME=E:/code/prd_agent/nwrfcsdk/nwrfcsdk
# SAP 实例号（默认 00）
SAP_SYSNR=00
```

The actual `.env` should set `SAP_NWRFCSDK_HOME` to the on-disk path. The helper resolves a relative value against the project root.

### 4. Hoist SDK bootstrap into `pi_agent/cli.py`

Move the SDK-resolution block (the candidate-list + `SAPNWRFC_HOME`/PATH setter from step 1) into `pi_agent/cli.py`, placed immediately after `load_env_file()` (cli.py:18) and before the `from commands import CommandRegistry` import at cli.py:21. This way every command — not just `rfcquery` — gets `SAPNWRFC_HOME` set before any `import sap.*` / `from pyrfc import …` runs. Extract the resolver into a small helper (e.g. `pi_agent/commands/core/sap_sdk.py`) so `cli.py` and `rfcquery_cmd.py` share one implementation and cannot drift. `rfcquery_cmd.py` then just imports the helper and calls it (idempotent — safe to call twice).

The helper's contract:
- `resolve_sap_nwrfc_home() -> Path | None`: returns the resolved SDK root or None.
- `configure_sap_sdk_env() -> None`: sets `SAPNWRFC_HOME` and prepends `lib` to `PATH`. No-op if already configured correctly; prints nothing on success (the rfcquery command will emit a JSON error if the SDK is missing when it actually tries to import).

## Critical files

- `pi_agent/commands/core/sap_sdk.py` — **new** small helper: `resolve_sap_nwrfc_home()` + `configure_sap_sdk_env()`.
- `pi_agent/cli.py` — call `configure_sap_sdk_env()` right after `load_env_file()` (cli.py:18), before command imports (cli.py:21).
- `pi_agent/commands/rfcquery_cmd.py` — replace lines 12–15 with a call to the helper; rewrite `import sap.rfc` / `sap.rfc.connect` (lines 44, 54–60) to `from pyrfc import Connection, rfc_is_available`; read `sysnr` from `SAP_SYSNR`.
- `pi_agent/.env.example` — add `SAP_NWRFCSDK_HOME` and `SAP_SYSNR=00` documentation lines.
- `pi_agent/agent/tools.ts:247` — reference only; the Node shell-out does not need to change, but verify the spawned process inherits env vars correctly (it does via `execAsync` defaults).

## Verification

1. Run the failing import directly to confirm the fix resolves the DLL:
   ```bash
   cd /e/code/prd_agent/pi_agent
   python -c "from pyrfc import Connection, rfc_is_available; print('available:', rfc_is_available())"
   ```
   Expect: `available: True` with no `DLL load failed` message.

2. Run the CLI end-to-end with the user's test case:
   ```bash
   cd /e/code/prd_agent/pi_agent
   python cli.py rfcquery KNA1 --fields NAME1 --where "KUNNR = '0000900287'" --limit 5
   ```
   Expect JSON output where `rows[0]['NAME1']` contains `(冻结)北京凯普梭科技有限公司`.

3. Run via the Node tool to confirm the full stack works (the original failure path):
   ```bash
   cd /e/code/prd_agent/pi_agent/agent
   # trigger querySqlTool via the agent harness, or via a small node script that imports tools.ts and calls execute
   ```
   Confirm the result JSON contains the expected `NAME1`.

4. Sanity-check that `sysnr` now respects `SAP_SYSNR` env var (set `SAP_SYSNR=01` in `.env`, re-run, confirm connection still forms — or fails with a clear connection error if `01` is wrong, proving the env var is read).
