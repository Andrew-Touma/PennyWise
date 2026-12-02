export default function State({ query }) {
  if (query.loading)
    return (
      <p className="notice" role="status">
        Loading…
      </p>
    );
  if (query.error)
    return (
      <p className="error" role="alert">
        {query.error}
      </p>
    );
  return null;
}
