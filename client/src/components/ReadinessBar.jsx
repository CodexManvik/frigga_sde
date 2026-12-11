const MARK = { pass: '✓', fail: '✕', na: '' };
const WORD = { pass: 'passes', fail: 'fails', na: 'does not apply' };

// Six segments, one per readiness rule: green with a check for pass, amber
// with a cross for fail, an empty outline when the rule does not apply.
// results: [{ id, description, status }] from lib/rules.js ruleResults().
export default function ReadinessBar({ results, compact = false }) {
  return (
    <ul className={`readiness-bar${compact ? ' readiness-bar--compact' : ''}`} aria-label="Readiness rules">
      {results.map((rule) => (
        <li
          key={rule.id}
          className={`readiness-bar__seg readiness-bar__seg--${rule.status}`}
          title={`${rule.description}: ${WORD[rule.status]}`}
        >
          <span aria-hidden="true">{MARK[rule.status]}</span>
          <span className="visually-hidden">
            {rule.description}: {WORD[rule.status]}
          </span>
        </li>
      ))}
    </ul>
  );
}
