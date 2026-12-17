// Sum integer paise. An odd local tax paisa goes to SGST.
export function calculate(lines, state) {
  const sums = { base: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
  const items = lines.map((line) => {
    const base = Math.round(line.rate * 100) * line.quantity;
    const tax = Math.round((base * line.gst) / 100);
    const igst = state === "Madhya Pradesh" ? 0 : tax;
    const cgst = Math.floor((tax - igst) / 2);
    const amounts = {
      base,
      cgst,
      sgst: tax - igst - cgst,
      igst,
      total: base + tax,
    };
    for (const key in sums) {
      sums[key] += amounts[key];
      amounts[key] /= 100;
    }
    return { ...line, ...amounts };
  });
  for (const key in sums) sums[key] /= 100;
  return { items, ...sums };
}
