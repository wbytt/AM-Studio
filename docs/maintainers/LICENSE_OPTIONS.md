# License selection (decision required)

There is intentionally **no `LICENSE` file** in this repository yet. A public GitHub repository without a license is not automatically open source; default copyright restrictions still apply.

Choose and add a license only after confirming that the project code, UI assets, audio asset, and any copied snippets can be distributed under it. Dependency licenses remain separate.

## Common choices

### MIT
A short, permissive license. It generally allows use, modification, redistribution, and commercial reuse, provided the copyright and license notice are retained. This is a common fit when the goal is broad reuse with minimal conditions.

### Apache-2.0
Permissive like MIT, with an explicit patent license and additional notice requirements. A reasonable choice if patent terms are important.

### GPL-3.0-or-later
A copyleft license. Distributed derivative works generally need to be made available under GPL-compatible terms. Choose this if keeping downstream modifications open is a deliberate goal.

## Practical recommendation

If the intention is to let students and hobbyists freely reuse and adapt AM Studio, MIT is the simplest starting candidate. If patent licensing is a concern, review Apache-2.0. If you want downstream distributed derivatives to remain open, review GPL-3.0-or-later.

Before publishing the repository as public:
1. Decide which license applies to your original code.
2. Confirm you have the right to license every included original asset.
3. Add the full, unmodified license text as a root-level file named `LICENSE`.
4. Update the license statement in `README.md` and `README_EN.md`.

Do not add a license just to make the repository look complete. If ownership or third-party provenance is uncertain, keep the repository private until it is resolved.
