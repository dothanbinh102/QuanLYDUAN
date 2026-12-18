import { useState } from 'react';
import './student.css';

export function useStudentAction() {
  const [state, setState] = useState({ busy: false, message: '', error: '' });
  const run = async (action, onSuccess) => {
    setState({ busy: true, message: '', error: '' });
    try {
      const result = await action();
      setState({ busy: false, message: result?.message || '', error: '' });
      onSuccess?.();
    } catch (error) {
      setState({ busy: false, message: '', error: error.message });
    }
  };
  return { ...state, run };
}

export function ActionFeedback({ action }) {
  return <>
    {action.error && <p className="error student-feedback" role="alert">{action.error}</p>}
    {action.message && <p className="student-feedback" role="status">{action.message}</p>}
  </>;
}

export function localDate(value) {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-');
  return [day, month, year].join('/');
}

export const jobType = { INTERNSHIP: 'Thực tập', FULLTIME: 'Việc làm' };
