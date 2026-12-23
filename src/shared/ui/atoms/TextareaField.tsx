import type { ReactNode, TextareaHTMLAttributes } from 'react'
import { Text } from './Text.tsx'

type TextareaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: ReactNode
  invalid?: boolean
}

export function TextareaField({ label, hint, invalid = false, id, name, className = '', ...props }: TextareaFieldProps) {
  const fieldId = id ?? name

  return (
    <label className={`hs-field ${className}`.trim()} htmlFor={fieldId}>
      <Text as="span" className="hs-label">{label}</Text>
      <textarea
        id={fieldId}
        name={name}
        className={`hs-input hs-textarea ${invalid ? 'hs-input-invalid' : ''}`.trim()}
        {...props}
      />
      {hint ? <Text as="span" className={invalid ? 'hs-hint hs-hint-invalid' : 'hs-hint'}>{hint}</Text> : null}
    </label>
  )
}
