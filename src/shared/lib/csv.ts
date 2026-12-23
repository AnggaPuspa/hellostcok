type Cell = string | number

function escapeCell(value: Cell) {
  let text = String(value)
  // Stop spreadsheet apps from running a cell as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(header: string[], rows: Cell[][]) {
  return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n')
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** UTF-8 BOM so Excel reads Indonesian text correctly. */
export function downloadCsv(filename: string, header: string[], rows: Cell[][]) {
  downloadBlob(filename, new Blob([`\uFEFF${toCsv(header, rows)}`], { type: 'text/csv;charset=utf-8' }))
}

export function csvFilename(name: string) {
  return `${name}-${new Date().toISOString().slice(0, 10)}.csv`
}
