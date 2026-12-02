const steps = [
  "Upload receipt",
  "OCR reads the text",
  "Total, date and merchant found",
  "Expense saved",
  "Budgets checked",
];

export default function FlowDiagram() {
  return (
    <ol className="flow" aria-label="How a receipt becomes an expense">
      {steps.map((text, index) => (
        <li key={text} className="flow-item">
          <span className="flow-step">
            <b>{index + 1}</b>
            {text}
          </span>
          {index < steps.length - 1 && (
            <span className="flow-arrow" aria-hidden="true">→</span>
          )}
        </li>
      ))}
    </ol>
  );
}