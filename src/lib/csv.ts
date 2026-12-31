// Excel opens this file directly. The first sign makes Marathi text readable in Excel.
export function toCsv(head: string[], rows: (string | number | null)[][]) {
  // A cell that starts like a formula is made plain text, so a typed name can never run in Excel.
  const cell = (v: string | number | null) => { const s = String(v ?? ''); return `"${(typeof v === 'string' && /^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  return '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
