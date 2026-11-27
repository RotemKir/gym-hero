import { TEST_RESULT_TEXT, testResultClass, type TestState } from './user-rules.ts';

// The outcome of a key test: plain coloured text, never stored and never a toast.
// The status wrapper is always there, because a screen reader announces changes inside a live
// region that exists and not a region that appears together with its text.
export function TestResult({ state }: { state: TestState }) {
  return (
    <span role="status">
      {state !== null && <span className={testResultClass(state)}>{TEST_RESULT_TEXT[state]}</span>}
    </span>
  );
}
