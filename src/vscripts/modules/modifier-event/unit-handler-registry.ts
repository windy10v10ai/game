/** 按单位登记事件处理者，供全局监听拿事件里的单位查表分发 */
export class UnitHandlerRegistry<TEvent> {
  private readonly byUnit = new Map<
    EntityIndex,
    Map<object, (this: void, event: TEvent) => void>
  >();

  /** 同一 owner 重复登记时覆盖处理函数 */
  Add(unit: EntityIndex, owner: object, handler: (this: void, event: TEvent) => void): void {
    let handlers = this.byUnit.get(unit);
    if (handlers === undefined) {
      handlers = new Map();
      this.byUnit.set(unit, handlers);
    }
    handlers.set(owner, handler);
  }

  Remove(unit: EntityIndex, owner: object): void {
    const handlers = this.byUnit.get(unit);
    if (handlers === undefined) return;
    handlers.delete(owner);
    if (handlers.size === 0) {
      this.byUnit.delete(unit);
    }
  }

  Dispatch(unit: EntityIndex, event: TEvent): void {
    const handlers = this.byUnit.get(unit);
    if (handlers === undefined) return;
    // 处理函数里可能注销或新增登记，边遍历边改会让 Map 迭代器取到空值，先按当前 owner 名单快照逐个查表
    const owners = Array.from(handlers.keys());
    for (const owner of owners) {
      const handler = handlers.get(owner);
      if (handler !== undefined) {
        handler(event);
      }
    }
  }

  IsEmpty(): boolean {
    return this.byUnit.size === 0;
  }
}
