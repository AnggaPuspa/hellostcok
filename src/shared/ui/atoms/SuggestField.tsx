import { useId, type ComponentProps } from 'react'
import { TextField } from './TextField.tsx'

type SuggestFieldProps = Omit<ComponentProps<typeof TextField>, 'list'> & {
  options: string[]
}

export function SuggestField({ options, ...props }: SuggestFieldProps) {
  const listId = useId()
  return (
    <>
      <TextField {...props} list={listId} autoComplete="off" />
      <datalist id={listId}>
        {options.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </>
  )
}
