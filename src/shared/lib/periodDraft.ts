export function periodIsValid(draft: { periode: string; from: string; to: string }) {
  return draft.periode !== 'custom' || (draft.from !== '' && draft.to !== '' && draft.from <= draft.to)
}
