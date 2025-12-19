import { Resource } from "./Resource";
import { Util } from "./Util";

export class Shipment extends Resource {
  static async create(
    params: Record<string, any> | null = null,
    headers: Record<string, string> | null = null
  ): Promise<any> {
    return this._create(params || {}, headers);
  }

  static async confirm(
    routeId: string | number,
    headers: Record<string, string> | null = null
  ): Promise<any> {
    const url = `${this.classPath()}/confirm`;
    const params = { route_id: routeId };

    const response = await this.staticRequest("post", url, params, headers);
    return Util.arrayToTassiObject(response.data, response.options);
  }
}
