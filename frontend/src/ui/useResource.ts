import { useState, useEffect } from "react";
export function useResource<T>(
  url: string,
  version: number,
): { data?: T; error?: string } {
  const [result, set] = useState<{ url: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok)
          throw Error(
            response.status === 403
              ? "Недостаточно прав для этого раздела."
              : "Не удалось загрузить данные. Обновите страницу.",
          );
        const data = await response.json();
        if (!controller.signal.aborted) set({ url, data });
      })
      .catch((e) => {
        if (!controller.signal.aborted) set({ url, error: e.message });
      });
    return () => controller.abort();
  }, [url, version]);
  return result?.url === url ? result : {};
}
