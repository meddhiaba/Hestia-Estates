// Returns client base url.
function getClientBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) return "http://localhost:3001/api";
  return base.replace(/\/+$/, "");
}

// Handles join url.
function joinUrl(base: string, path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

// Handles extract filename.
function extractFilename(contentDisposition: string | null, fallback: string) {
  if (!contentDisposition) return fallback;

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    return decodeURIComponent(utf8Match[1]);
  }

  const standardMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
  if (standardMatch?.[1]) {
    return standardMatch[1];
  }

  return fallback;
}

// Handles download file from api.
export async function downloadFileFromApi(
  path: string,
  fallbackFilename: string,
) {
  const url = joinUrl(getClientBaseUrl(), path);

  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    let message = `Export failed (${res.status})`;

    try {
      const json = await res.json();
      if (json?.message) message = json.message;
    } 
    catch {}

    throw new Error(message);
  }

  const blob = await res.blob();
  const fileName = extractFilename( res.headers.get("content-disposition"), fallbackFilename);

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}