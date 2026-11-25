---
name: Workspace environment quirks
description: Side effects of ordinary shell commands in this workspace that are easy to trigger by accident.
---

Running `python3` from the shell silently adds a Python module to the project's run configuration (it shows up as an unexpected change to the project config file).

**Why:** this is a Node-only project; the user did not ask for Python, and the change would be committed with their work.

**How to apply:** use Node or the file-edit tools for scripted edits here. If Python was run, remove the Python language module again through the package-management tooling before finishing.
