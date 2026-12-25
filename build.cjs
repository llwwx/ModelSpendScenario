const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const read = (x) => fs.readFileSync(path.join(root, x), "utf8").replaceAll("\r\n", "\n");
const sample = {
  fixture: JSON.parse(read("examples/fixture.json")),
  variant: JSON.parse(read("examples/variant.json")),
};
const inline = (s) => s.replace(/<\/script/gi, "<\\/script");
const page = read("src/template.html")
  .replace("/*CORE*/", () => inline(read("core.cjs")))
  .replace("/*SAMPLES*/", () => inline(JSON.stringify(sample)))
  .replace("/*UI*/", () => inline(read("src/ui.js")));
fs.writeFileSync(path.join(root, "index.html"), page);
