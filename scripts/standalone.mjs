// Inline the production bundle as a self-contained document, including offline music.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { build } from "vite";

const result = await build({
  configFile: false,
  base: "./",
  build: { write: false, modulePreload: false, rollupOptions: { input: "index.html" } },
});
function file(ext) {
  const item = result.output.find((o) => o.fileName.endsWith(ext));
  return item.type === "chunk" ? item.code : String(item.source);
}
const files = {};
for (const name of readdirSync("public/winter")) {
  const mime = { mp3: "audio/mpeg", webp: "image/webp", woff2: "font/woff2" }[name.split(".").pop()];
  if (mime) files[name] = "data:" + mime + ";base64," + readFileSync("public/winter/" + name, "base64");
}
const font = files["serif.woff2"];
delete files["serif.woff2"];
const css = file(".css").replace(/url\([^)]*serif\.woff2[^)]*\)/, "url(" + font + ")");
if (!css.includes(font)) throw Error("Missing embedded font");
const notices = ["OFL", "FluidR3"].map((f) => readFileSync("public/winter/" + f + ".txt", "utf8")).join("\n");
const doc = file(".html")
  .replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () => `<script id="media" type="application/json">${JSON.stringify(files)}</script>
<script type="module">${file(".js").replaceAll("</script", "<\\/script")}</script>
<!--${notices}-->
</body>`,
  );
writeFileSync("dist/只有你听到.html", doc);
