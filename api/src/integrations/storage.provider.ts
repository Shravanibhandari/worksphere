import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

export interface StorageProvider {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

function pathFor(key: string) {
  const root = resolve(process.env.STORAGE_DIR ?? "var/uploads");
  const full = resolve(root, key);
  if (!full.startsWith(root + sep)) throw new Error("Invalid storage key");
  return full;
}

/** Local-disk stand-in for object storage (S3 and similar would implement the same interface). */
export const localStorageProvider: StorageProvider = {
  async put(key, data) {
    const p = pathFor(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data, { flag: "wx" });
  },
  async get(key) {
    return readFile(pathFor(key));
  },
  async remove(key) {
    await rm(pathFor(key), { force: true });
  },
};
