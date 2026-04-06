type HttpMethod = "GET" | "POST";

export class PCloudError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "PCloudError";
    this.status = status;
    this.details = details;
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getConfig() {
  const accessToken = requireEnv("PCLOUD_ACCESS_TOKEN");
  const baseUrl = (process.env.PCLOUD_BASE_URL || "https://api.pcloud.com").replace(/\/+$/, "");
  return { accessToken, baseUrl };
}

async function parsePCloudResponse(response: Response) {
  const text = await response.text();

  let data: any;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    throw new PCloudError("pCloud API request failed", response.status, data);
  }

  // pCloud often returns 200 even for application-level errors.
  if (data && typeof data === "object" && "result" in data && data.result !== 0) {
    throw new PCloudError(data?.error || "pCloud API error", 400, data);
  }

  return data;
}

export async function makeRequest(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined> = {},
  method: HttpMethod = "GET"
) {
  const { accessToken, baseUrl } = getConfig();

  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = new URL(baseUrl + normalizedEndpoint);

  const fullParams: Record<string, string> = {
    access_token: accessToken,
  };

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    fullParams[key] = String(value);
  }

  let response: Response;

  if (method === "GET") {
    url.search = new URLSearchParams(fullParams).toString();
    response = await fetch(url, { method: "GET" });
  } else {
    const body = new URLSearchParams(fullParams);
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
  }

  return parsePCloudResponse(response);
}

export async function listFolder(folderId: number = 0) {
  return makeRequest("/listfolder", { folderid: folderId, recursive: 1 }, "GET");
}

export async function createFolder(name: string, parentId: number = 0) {
  return makeRequest("/createfolder", { name, folderid: parentId }, "POST");
}

export async function deleteFile(fileId: number) {
  return makeRequest("/deletefile", { fileid: fileId }, "POST");
}

export async function getFileLink(fileId: number) {
  return makeRequest("/getfilelink", { fileid: fileId }, "GET");
}

export async function uploadFile(file: File, folderId: number = 0) {
  const { accessToken, baseUrl } = getConfig();

  const url = new URL(baseUrl + "/uploadfile");

  const form = new FormData();
  form.append("file", file, file.name);
  form.append("folderid", String(folderId));
  form.append("access_token", accessToken);

  const response = await fetch(url, {
    method: "POST",
    body: form,
  });

  return parsePCloudResponse(response);
}
