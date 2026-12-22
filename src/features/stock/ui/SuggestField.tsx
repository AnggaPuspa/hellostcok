import { TextField } from '@/shared/ui/atoms/TextField.tsx'

type SuggestFieldProps = {
  label: string
  name: string
  value: string
  options: string[]
  onChange: (value: string) => void
}

export function SuggestField({ label, name, value, options, onChange }: SuggestFieldProps) {
  const listId = `${name}-options`

  return (
    <>
      <TextField
        label={label}
        name={name}
        value={value}
        list={listId}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {options.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </>
  )
}
