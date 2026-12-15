import { useState } from 'react';

/**
 * Form state with client-side validation AND server-side field errors.
 * If onSubmit throws an ApiError with `details`, those messages appear
 * under the matching fields.
 */
export function useForm({ initial, validate = () => ({}), onSubmit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const setValue = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setValue(name, type === 'checkbox' ? checked : value);
  };

  const field = (name) => ({ id: `f-${name}`, name, value: values[name] ?? '', onChange: handleChange, 'aria-invalid': errors[name] ? 'true' : undefined });

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setSubmitError('');
    const found = Object.fromEntries(Object.entries(validate(values) || {}).filter(([, v]) => v));
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`f-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      if (err.details) setErrors(err.details);
      setSubmitError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = (next = initial) => {
    setValues(next);
    setErrors({});
    setSubmitError('');
  };

  return { values, setValues, setValue, errors, setErrors, submitting, submitError, handleChange, handleSubmit, field, reset };
}
