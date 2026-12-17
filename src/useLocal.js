import { useCallback, useState } from 'react';

// Lưu một giá trị nhỏ trong localStorage của trình duyệt (tiến độ, cài đặt)
export function useLocal(key, init) {
  const [v, setV] = useState(() => {
    try {
      const s = localStorage.getItem(key);
      return s === null ? init : JSON.parse(s);
    } catch {
      return init;
    }
  });
  const set = useCallback(
    (x) => {
      setV((old) => {
        const nv = typeof x === 'function' ? x(old) : x;
        try {
          localStorage.setItem(key, JSON.stringify(nv));
        } catch {
          /* bỏ qua */
        }
        return nv;
      });
    },
    [key]
  );
  return [v, set];
}
