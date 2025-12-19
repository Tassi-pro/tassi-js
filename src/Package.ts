import { Resource } from "./Resource";

export class Package extends Resource {
  static async retrieve(
    id: string | number,
    headers: Record<string, string> | null = null
  ): Promise<any> {
    return this._retrieve(id, headers);
  }

  static async all(
    params: Record<string, any> | null = null,
    headers: Record<string, string> | null = null
  ): Promise<any> {
    return this._all(params, headers);
  }

  static async update(
    id: string | number,
    params: Record<string, any> | null = null,
    headers: Record<string, string> | null = null
  ): Promise<any> {
    return this._update(id, params || {}, headers);
  }
}
