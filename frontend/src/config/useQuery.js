import { useEffect, useState } from "react";
import { api, errorText } from "./api";

export default function useQuery(path, params = {}, revision = 0) {
  const query = new URLSearchParams(params).toString();
  const key = path + "?" + query;
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(key, { signal: controller.signal })
      .then(({ data }) => {
        setState({ key, revision, data: data.data, meta: data.meta });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ key, revision, error: errorText(error) });
      });
    return () => controller.abort();
  }, [key, revision]);
  return state.key === key ? state : { loading: true };
}
