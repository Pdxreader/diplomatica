---
name: scan-skill
description: Security check for a third-party skill, plugin or MCP server before it is added to this project. Use whenever someone wants to install, copy or update a skill from GitHub or anywhere else.
---

# Scan a skill before adding it

Uses NVIDIA SkillSpector (Apache-2.0), pinned to a version that has been tried here.

1. Get the skill as files, without installing or running it: a read-only `git clone --depth 1`
   into a new folder outside this repository. Note the commit.
2. Check the licence. MIT and Apache-2.0 are fine. CC BY-SA text must not be copied into our
   lessons or the paid data pack. No licence means do not copy it.
3. Scan just the skill's folder. `--no-llm` keeps its contents on this machine (package names
   may still be looked up on OSV.dev):

   ```sh
   uvx --python 3.13 skillspector==2.14.0 scan path/to/skill --no-llm
   ```

4. Read every file yourself, whatever the score. The score is a prompt to look, not a verdict:
   it rates harmless skills CRITICAL when it cannot fully parse a long file or sees any network
   call, and a clean score does not prove a skill is safe. Look for instructions to hide things
   from the user, network calls the job does not need, reads of keys, cookies or `~/.ssh`,
   hidden characters, encoded blobs, and hooks that run by themselves.
5. Explain each HIGH finding by its line in the file. If one cannot be explained, do not add
   the skill, and tell the owner why.
6. Copy only the files needed into `.claude/skills/<name>/` with its licence file, and add a
   row to `.claude/skills/README.md` with the source, commit, licence and scan result.
