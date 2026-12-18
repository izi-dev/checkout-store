import { act } from '@testing-library/react';

/** jsdom has no IntersectionObserver: this fake lets a test "scroll" an element into view. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly elements = new Set<Element>();
  disconnected = false;

  constructor(
    private readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(element: Element) {
    this.elements.add(element);
  }

  disconnect() {
    this.disconnected = true;
    this.elements.clear();
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  takeRecords() {
    return [];
  }

  trigger(isIntersecting: boolean) {
    const entries = [...this.elements].map(
      (target) => ({ target, isIntersecting }) as IntersectionObserverEntry,
    );
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

export const installIntersectionObserver = () => {
  FakeIntersectionObserver.instances = [];
  Object.defineProperty(window, 'IntersectionObserver', {
    configurable: true,
    writable: true,
    value: FakeIntersectionObserver,
  });
};

/** Every live observer sees its elements enter (or leave) the viewport. */
export const scrollIntoView = (isIntersecting = true) =>
  act(() => {
    FakeIntersectionObserver.instances
      .filter((o) => !o.disconnected)
      .forEach((o) => o.trigger(isIntersecting));
  });

export const liveObservers = () => FakeIntersectionObserver.instances.filter((o) => !o.disconnected);
