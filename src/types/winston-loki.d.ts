declare module 'winston-loki' {
  import TransportStream from 'winston-transport';

  export interface LokiTransportOptions
    extends TransportStream.TransportStreamOptions {
    host: string;
    labels?: Record<string, string>;
    json?: boolean;
    batching?: boolean;
  }

  export default class LokiTransport extends TransportStream {
    constructor(options: LokiTransportOptions);
  }
}
