export function download(filename, content, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const number = (x) =>
  Math.abs(x) > 0 && Math.abs(x) < 0.01
    ? x.toExponential(3)
    : Number(x.toPrecision(4)).toLocaleString("en-US", {
        maximumFractionDigits: 4,
      });
export const csv = (rows) =>
  rows
    .map((row) =>
      row
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\n");
