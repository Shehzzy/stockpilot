import { AlertCircle } from 'lucide-react';

export const inputClass = (error) =>
  `block w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-slate-50 sm:text-sm ${
    error ? 'border-red-400' : 'border-slate-300'
  }`;

/** Label + control + hint/error. Pass the control as children with id `f-${name}`. */
export default function Field({ name, label, error, hint, required, className = '', children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={`f-${name}`} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`f-${name}-error`} className="mt-1.5 flex items-center gap-1 text-sm text-red-600">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

/** Convenience: <Input form={form} name="email" label="Email" /> */
export function Input({ form, name, label, required, hint, className = '', ...rest }) {
  return (
    <Field name={name} label={label} error={form.errors[name]} hint={hint} required={required} className={className}>
      <input {...form.field(name)} aria-describedby={form.errors[name] ? `f-${name}-error` : undefined} className={inputClass(form.errors[name])} {...rest} />
    </Field>
  );
}

export function Select({ form, name, label, required, options, placeholder, hint, className = '', ...rest }) {
  return (
    <Field name={name} label={label} error={form.errors[name]} hint={hint} required={required} className={className}>
      <select {...form.field(name)} className={inputClass(form.errors[name])} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const opt = typeof o === 'object' ? o : { value: o, label: o };
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </select>
    </Field>
  );
}

export function Textarea({ form, name, label, required, hint, className = '', rows = 4, ...rest }) {
  return (
    <Field name={name} label={label} error={form.errors[name]} hint={hint} required={required} className={className}>
      <textarea {...form.field(name)} rows={rows} className={inputClass(form.errors[name])} {...rest} />
    </Field>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
