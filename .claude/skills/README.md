# Skills used on this project

Claude Code loads these in any session that works in this repository. Scan before adding
another: see `scan-skill/`.

| Skill | From | Commit | Licence | SkillSpector 2.14.0 |
| --- | --- | --- | --- | --- |
| `mcp-builder` | [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/mcp-builder) | `719bc4d` | Apache-2.0 | 100, "do not install". Read by hand: see below |
| `validate-data` | [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins/tree/main/data/skills/validate-data) | `cda82fc` | Apache-2.0 | 0, safe |
| `supply-chain-risk-auditor` | [trailofbits/skills](https://github.com/trailofbits/skills/tree/main/plugins/supply-chain-risk-auditor/skills/supply-chain-risk-auditor) | `c8b8821` | CC BY-SA 4.0 | 100, "do not install". Read by hand: see below |
| `seo-drift` | Rules adapted from [AgriciDaniel/claude-seo](https://github.com/AgriciDaniel/claude-seo/tree/main/skills/seo-drift) | `63e1a59` | MIT | 7, safe (the original) |
| `scan-skill` | Ours. Runs [NVIDIA SkillSpector](https://github.com/NVIDIA/SkillSpector) | 2.14.0 on PyPI | MIT (tool: Apache-2.0) | n/a |

Each folder keeps its own licence. The repository's MIT licence does not cover them.

## The two "do not install" scores

Checked 2026-12-28. Every HIGH finding was traced to its line and is a false alarm:

- `mcp-builder`: three long guides the scanner could not fully parse, and the words "access
  tokens" in a paragraph on login security. The rest is example code calling
  `api.example.com` and `npx` commands without a pinned version.
- `supply-chain-risk-auditor`: one long script it could not fully parse, network calls to the
  package registries and advisory databases the audit exists to query, and "/etc/passwd" in a
  comment about blocking that attack. It reads the `gh` login token and sends it only to
  api.github.com.

No hidden characters, encoded blobs, or self-running hooks in either.

## Changes from the originals

- `validate-data`: removed a link to a file that is not included here.
- `supply-chain-risk-auditor`: its test files are left out.
- `seo-drift`: rewritten to compare two builds instead of live pages. The original needs its
  whole plugin, which adds hooks that run when Claude reads or edits files.

## Good to know

- `supply-chain-risk-auditor` needs `api.osv.dev`, `api.npmjs.org` and `api.github.com`. Where the
  network blocks them it reports "not established", which is not a pass. `npm audit` covers
  known advisories there.
- `mcp-builder/scripts/evaluation.py` calls the paid Anthropic API. Ask the owner before running it.
