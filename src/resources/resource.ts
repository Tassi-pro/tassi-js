import type { HttpTransport } from "../http/transport";

/** Parent of the API resources, like AbstractService in the PHP library. */
export abstract class Resource {
  constructor(protected readonly transport: HttpTransport) {}
}
