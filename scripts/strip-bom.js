const fs = require("fs"), path = require("path");
const skip = new Set(["node_modules", ".git", ".next", ".venv", "dist"]);
const ok = /\.(ts|tsx|js|mjs|json|sql|md|yml|yaml|txt|example|py|toml)$/;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (ok.test(e.name)) {
      const b = fs.readFileSync(f);
      if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) {
        fs.writeFileSync(f, b.subarray(3));
        console.log("fixed", f);
      }
    }
  }
}
walk(".");