import { EventEmitter } from 'events';

type EventMap = Record<string | symbol, (...args: any[]) => void>;

export class TypedEmitter<Events extends EventMap> extends EventEmitter {
  emit<K extends keyof Events>(event: K, ...args: Parameters<Events[K]>): boolean {
    return super.emit(event as string, ...(args as unknown[]));
  }

  on<K extends keyof Events>(event: K, listener: Events[K]): this {
    super.on(event as string, listener as (...args: any[]) => void);
    return this;
  }

  once<K extends keyof Events>(event: K, listener: Events[K]): this {
    super.once(event as string, listener as (...args: any[]) => void);
    return this;
  }

  off<K extends keyof Events>(event: K, listener: Events[K]): this {
    super.off(event as string, listener as (...args: any[]) => void);
    return this;
  }
}
