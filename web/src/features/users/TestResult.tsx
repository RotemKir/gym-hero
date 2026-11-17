import { TEST_RESULT_TEXT, testResultClass, type TestState } from './user-rules.ts';

// The outcome of a key test: plain coloured text, never stored and never a toast.
export function TestResult({ state }: { state: TestState }) {
  return state === null ? null : (
    <span className={testResultClass(state)} role="status">
      {TEST_RESULT_TEXT[state]}
    </span>
  );
}
